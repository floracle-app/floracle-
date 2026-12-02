// The photo health check for one pot: camera -> preview -> analyzing -> the answer.
// Only the "Use this photo" button starts a check (and spends a credit). Nothing is sent on
// opening this screen, on focus, or on coming back to the app.
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { type Href, router, Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getCurrentTempUnit } from "../../../auth";
import {
  AdjustablePhoto,
  cropPhoto,
  type Photo as FramePhoto,
  type PhotoLayout,
  uprightPhoto,
  FrameCaption,
  FrameMask,
  frameFor,
  frameText,
  ScanLine,
  type Size,
  WHITE,
} from "../../../Components/CropFrame";
import { alpha, D, F, R } from "../../../Components/dashTheme";
import { usePlant } from "../../../Components/usePlant";
import { useReadings } from "../../../Components/useReadings";
import { getDebugSent, type HealthErrorKind, subscribeDebugSent } from "../../../health/healthApi";
import {
  entryFromScreen,
  healthResultToScreen,
  type HealthScreen,
  sensorLines,
} from "../../../health/healthResult";
import {
  addEntry,
  findEntryByPhoto,
  type HealthEntry,
  updateEntry,
} from "../../../health/healthStore";
import {
  Card,
  CardTitle,
  h,
  HealthPage,
  Meter,
  PhotoDisc,
  PrimaryButton,
  ReminderCard,
  SecondaryButton,
  SensorLines,
  SPROUT_HEALTH_POSES,
  SproutArt,
  StateView,
  TextLink,
  useHealthVessel,
} from "../../../health/HealthUI";
import { useHealthCheck } from "../../../health/useHealthCheck";

// The photo being previewed. key names the original photo, for the answer cache; fit says
// whether it starts as the camera showed it or filling the square (gallery photos).
type Picked = FramePhoto & { key: string; fit: "screen" | "frame" };

// TODO: remove after debugging "No plant found". Development builds only: the exact file that
// was uploaded, with its size, in the top-right corner.
function DebugSentPhoto() {
  const sent = useSyncExternalStore(subscribeDebugSent, getDebugSent, getDebugSent);
  const { top } = useSafeAreaInsets();
  if (!__DEV__ || !sent) return null;
  return (
    <View style={[st.debug, { top: top + 8 }]} pointerEvents="none">
      <Image source={{ uri: sent.uri }} style={st.debugImg} />
      <Text style={st.debugText}>
        {`sent ${sent.width}x${sent.height}\n${sent.kb ?? "?"} KB`}
      </Text>
    </View>
  );
}

const ANALYZING_STEPS = ["Looking at the leaves", "Checking your sensors", "Comparing known issues"];

// What the user can say they see when we're not sure.
const SYMPTOMS = ["Yellow leaves", "Brown spots", "Drooping", "Tiny bugs", "White powder", "Something else"];

// ── Screen 3: analyzing ───────────────────────────────────────────────────────

function Analyzing({ uri, name }: { uri: string; name: string }) {
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const size = Math.min(width - 80, 300);
  // For show: the first two steps tick off on a timer, the last one spins until the answer.
  const [step, setStep] = useState(0);
  useEffect(() => {
    const ids = [600, 1300].map((t, i) => setTimeout(() => setStep(i + 1), t));
    return () => ids.forEach(clearTimeout);
  }, []);
  return (
    <View style={[h.root, { paddingTop: top + 48, paddingBottom: bottom + 24, paddingHorizontal: 24 }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[st.analyzeFrame, { width: size, height: size }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <ScanLine size={size} />
      </View>
      <Text style={[h.title, { marginTop: 32 }]} accessibilityLiveRegion="polite">
        Checking {name}
      </Text>
      <View style={{ gap: 14, marginTop: 20 }}>
        {ANALYZING_STEPS.map((label, i) => (
          <View key={label} style={st.stepRow}>
            {step > i ? (
              <Ionicons name="checkmark-circle" size={22} color={D.primary} />
            ) : step === i ? (
              <ActivityIndicator size="small" color={D.primary} style={{ width: 22 }} />
            ) : (
              <Ionicons name="ellipse-outline" size={22} color={D.faint} />
            )}
            <Text style={[st.stepText, step >= i && { color: D.ink }]}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={st.analyzeSprout} pointerEvents="none">
        <SproutArt pose={SPROUT_HEALTH_POSES.analyzing} height={168} />
      </View>
      <DebugSentPhoto />
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function HealthCheck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { zone, vessel, name } = useHealthVessel(id);
  const serverId = vessel?.serverId;
  const { top, bottom } = useSafeAreaInsets();
  const { state, run, reset } = useHealthCheck(serverId);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const photoLayout = useRef<(() => PhotoLayout) | null>(null); // where the photo sits after pinch/drag
  const [preparing, setPreparing] = useState(false);
  const using = useRef(false); // set on the first tap, so a double tap starts one check
  const lastRun = useRef<{ uri: string; key: string } | null>(null);
  const [entry, setEntry] = useState<HealthEntry | null>(null);
  const [chips, setChips] = useState<string[]>([]);
  const [showOthers, setShowOthers] = useState(false);

  const [view, setView] = useState<Size>(() => {
    const { width, height } = Dimensions.get("window");
    return { w: width, h: height };
  });
  const onRootLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView((v) => (v.w === width && v.h === height ? v : { w: width, h: height }));
  }, []);
  const frame = frameFor(view);

  // Readings and ideal ranges for "Why we think so", fetched only once there is an answer.
  const answered = state.phase === "done";
  const { plant } = usePlant(vessel?.plantId, vessel?.species);
  const { cur } = useReadings({
    vesselSensorId: answered ? vessel?.sensorId : undefined,
    zoneSensorId: answered ? zone?.sensorId : undefined,
  });
  const lines = useMemo(
    () => sensorLines(cur ? { soil: cur.soil, temp: cur.temp, lux: cur.lux } : null, plant, getCurrentTempUnit()),
    [cur, plant],
  );

  const screen: HealthScreen | null = useMemo(
    () => (state.phase === "done" ? healthResultToScreen(state.response) : null),
    [state],
  );

  // Save each answer to the history once. A saved answer that was reused keeps its entry.
  const savedFor = useRef<object | null>(null);
  useEffect(() => {
    if (state.phase !== "done" || !serverId || !screen || savedFor.current === state) return;
    savedFor.current = state;
    (async () => {
      const existing = state.cached ? await findEntryByPhoto(serverId, state.photoKey) : null;
      const saved = existing ?? (await addEntry(serverId, entryFromScreen(screen, state.photoUri, state.photoKey)));
      setEntry(saved);
      setChips(saved.chips ?? []);
    })();
  }, [state, screen, serverId]);

  const retake = useCallback(() => {
    reset();
    setEntry(null);
    setChips([]);
    setShowOthers(false);
    setPhoto(null);
  }, [reset]);
  const close = useCallback(() => router.back(), []);
  const openPlan = useCallback(() => {
    if (entry && vessel) router.push(`/health/${vessel.id}/plan?entry=${entry.id}` as Href);
  }, [entry, vessel]);

  // ── Capture ─────────────────────────────────────────────────────────────────

  const shoot = useCallback(async () => {
    const shot = await cameraRef.current?.takePictureAsync({ quality: 0.9 });
    // Camera photos are saved upright, and width/height are the upright size.
    if (shot) setPhoto({ uri: shot.uri, w: shot.width, h: shot.height, key: shot.uri, fit: "screen" });
  }, []);

  const pick = useCallback(async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.9 });
    if (res.canceled) return;
    const a = res.assets[0];
    // The picker copies the file each time, so name the picture by what stays the same.
    const key =
      a.assetId ?? (a.fileName && a.fileSize ? `${a.fileName}|${a.fileSize}|${a.width}x${a.height}` : a.uri);
    try {
      setPhoto({ ...(await uprightPhoto(a.uri)), key, fit: "frame" });
    } catch {
      Alert.alert("We couldn't open that photo", "Try another one.");
    }
  }, []);

  // The ONLY place a check starts.
  const submitPhoto = useCallback(async () => {
    const layout = photoLayout.current?.();
    if (!photo || !layout || using.current) return;
    using.current = true;
    setPreparing(true);
    try {
      const square = await cropPhoto(photo, layout, frame, { maxSize: 2048, quality: 0.95 });
      // The same photo framed the same way reuses its answer; zoomed or moved, it is a new check.
      const key = `${photo.key}|${layout.scale.toFixed(4)}|${Math.round(layout.cx)}|${Math.round(layout.cy)}`;
      lastRun.current = { uri: square, key };
      await run(square, key);
    } catch {
      Alert.alert("We couldn't read that photo", "Try taking it again.");
    } finally {
      using.current = false;
      setPreparing(false);
    }
  }, [photo, frame, run]);

  const tryAgain = useCallback(() => {
    if (lastRun.current) run(lastRun.current.uri, lastRun.current.key); // only on the user's tap
  }, [run]);

  // ── Which screen ────────────────────────────────────────────────────────────

  if (!vessel || !zone) {
    return (
      <HealthPage>
        <Text style={[h.title, { marginTop: 24 }]}>Plant not found</Text>
        <Text style={h.sub}>Go back to the dashboard and pick it again.</Text>
      </HealthPage>
    );
  }

  if (state.phase === "analyzing") return <Analyzing uri={state.photoUri} name={name} />;

  if (state.phase === "failed") {
    // The two credit states get their own plain card. Neither ever retries on its own.
    if (state.error === "limit") {
      return (
        <StateView
          pose={SPROUT_HEALTH_POSES.notSure}
          title="Limit reached for today"
          body="You've used today's health checks on this phone. Come back tomorrow to check again."
          button="Back to plant"
          onPress={close}
        />
      );
    }
    if (state.error === "out_of_credits") {
      return (
        <StateView
          pose={SPROUT_HEALTH_POSES.sick}
          title="Out of credits"
          body="Plant health checks are paused for now because the service has run out of credits. Try again later."
          button="Back to plant"
          onPress={close}
        />
      );
    }
    const f = FAILURE[state.error];
    const action =
      f.button === "retake"
        ? { label: "Retake photo", onPress: retake }
        : f.button === "retry"
          ? { label: "Try again", onPress: tryAgain }
          : { label: "Back", onPress: close };
    return (
      <HealthPage footer={<PrimaryButton label={action.label} onPress={action.onPress} />}>
        <View style={h.stateCenter}>
          <SproutArt pose={SPROUT_HEALTH_POSES.notSure} height={168} />
          <Text style={[h.stateTitle, { marginTop: 16 }]}>{f.title}</Text>
          <Text style={h.stateBody}>
            {f.body}
            {state.error === "other" && state.status ? ` (error ${state.status})` : ""}
          </Text>
        </View>
      </HealthPage>
    );
  }

  if (state.phase === "done" && screen) {
    // ── Screen 4: issue found ─────────────────────────────────────────────────
    if (screen.kind === "issue") {
      return (
        <HealthPage
          footer={<PrimaryButton label="Make a plan" icon="list" onPress={openPlan} disabled={!entry} />}
        >
          <Image source={{ uri: state.photoUri }} style={st.photoHeader} resizeMode="cover" />

          <View style={st.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={st.kicker}>Possible issue</Text>
              <Text style={h.title} accessibilityRole="header">
                {screen.title}
              </Text>
              {screen.severity ? (
                <View style={[st.chip, screen.severity === "needs_attention" ? st.chipWarn : st.chipCalm]}>
                  <Text style={st.chipText}>
                    {screen.severity === "needs_attention" ? "Needs attention" : "Low concern"}
                  </Text>
                </View>
              ) : null}
            </View>
            <SproutArt pose={SPROUT_HEALTH_POSES.doctor} height={104} style={{ marginRight: -8 }} />
          </View>

          <View style={st.confRow}>
            <Text style={st.confText}>{screen.confidence}% confidence</Text>
          </View>
          <Meter pct={screen.confidence} style={{ marginTop: 8 }} />

          {/* Only the user's photo and real sensor readings. Nothing is said about the photo. */}
          <Card style={{ marginTop: 24 }}>
            <CardTitle>Why we think so</CardTitle>
            <View style={{ flexDirection: "row", gap: 14 }}>
              <View style={{ alignItems: "center" }}>
                <Image source={{ uri: state.photoUri }} style={st.thumb} />
                <Text style={[h.fine, { marginTop: 4 }]}>Your photo</Text>
              </View>
              {lines.length ? (
                <View style={{ flex: 1 }}>
                  <SensorLines lines={lines} />
                </View>
              ) : null}
            </View>
          </Card>

          {screen.whatToDo.length ? (
            <Card style={{ marginTop: 12 }}>
              <CardTitle>What to do</CardTitle>
              <View style={{ gap: 12 }}>
                {screen.whatToDo.map((step, i) => (
                  <View key={i} style={st.stepItem}>
                    <View style={st.stepNum}>
                      <Text style={st.stepNumText}>{i + 1}</Text>
                    </View>
                    <Text style={[h.body, { flex: 1 }]}>{step}</Text>
                  </View>
                ))}
              </View>
              <View style={{ marginTop: 12, alignItems: "flex-start" }}>
                <TextLink label="See full plan" onPress={openPlan} />
              </View>
            </Card>
          ) : null}

          {screen.others.length ? (
            <Card style={{ marginTop: 12 }}>
              <Pressable
                onPress={() => setShowOthers((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showOthers }}
                style={st.collapseHead}
              >
                <Text style={[h.cardTitle, { marginBottom: 0, flex: 1 }]}>
                  Other possibilities ({screen.others.length})
                </Text>
                <Ionicons name={showOthers ? "chevron-up" : "chevron-down"} size={18} color={D.sub} />
              </Pressable>
              {showOthers && (
                <View style={{ gap: 10, marginTop: 12 }}>
                  {screen.others.map((o, i) => (
                    <View key={i} style={st.otherRow}>
                      <Text style={[h.body, { flex: 1 }]}>{o.name}</Text>
                      <Text style={st.otherPct}>{o.confidence}%</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          ) : null}

          {screen.description || screen.url ? (
            <Card style={{ marginTop: 12 }}>
              <CardTitle>About {screen.title.toLowerCase()}</CardTitle>
              {screen.description ? <Text style={h.body}>{screen.description}</Text> : null}
              {screen.url ? (
                <View style={{ marginTop: 12, alignItems: "flex-start" }}>
                  <TextLink label="Learn more" onPress={() => WebBrowser.openBrowserAsync(screen.url!)} />
                </View>
              ) : null}
              <Text style={[h.fine, { marginTop: 12 }]}>Info from Kindwise plant.health</Text>
              <Text style={h.fine}>Not a professional diagnosis.</Text>
            </Card>
          ) : null}
        </HealthPage>
      );
    }

    // ── Screen 5: looks healthy ───────────────────────────────────────────────
    if (screen.kind === "healthy") {
      const soil = lines.find((l) => l.key === "soil");
      const soilNow = cur?.soil;
      return (
        <HealthPage
          footer={
            <>
              <View style={{ alignItems: "flex-end" }}>
                <SproutArt pose={SPROUT_HEALTH_POSES.healthy} height={160} style={{ marginRight: -12 }} />
              </View>
              <PrimaryButton label="Done" onPress={close} style={{ marginTop: 8 }} />
            </>
          }
        >
          <View style={{ marginTop: 8 }}>
            <PhotoDisc uri={state.photoUri} badge="check" />
          </View>
          <Text style={[h.title, st.center, { marginTop: 24 }]} accessibilityRole="header">
            Looks healthy
          </Text>
          <Text style={[h.sub, st.center]}>No problems found in this photo</Text>

          {soil && soilNow != null && plant ? (
            <Card style={{ marginTop: 24 }}>
              <CardTitle>Soil moisture</CardTitle>
              <View style={st.soilTrack}>
                <View
                  style={[
                    st.soilBand,
                    { left: `${plant.min_soil_moist}%`, width: `${plant.max_soil_moist - plant.min_soil_moist}%` },
                  ]}
                />
                <View style={[st.soilMark, { left: `${Math.max(0, Math.min(100, soilNow))}%` }]} />
              </View>
              <Text style={[h.rowSub, { marginTop: 10 }]}>{soil.text}</Text>
            </Card>
          ) : null}

          <View style={{ marginTop: 12 }}>
            <ReminderCard vesselId={serverId} kind="recheck" plantName={name} />
          </View>
        </HealthPage>
      );
    }

    // ── Screen 6: not sure ────────────────────────────────────────────────────
    if (screen.kind === "unsure") {
      const toggleChip = (c: string) => {
        const next = chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c];
        setChips(next);
        // TODO: chips are only saved with this check in the history on this phone. They are
        // not sent anywhere and cost no credit; later they could refine the check.
        if (entry && serverId) updateEntry(serverId, entry.id, { chips: next });
      };
      return (
        <HealthPage>
          <View style={{ marginTop: 8 }}>
            <PhotoDisc uri={state.photoUri} size={136} />
            <View style={st.wonder} pointerEvents="none">
              <Text style={st.wonderMark}>?</Text>
              <SproutArt pose={SPROUT_HEALTH_POSES.notSure} height={124} />
            </View>
          </View>
          <Text style={[h.title, st.center, { marginTop: 24 }]} accessibilityRole="header">
            We're not sure
          </Text>
          <Text style={[h.sub, st.center]}>Try a closer photo, or tell us what you see</Text>

          {screen.question ? (
            <Card style={{ marginTop: 20, flexDirection: "row", gap: 10 }}>
              <Ionicons name="help-circle-outline" size={22} color={D.primary} />
              <Text style={[h.body, { flex: 1 }]}>{screen.question}</Text>
            </Card>
          ) : null}

          <PrimaryButton label="Retake photo" icon="camera" onPress={retake} style={{ marginTop: 24 }} />

          <Text style={h.section}>What do you notice?</Text>
          <View style={st.chips}>
            {SYMPTOMS.map((c) => {
              const on = chips.includes(c);
              return (
                <Pressable
                  key={c}
                  onPress={() => toggleChip(c)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={({ pressed }) => [st.symptom, on && st.symptomOn, pressed && { opacity: 0.8 }]}
                >
                  {on && <Ionicons name="checkmark" size={16} color={D.primary} />}
                  <Text style={[st.symptomText, on && { color: D.ink }]}>{c}</Text>
                </Pressable>
              );
            })}
          </View>
          {chips.length ? (
            <Text style={[h.fine, { marginTop: 12 }]}>Saved with this check in the plant's health history</Text>
          ) : null}
        </HealthPage>
      );
    }

    // No plant in the photo
    return (
      <View style={{ flex: 1 }}>
        <StateView
          pose={SPROUT_HEALTH_POSES.camera}
          title="No plant found"
          body="We couldn't see a plant in that photo. Fill the square with the leaf you're worried about."
          button="Retake photo"
          onPress={retake}
        />
        <DebugSentPhoto />
      </View>
    );
  }

  // ── Screen 2b: preview ──────────────────────────────────────────────────────

  if (photo) {
    return (
      <View style={st.camRoot} onLayout={onRootLayout}>
        <Stack.Screen options={{ headerShown: false }} />
        <AdjustablePhoto photo={photo} view={view} frame={frame} fit={photo.fit} readLayout={photoLayout} />
        <FrameMask frame={frame} />
        <View style={[st.topBar, { paddingTop: top + 12 }]} pointerEvents="none">
          <View style={st.titlePill}>
            <Text style={st.pillText}>Use this photo?</Text>
          </View>
        </View>
        <FrameCaption frame={frame}>
          <Text style={frameText.caption}>Pinch and drag to fit the problem in the square</Text>
          <Text style={frameText.caption}>Only the square is checked</Text>
        </FrameCaption>
        <View style={[st.previewActions, { paddingBottom: bottom + 24 }]}>
          <View style={st.previewSprout} pointerEvents="none">
            <SproutArt pose={SPROUT_HEALTH_POSES.camera} height={136} />
          </View>
          <SecondaryButton label="Retake" onPress={() => setPhoto(null)} style={[st.camBtn, { flex: 1 }]} />
          <PrimaryButton
            label={preparing ? "Checking…" : "Use this photo"}
            onPress={submitPhoto}
            disabled={preparing}
            style={{ flex: 1.4 }}
          />
        </View>
      </View>
    );
  }

  // ── Screen 2: camera ────────────────────────────────────────────────────────

  if (!permission) {
    return (
      <View style={st.camRoot}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={D.primary} style={{ flex: 1 }} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <HealthPage
        footer={
          <>
            {permission.canAskAgain ? <PrimaryButton label="Allow camera" onPress={requestPermission} /> : null}
            <View style={{ marginTop: 16 }}>
              <TextLink label="Choose from gallery" onPress={pick} />
            </View>
          </>
        }
      >
        <View style={h.stateCenter}>
          <SproutArt pose={SPROUT_HEALTH_POSES.camera} height={168} />
          <Text style={[h.stateTitle, { marginTop: 16 }]}>
            {permission.canAskAgain ? "Camera access needed" : "Camera access is off"}
          </Text>
          <Text style={h.stateBody}>
            {permission.canAskAgain
              ? "Take a photo of the leaf that worries you. Photos are only used for this check."
              : "Turn on camera access for Floracle in your phone's Settings, or choose a photo from your gallery."}
          </Text>
        </View>
      </HealthPage>
    );
  }

  return (
    <View style={st.camRoot} onLayout={onRootLayout}>
      <Stack.Screen options={{ headerShown: false }} />
      <CameraView ref={cameraRef} facing="back" style={StyleSheet.absoluteFill} />
      <FrameMask frame={frame} />
      <View style={[st.topBar, st.topBarRow, { paddingTop: top + 8 }]}>
        <Pressable onPress={close} hitSlop={8} accessibilityLabel="Close camera" style={st.camIcon}>
          <Ionicons name="close" size={24} color={WHITE} />
        </Pressable>
        <View style={[st.titlePill, { flex: 1 }]}>
          <Text style={st.pillText}>Show us the problem</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>
      <FrameCaption frame={frame}>
        <Text style={frameText.caption}>Get close to the affected leaf, in good light</Text>
      </FrameCaption>
      <View style={[st.bottomBar, { paddingBottom: bottom + 24 }]}>
        <Pressable onPress={pick} accessibilityLabel="Choose from gallery" style={st.galleryBtn}>
          <Ionicons name="images-outline" size={22} color={WHITE} />
        </Pressable>
        <Pressable
          onPress={shoot}
          accessibilityLabel="Take photo"
          style={({ pressed }) => [st.shutter, pressed && { transform: [{ scale: 0.95 }] }]}
        >
          <View style={st.shutterInner} />
        </Pressable>
        <View style={{ width: 48 }} />
      </View>
    </View>
  );
}

// What each failure says, and its one button.
const FAILURE: Record<HealthErrorKind, { title: string; body: string; button: "retake" | "retry" | "back" }> = {
  bad_image: {
    title: "We couldn't read that photo",
    body: "Try again with the leaf filling the square, in focus and in good light.",
    button: "retake",
  },
  unavailable: {
    title: "Couldn't check right now",
    body: "We couldn't reach the plant health service. Check your connection, then try again.",
    button: "retry",
  },
  // limit and out_of_credits have their own StateView above; these are only fallbacks.
  limit: {
    title: "Limit reached for today",
    body: "You've used today's health checks. Try again tomorrow.",
    button: "back",
  },
  out_of_credits: {
    title: "Out of credits",
    body: "Health checks are paused for now. Try again later.",
    button: "back",
  },
  not_saved: {
    title: "This plant isn't saved yet",
    body: "It needs to be saved to the server before it can be checked.",
    button: "back",
  },
  signed_out: {
    title: "You're signed out",
    body: "Sign in again to check your plant's health.",
    button: "back",
  },
  cancelled: { title: "Check cancelled", body: "Nothing was sent.", button: "back" },
  other: { title: "Something went wrong", body: "The check didn't go through.", button: "back" },
};

const st = StyleSheet.create({
  center: { textAlign: "center" },
  // TODO: remove after debugging
  debug: {
    position: "absolute",
    right: 12,
    alignItems: "center",
    padding: 6,
    borderRadius: 12,
    backgroundColor: alpha(D.shadow, 0.7),
    borderWidth: 1,
    borderColor: D.primary,
  },
  debugImg: { width: 112, height: 112, borderRadius: 8, backgroundColor: D.card },
  debugText: { fontFamily: F.m, fontSize: 11, lineHeight: 14, color: D.ink, textAlign: "center", marginTop: 4 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary, marginBottom: 2 },

  // Camera and preview, like the identify camera
  camRoot: { flex: 1, backgroundColor: D.shadow },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 16, zIndex: 10 },
  topBarRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  titlePill: {
    height: 48,
    borderRadius: R.tile,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(D.bg, 0.72),
    borderWidth: 1,
    borderColor: D.hair,
  },
  pillText: { fontFamily: F.x, fontSize: 18, color: WHITE },
  camIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: alpha(D.shadow, 0.4),
    alignItems: "center",
    justifyContent: "center",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingTop: 20,
  },
  galleryBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: alpha(D.shadow, 0.4),
    alignItems: "center",
    justifyContent: "center",
  },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: WHITE,
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: WHITE },
  previewActions: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
  },
  // Pot stands just above the buttons, never overlapping them
  previewSprout: { position: "absolute", right: 8, bottom: "100%", marginBottom: 4 },
  camBtn: { backgroundColor: alpha(D.shadow, 0.25) },

  // Analyzing
  analyzeFrame: {
    alignSelf: "center",
    borderRadius: R.card,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: D.primary,
    backgroundColor: D.card,
  },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepText: { fontFamily: F.m, fontSize: 16, color: D.faint },
  analyzeSprout: { position: "absolute", right: 8, bottom: 24 },

  // Issue
  photoHeader: { marginTop: 16, height: 200, borderRadius: R.card, backgroundColor: D.card },
  titleRow: { flexDirection: "row", alignItems: "flex-end", marginTop: 20 },
  chip: { alignSelf: "flex-start", marginTop: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: R.pill },
  chipWarn: { backgroundColor: alpha(D.orange, 0.18) },
  chipCalm: { backgroundColor: alpha(D.green, 0.18) },
  chipText: { fontFamily: F.s, fontSize: 13, color: D.ink },
  confRow: { flexDirection: "row", alignItems: "baseline", marginTop: 16 },
  confText: { fontFamily: F.d, fontSize: 18, color: D.primary, fontVariant: ["tabular-nums"] },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: D.raised },
  stepItem: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: D.mustardSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { fontFamily: F.d, fontSize: 14, color: D.primary },
  collapseHead: { flexDirection: "row", alignItems: "center" },
  otherRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  otherPct: { fontFamily: F.s, fontSize: 15, color: D.sub, fontVariant: ["tabular-nums"] },

  // Healthy
  soilTrack: { height: 10, borderRadius: 5, backgroundColor: D.track, justifyContent: "center" },
  soilBand: { position: "absolute", top: 0, bottom: 0, borderRadius: 5, backgroundColor: D.band },
  soilMark: {
    position: "absolute",
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: D.water,
    borderWidth: 3,
    borderColor: D.card,
  },

  // Not sure
  wonder: { position: "absolute", right: -8, bottom: -40 },
  wonderMark: {
    position: "absolute",
    top: 40,
    right: -8,
    fontFamily: F.x,
    fontSize: 30,
    color: D.primary,
    transform: [{ rotate: "12deg" }],
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  symptom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: R.pill,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  symptomOn: { backgroundColor: D.mustardSoft, borderColor: D.primary },
  symptomText: { fontFamily: F.s, fontSize: 14, color: D.sub },
});
