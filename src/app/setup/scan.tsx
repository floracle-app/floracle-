import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, Stack } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import { IdentifyError, identifyPlant, type IdentifyResult } from "../../Components/identify";
import { fetchPlants, importFromLookup, searchWiderCatalog } from "../../Components/searchPlants";
import { useWizard } from "../../Components/WizardContext";
import {
  AdjustablePhoto,
  cropPhoto,
  FrameCaption,
  FrameMask,
  frameFor,
  type Photo,
  type PhotoLayout,
  ScanLine,
  type Size,
  uprightPhoto,
  WHITE,
} from "../../Components/CropFrame";
import { SproutArt } from "../../Components/SproutArt";
import plantsData from "../../data/plants.json";

// ── Constants ─────────────────────────────────────────────────────────────────

const LOW_CONFIDENCE = 0.15;
const GOOD_MATCH = 0.5;
const SLOW_AFTER_MS = 8000;
const DISC = 168; // diameter of the photo on the confident result
const DISC_SMALL = 120; // and on the list of matches

const TIPS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: "scan-outline", text: "Fill the square with one plant. Only the square is sent." },
  { icon: "leaf-outline", text: "Get close enough that the leaves are sharp" },
  { icon: "flower-outline", text: "Include a flower or fruit if the plant has one" },
  { icon: "sunny-outline", text: "Shoot in even light, without glare" },
];

// Remove "×" hybrid markers and collapse spaces before searching our DB.
const normalizeSpecies = (s: string) =>
  s.replace(/×/g, "").replace(/\s+/g, " ").trim();

// Photos for the match list, from the plants bundled with the app. A match that
// isn't one of them gets a leaf instead.
const PHOTO_BY_SPECIES = new Map<string, string>();
for (const p of plantsData as { species: string; photo_url?: string | null }[]) {
  if (p.photo_url) PHOTO_BY_SPECIES.set(normalizeSpecies(p.species).toLowerCase(), p.photo_url);
}
const photoFor = (scientificName: string) =>
  PHOTO_BY_SPECIES.get(normalizeSpecies(scientificName).toLowerCase());

// ── State machine ─────────────────────────────────────────────────────────────

type ErrorType = "low_confidence" | "not_found" | "rate_limit" | "network";

type ScanState =
  | { kind: "camera" }
  // fit: camera photos start as the camera showed them, gallery photos start filling the square
  | { kind: "preview"; photo: Photo; fit: "screen" | "frame" }
  | { kind: "scanning"; uri: string } // uri: the cut square
  | { kind: "results"; uri: string; results: IdentifyResult[] } // uri: the cropped square
  | { kind: "resolving"; uri: string; chosen: IdentifyResult }
  | { kind: "error"; type: ErrorType; hintName?: string };

// ── Resolve: turn a scientific name into a Plant with a real backend id ───────

async function resolveSpecies(
  scientificName: string,
  commonNames: string[] = [],
): Promise<{ plant: ReturnType<typeof fetchPlants> extends Promise<(infer T)[]> ? T : never } | { fallbackQuery: string }> {
  const normalized = normalizeSpecies(scientificName);
  const controller = new AbortController();

  // Step a: search our table
  try {
    const plants = await fetchPlants(normalized, controller.signal);
    if (plants.length) return { plant: plants[0] } as any;
  } catch {
    return { fallbackQuery: normalized };
  }

  // Step b: try the wider catalog by scientific name, import if exact match
  try {
    const candidates = await searchWiderCatalog(normalized, controller.signal);
    const exact = candidates.find(
      (c) => c.name.toLowerCase() === normalized.toLowerCase(),
    );
    if (exact) {
      const plant = await importFromLookup(exact.pid, controller.signal);
      return { plant } as any;
    }
  } catch {
    // not fatal — fall through
  }

  // Step b2: retry wider catalog with the first common name (e.g. "African violet")
  // No exact-match needed — the catalog returns the scientific name, not the common name
  if (commonNames.length) {
    try {
      const candidates = await searchWiderCatalog(commonNames[0], controller.signal);
      if (candidates.length) {
        const plant = await importFromLookup(candidates[0].pid, controller.signal);
        return { plant } as any;
      }
    } catch {
      // not fatal — fall through to manual search
    }
  }

  // Step c: fall back to manual search with the name prefilled
  return { fallbackQuery: normalized };
}

// ── TopBar ────────────────────────────────────────────────────────────────────

function TopBar({
  onClose,
  flash,
  onFlash,
  onHelp,
}: {
  onClose: () => void;
  flash: "off" | "on";
  onFlash: () => void;
  onHelp: () => void;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[sc.topBar, { paddingTop: top + 8 }]}>
      <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close camera" style={sc.iconBtn}>
        <Ionicons name="close" size={24} color={WHITE} />
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={onFlash} hitSlop={8} accessibilityLabel="Toggle flash" style={sc.iconBtn}>
          <Ionicons
            name={flash === "on" ? "flash" : "flash-off"}
            size={20}
            color={flash === "on" ? D.primary : WHITE}
          />
        </Pressable>
        <Pressable onPress={onHelp} hitSlop={8} accessibilityLabel="Tips for a good photo" style={sc.iconBtn}>
          <Ionicons name="help" size={20} color={WHITE} />
        </Pressable>
      </View>
    </View>
  );
}

// ── BottomBar ─────────────────────────────────────────────────────────────────

function BottomBar({
  onShutter,
  onFlip,
  onGallery,
  galleryUri,
  disabled,
}: {
  onShutter: () => void;
  onFlip: () => void;
  onGallery: () => void;
  galleryUri: string | null;
  disabled: boolean;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[sc.bottomBar, { paddingBottom: bottom + 24 }]}>
      <Pressable
        onPress={onGallery}
        disabled={disabled}
        accessibilityLabel="Choose from gallery"
        style={sc.galleryBtn}
      >
        {galleryUri ? (
          <Image source={{ uri: galleryUri }} style={sc.galleryThumb} />
        ) : (
          <Ionicons name="images-outline" size={22} color={WHITE} />
        )}
      </Pressable>

      <Pressable
        onPress={onShutter}
        disabled={disabled}
        accessibilityLabel="Take photo"
        style={({ pressed }) => [sc.shutter, pressed && { transform: [{ scale: 0.95 }] }]}
      >
        <View style={sc.shutterInner} />
      </Pressable>

      <Pressable
        onPress={onFlip}
        disabled={disabled}
        accessibilityLabel="Flip camera"
        style={sc.galleryBtn}
      >
        <Ionicons name="camera-reverse-outline" size={24} color={WHITE} />
      </Pressable>
    </View>
  );
}

// ── TipsSheet ─────────────────────────────────────────────────────────────────

function TipsSheet({ onClose }: { onClose: () => void }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 20 }]}>
      <Pressable
        onPress={onClose}
        accessibilityLabel="Close tips"
        style={[StyleSheet.absoluteFill, { backgroundColor: alpha(D.shadow, 0.6) }]}
      />
      <View style={[sc.sheet, { paddingBottom: bottom + 24 }]}>
        <Text style={sc.sheetTitle}>Getting a good match</Text>
        <View style={{ gap: 16, marginTop: 20 }}>
          {TIPS.map((t) => (
            <View key={t.icon} style={sc.tipRow}>
              <Ionicons name={t.icon} size={18} color={D.sub} />
              <Text style={sc.tipText}>{t.text}</Text>
            </View>
          ))}
        </View>
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [sc.primaryBtn, { marginTop: 28 }, pressed && { opacity: 0.85 }]}
        >
          <Text style={sc.primaryBtnText}>Got it</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ── ResultRow ─────────────────────────────────────────────────────────────────

function ResultRow({
  result,
  best,
  onPress,
}: {
  result: IdentifyResult;
  best: boolean;
  onPress: () => void;
}) {
  const pct = Math.round(result.score * 100);
  const common = result.commonNames[0];
  const name = common ?? result.scientificName;
  const photo = photoFor(result.scientificName);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${result.scientificName}, ${pct}% match`}
      style={({ pressed }) => [
        sc.row,
        best && { borderColor: alpha(D.primary, 0.5) },
        pressed && { backgroundColor: D.raised },
      ]}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={sc.rowThumb} resizeMode="cover" />
      ) : (
        <View style={[sc.rowThumb, sc.rowThumbEmpty]}>
          <Ionicons name="leaf-outline" size={22} color={D.faint} />
        </View>
      )}
      <View style={{ flex: 1, gap: 10 }}>
        <View style={sc.rowTop}>
          <Text style={sc.rowName} numberOfLines={1}>{name}</Text>
          <Text style={[sc.rowPct, best && { color: D.primary }]}>{pct}%</Text>
        </View>
        {/* How sure the match is, as a share of the row */}
        <View style={sc.meter}>
          <View
            style={[
              sc.meterFill,
              { width: `${Math.max(2, pct)}%`, backgroundColor: best ? D.primary : alpha(D.ink, 0.32) },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ScanScreen() {
  const { setData } = useWizard();
  const { top, bottom } = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [state, setState] = useState<ScanState>({ kind: "camera" });
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [flash, setFlash]   = useState<"off" | "on">("off");
  const [lastGalleryUri, setLastGalleryUri] = useState<string | null>(null);
  const [showTips, setShowTips] = useState(false);
  const [slow, setSlow] = useState(false);
  const [showAll, setShowAll] = useState(false); // list every match instead of the top one

  // The screen's real size, measured, so the frame drawn and the square cropped match.
  const [view, setView] = useState<Size>(() => {
    const { width, height } = Dimensions.get("window");
    return { w: width, h: height };
  });
  const onRootLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView((v) => (v.w === width && v.h === height ? v : { w: width, h: height }));
  }, []);
  const frame = frameFor(view);

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/setup/search");
  }, []);

  const goManual = useCallback((q?: string) => {
    if (q) router.replace({ pathname: "/setup/search", params: { q } });
    else router.replace("/setup/search");
  }, []);

  // Say so when identifying takes longer than usual, instead of inventing progress.
  useEffect(() => {
    setSlow(false);
    if (state.kind !== "scanning") return;
    const id = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(id);
  }, [state.kind]);

  // ── Capture ──────────────────────────────────────────────────────────────────

  const handleShutter = useCallback(async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
    if (!photo) return;
    // Camera photos are saved upright, and width/height are the upright size.
    setState({ kind: "preview", photo: { uri: photo.uri, w: photo.width, h: photo.height }, fit: "screen" });
  }, []);

  const handleGallery = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.9,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setLastGalleryUri(asset.uri);
    try {
      setState({ kind: "preview", photo: await uprightPhoto(asset.uri), fit: "frame" });
    } catch {
      setState({ kind: "error", type: "network" });
    }
  }, []);

  // Where the photo sits under the square right now (after any pinch or drag).
  const photoLayout = useRef<(() => PhotoLayout) | null>(null);
  const submitting = useRef(false); // set on the first tap, so a double tap sends one photo

  // ── Identify ─────────────────────────────────────────────────────────────────

  const handleUsePhoto = useCallback(
    async (photo: Photo) => {
      const layout = photoLayout.current?.();
      if (!layout || submitting.current) return;
      submitting.current = true;
      try {
        const square = await cropPhoto(photo, layout, frameFor(view));
        setState({ kind: "scanning", uri: square });
        const results = await identifyPlant(square);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (!results.length || results[0].score < LOW_CONFIDENCE) {
          setState({ kind: "error", type: "low_confidence" });
        } else {
          setState({ kind: "results", uri: square, results: results.slice(0, 3) });
        }
      } catch (e) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        const code = e instanceof IdentifyError ? e.code : "network";
        setState({
          kind: "error",
          type: code === "not_found" ? "not_found"
              : code === "rate_limit" ? "rate_limit"
              : "network",
        });
      } finally {
        submitting.current = false;
      }
    },
    [view],
  );

  // ── Resolve ───────────────────────────────────────────────────────────────────

  const handlePickResult = useCallback(
    async (uri: string, chosen: IdentifyResult) => {
      setState({ kind: "resolving", uri, chosen });
      const outcome = await resolveSpecies(chosen.scientificName, chosen.commonNames);
      if ("plant" in outcome) {
        setData({ plant: outcome.plant as any });
        router.replace("/setup/confirm");
      } else {
        goManual(outcome.fallbackQuery);
      }
    },
    [setData, goManual],
  );

  // ── Permission screens ────────────────────────────────────────────────────────

  if (!permission) {
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={D.primary} style={{ flex: 1 }} />
      </View>
    );
  }

  if (!permission.granted && state.kind === "camera") {
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[sc.permWrap, { paddingTop: top + 20, paddingBottom: bottom + 32 }]}>
          <Pressable onPress={goBack} style={[sc.iconBtn, { alignSelf: "flex-start" }]}>
            <Ionicons name="close" size={24} color={D.ink} />
          </Pressable>
          <Ionicons name="camera-outline" size={56} color={D.primary} style={{ marginTop: 40 }} />
          <Text style={sc.permTitle}>
            {permission.canAskAgain ? "Camera access needed" : "Camera access denied"}
          </Text>
          <Text style={sc.permBody}>
            {permission.canAskAgain
              ? "Floracle uses the camera to identify your plant. Your photos are not saved or shared."
              : "Camera access was denied. Go to Settings → Floracle → Camera and enable it, then come back."}
          </Text>
          {permission.canAskAgain ? (
            <Pressable onPress={requestPermission} style={sc.permBtn}>
              <Text style={sc.permBtnText}>Allow camera</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => goManual()} style={{ marginTop: 16 }}>
            <Text style={sc.linkText}>Search by name instead</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Camera ────────────────────────────────────────────────────────────────────

  if (state.kind === "camera") {
    return (
      <View style={sc.root} onLayout={onRootLayout}>
        <Stack.Screen options={{ headerShown: false }} />
        <CameraView
          ref={cameraRef}
          facing={facing}
          flash={flash}
          style={StyleSheet.absoluteFill}
        />
        <FrameMask frame={frame} />
        <FrameCaption frame={frame}>
          <Text style={sc.captionText}>Fit the plant inside the square</Text>
        </FrameCaption>
        <TopBar
          onClose={goBack}
          flash={flash}
          onFlash={() => setFlash((f) => (f === "off" ? "on" : "off"))}
          onHelp={() => setShowTips(true)}
        />
        <BottomBar
          onShutter={handleShutter}
          onFlip={() => setFacing((f) => (f === "back" ? "front" : "back"))}
          onGallery={handleGallery}
          galleryUri={lastGalleryUri}
          disabled={showTips}
        />
        {showTips && <TipsSheet onClose={() => setShowTips(false)} />}
      </View>
    );
  }

  // ── Preview ───────────────────────────────────────────────────────────────────

  if (state.kind === "preview") {
    return (
      <View style={sc.root} onLayout={onRootLayout}>
        <Stack.Screen options={{ headerShown: false }} />
        <AdjustablePhoto photo={state.photo} view={view} frame={frame} fit={state.fit} readLayout={photoLayout} />
        <FrameMask frame={frame} />
        <View style={[sc.previewBar, { paddingTop: top + 12 }]} pointerEvents="none">
          <View style={sc.titleBar}>
            <Text style={sc.previewTitle}>Use this photo?</Text>
          </View>
        </View>
        <FrameCaption frame={frame}>
          <Text style={sc.captionText}>Pinch and drag to fit your plant in the square</Text>
          <Text style={sc.captionText}>Only the square is sent to identify it</Text>
        </FrameCaption>
        <View style={[sc.previewActions, { paddingBottom: bottom + 24 }]}>
          <View style={sc.previewSprout} pointerEvents="none">
            <SproutArt pose="camera" height={136} />
          </View>
          <Pressable
            onPress={() => setState({ kind: "camera" })}
            style={({ pressed }) => [sc.secondaryBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
            accessibilityLabel="Retake photo"
          >
            <Text style={sc.secondaryBtnText}>Retake</Text>
          </Pressable>
          <Pressable
            onPress={() => handleUsePhoto(state.photo)}
            style={({ pressed }) => [sc.primaryBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
            accessibilityLabel="Use this photo"
          >
            <Text style={sc.primaryBtnText}>Use photo</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Scanning ──────────────────────────────────────────────────────────────────

  if (state.kind === "scanning") {
    return (
      <View style={sc.root} onLayout={onRootLayout}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image
          source={{ uri: state.uri }}
          style={{ position: "absolute", left: frame.x, top: frame.y, width: frame.size, height: frame.size }}
        />
        <FrameMask frame={frame} veil={alpha(D.bg, 0.94)} glow>
          <ScanLine size={frame.size} />
        </FrameMask>
        <View style={[sc.scanStatus, { bottom: bottom + 32 }]} pointerEvents="none">
          <View style={{ flex: 1, gap: 8, paddingBottom: 12 }}>
            <Text style={sc.statusTitle}>Identifying{"\n"}your plant</Text>
            <Text style={[sc.captionText, { textAlign: "left" }]}>
              {slow ? "Still working. A slow connection can take a little longer" : "This takes a few seconds"}
            </Text>
          </View>
          <SproutArt pose="magnifier" height={168} />
        </View>
      </View>
    );
  }

  // ── Results ───────────────────────────────────────────────────────────────────

  if (state.kind === "results") {
    const best = state.results[0];
    const confident = best.score >= GOOD_MATCH;
    const retake = () => {
      setShowAll(false);
      setState({ kind: "camera" });
    };
    const closeBtn = (
      <Pressable
        onPress={retake}
        style={[sc.iconBtn, { backgroundColor: D.raised }]}
        accessibilityLabel="Retake photo"
      >
        <Ionicons name="close" size={22} color={D.ink} />
      </Pressable>
    );

    // One strong match: show it on its own, with a one-tap confirm.
    if (confident && !showAll) {
      const common = best.commonNames[0];
      const pct = Math.round(best.score * 100);
      return (
        <View style={[sc.root, { backgroundColor: D.bg }]} onLayout={onRootLayout}>
          <Stack.Screen options={{ headerShown: false }} />
          <ScrollView
            contentContainerStyle={[sc.resultsPanel, { paddingTop: top + 8, paddingBottom: bottom + 24 }]}
            showsVerticalScrollIndicator={false}
          >
            {closeBtn}
            <View style={[sc.disc, sc.discRing]}>
              <Image source={{ uri: state.uri }} style={sc.discPhoto} resizeMode="cover" />
              <View style={sc.discBadge}>
                <Ionicons name="checkmark" size={20} color={D.onPrimary} />
              </View>
            </View>

            <Text style={sc.matchName}>Looks like{"\n"}{common ?? best.scientificName}</Text>
            {common ? <Text style={sc.matchSpecies}>{best.scientificName}</Text> : null}
            <Text style={sc.matchPct}>{pct}% match</Text>
            <View style={sc.matchMeter}>
              <View style={[sc.matchMeterFill, { width: `${pct}%` }]} />
            </View>

            <View style={{ flex: 1, minHeight: 24 }} />
            {/* Sprout cheers; the way back to the other matches is what it is "saying" */}
            <View style={sc.cheerRow}>
              {state.results.length > 1 ? (
                <Pressable
                  onPress={() => setShowAll(true)}
                  style={({ pressed }) => [sc.bubble, pressed && { backgroundColor: D.card }]}
                  accessibilityRole="button"
                  accessibilityLabel="Not right? See other matches"
                >
                  <Text style={sc.bubbleLead}>Not right?</Text>
                  <Text style={sc.bubbleText}>See other matches</Text>
                  <View style={sc.bubbleTail} />
                </Pressable>
              ) : (
                <View style={{ flex: 1 }} />
              )}
              <SproutArt pose="cheer" height={168} style={{ marginRight: -12 }} />
            </View>
            <Pressable
              onPress={() => handlePickResult(state.uri, best)}
              style={({ pressed }) => [sc.primaryBtn, { marginTop: 8 }, pressed && { opacity: 0.85 }]}
            >
              <Text style={sc.primaryBtnText}>That's it</Text>
            </Pressable>
          </ScrollView>
        </View>
      );
    }

    // Several candidates: let the user pick.
    return (
      <View style={[sc.root, { backgroundColor: D.bg }]} onLayout={onRootLayout}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScrollView
          contentContainerStyle={[sc.resultsPanel, { paddingTop: top + 8, paddingBottom: bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {closeBtn}

          {/* The square that was identified, shown as a specimen disc. When no match is
              strong, Sprout wonders beside it. */}
          <View style={sc.listHead}>
            <View style={[sc.discSmall, sc.discRing]}>
              <Image source={{ uri: state.uri }} style={sc.discSmallPhoto} resizeMode="cover" />
            </View>
            {!confident && (
              <View style={sc.wonder} pointerEvents="none">
                <Text style={sc.wonderMark}>?</Text>
                <SproutArt pose="wonder" height={124} />
              </View>
            )}
          </View>

          <Text style={sc.resultsTitle}>Best matches</Text>
          <Text style={sc.resultsSub}>
            {confident
              ? "Tap the one that matches your plant"
              : "No strong match. Pick the closest one, or retake the photo closer up"}
          </Text>
          <View style={{ gap: 10, marginTop: 24 }}>
            {state.results.map((r, i) => (
              <ResultRow
                key={r.scientificName}
                result={r}
                best={i === 0}
                onPress={() => handlePickResult(state.uri, r)}
              />
            ))}
          </View>

          <View style={{ flex: 1, minHeight: 24 }} />
          <Pressable
            onPress={retake}
            style={({ pressed }) => [sc.primaryBtn, { marginTop: 8 }, pressed && { opacity: 0.85 }]}
          >
            <Text style={sc.primaryBtnText}>Retake photo</Text>
          </Pressable>
          <Pressable onPress={() => goManual()} hitSlop={8} style={{ alignSelf: "center", marginTop: 16 }}>
            <Text style={sc.linkText}>Search by name instead</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  // ── Resolving ─────────────────────────────────────────────────────────────────

  if (state.kind === "resolving") {
    const common = state.chosen.commonNames[0];
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={24} />
        <View style={[StyleSheet.absoluteFill, sc.resolving]}>
          <Text style={sc.resolvingName}>{common ?? state.chosen.scientificName}</Text>
          {common ? (
            <Text style={sc.resolvingSpecies} numberOfLines={2}>{state.chosen.scientificName}</Text>
          ) : null}
          <ActivityIndicator color={D.ink} style={{ marginTop: 28 }} />
          <Text style={sc.resolvingHint}>Looking up its care needs</Text>
        </View>
      </View>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────────

  const errConfig: Record<ErrorType, { title: string; body: string; showRetry: boolean }> = {
    low_confidence: {
      title: "Couldn't see that clearly",
      body: "The photo didn't give us enough to go on. Try moving closer or improving the lighting.",
      showRetry: true,
    },
    not_found: {
      title: "We couldn't recognise this plant",
      body: "Try again with the plant filling the square and its leaves in focus, or search by name.",
      showRetry: true,
    },
    rate_limit: {
      title: "Scanning is busy today",
      body: "You've hit today's scan limit. Search by name to continue.",
      showRetry: false,
    },
    network: {
      title: "Something went wrong",
      body: "We couldn't reach the server. Check your connection and try again.",
      showRetry: true,
    },
  };

  if (state.kind === "error") {
    const cfg = errConfig[state.type];
    return (
      <View style={[sc.root, { backgroundColor: D.bg }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[sc.errorWrap, { paddingTop: top + 8, paddingBottom: bottom + 24 }]}>
          <Pressable
            onPress={goBack}
            style={[sc.iconBtn, { backgroundColor: D.raised }]}
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={22} color={D.ink} />
          </Pressable>
          <View style={sc.errorCenter}>
            <SproutArt pose="wonder" height={176} />
            <Text style={sc.errTitle}>{cfg.title}</Text>
            <Text style={sc.errBody}>{cfg.body}</Text>
          </View>
          {cfg.showRetry && (
            <Pressable
              onPress={() => setState({ kind: "camera" })}
              style={({ pressed }) => [sc.primaryBtn, pressed && { opacity: 0.85 }]}
              accessibilityLabel="Retake photo"
            >
              <Text style={sc.primaryBtnText}>Retake photo</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => goManual(state.hintName)}
            style={({ pressed }) => [
              cfg.showRetry ? sc.secondaryBtn : sc.primaryBtn,
              { marginTop: 12 },
              pressed && { opacity: 0.85 },
            ]}
            accessibilityLabel="Search by name"
          >
            <Text style={cfg.showRetry ? sc.secondaryBtnText : sc.primaryBtnText}>Search by name</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return null;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const sc = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.shadow },

  // Top bar
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    zIndex: 10,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: alpha(D.shadow, 0.4),
    alignItems: "center",
    justifyContent: "center",
  },

  captionText: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 20,
    color: alpha(D.ink, 0.72),
    textAlign: "center",
  },
  scanStatus: {
    position: "absolute",
    left: 24,
    right: 16,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
  },
  statusTitle: { fontFamily: F.x, fontSize: 30, lineHeight: 36, color: WHITE },

  // Bottom bar
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingTop: 20,
    zIndex: 10,
  },
  galleryBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: alpha(D.shadow, 0.4),
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  galleryThumb: { width: 48, height: 48 },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: WHITE,
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: WHITE,
  },

  // Tips
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 24,
    paddingTop: 28,
    backgroundColor: D.card,
    borderTopLeftRadius: R.card,
    borderTopRightRadius: R.card,
    borderTopWidth: 1,
    borderColor: D.hair,
  },
  sheetTitle: { fontFamily: F.x, fontSize: 22, color: D.ink },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  tipText: { flex: 1, fontFamily: F.r, fontSize: 15, lineHeight: 20, color: D.ink },

  // Buttons
  primaryBtn: {
    height: 52,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  primaryBtnText: { fontFamily: F.d, fontSize: 16, color: D.onPrimary },
  secondaryBtn: {
    height: 52,
    borderRadius: R.pill,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: alpha(D.ink, 0.28),
    backgroundColor: alpha(D.shadow, 0.25),
  },
  secondaryBtnText: { fontFamily: F.s, fontSize: 15, color: D.ink },

  // Preview
  previewBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
  },
  titleBar: {
    alignSelf: "stretch",
    marginHorizontal: 16,
    height: 52,
    borderRadius: R.tile,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(D.bg, 0.72),
    borderWidth: 1,
    borderColor: D.hair,
  },
  previewTitle: { fontFamily: F.x, fontSize: 20, color: WHITE },
  // Pot stands just above the buttons, never overlapping them
  previewSprout: { position: "absolute", right: 8, bottom: "100%", marginBottom: 4 },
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

  // Results
  resultsPanel: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  // Photo in a solid amber ring with a small gap, so it reads as a framed specimen.
  discRing: {
    alignSelf: "center",
    padding: 6,
    borderWidth: 3,
    borderColor: D.primary,
  },
  disc: {
    width: DISC + 18,
    height: DISC + 18,
    borderRadius: (DISC + 18) / 2,
    marginTop: 8,
  },
  discPhoto: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    backgroundColor: D.card,
  },
  discBadge: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: D.green,
    borderWidth: 3,
    borderColor: D.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  matchName: {
    fontFamily: F.x,
    fontSize: 30,
    lineHeight: 36,
    color: D.ink,
    textAlign: "center",
    marginTop: 24,
  },
  matchSpecies: {
    fontFamily: F.r,
    fontStyle: "italic",
    fontSize: 15,
    color: D.sub,
    textAlign: "center",
    marginTop: 4,
  },
  matchPct: {
    fontFamily: F.x,
    fontSize: 44,
    lineHeight: 52,
    color: D.primary,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
    marginTop: 24,
  },
  matchMeter: {
    alignSelf: "center",
    width: "78%",
    height: 10,
    borderRadius: 5,
    marginTop: 12,
    backgroundColor: D.track,
    overflow: "hidden",
  },
  matchMeterFill: { height: 10, borderRadius: 5, backgroundColor: D.primary },
  cheerRow: { flexDirection: "row", alignItems: "flex-end" },
  // A speech bubble whose tail points at Sprout
  bubble: {
    flex: 1,
    marginRight: 16,
    marginBottom: 72,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: R.tile,
    backgroundColor: D.raised,
  },
  bubbleTail: {
    position: "absolute",
    right: -6,
    bottom: 18,
    width: 14,
    height: 14,
    borderRadius: 2,
    backgroundColor: D.raised,
    transform: [{ rotate: "45deg" }],
  },
  bubbleLead: { fontFamily: F.r, fontSize: 14, color: D.sub },
  bubbleText: { fontFamily: F.s, fontSize: 16, color: D.ink, marginTop: 2 },
  listHead: { alignItems: "center", marginTop: 4 },
  discSmall: {
    width: DISC_SMALL + 18,
    height: DISC_SMALL + 18,
    borderRadius: (DISC_SMALL + 18) / 2,
  },
  discSmallPhoto: {
    width: DISC_SMALL,
    height: DISC_SMALL,
    borderRadius: DISC_SMALL / 2,
    backgroundColor: D.card,
  },
  // Sprout stands to the right of the disc, wondering
  wonder: { position: "absolute", right: -8, bottom: -48 },
  wonderMark: {
    position: "absolute",
    top: 40,
    right: -8,
    fontFamily: F.x,
    fontSize: 30,
    color: D.primary,
    transform: [{ rotate: "12deg" }],
  },
  resultsTitle: { fontFamily: F.x, fontSize: 26, color: D.ink, textAlign: "center", marginTop: 20 },
  resultsSub: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 20,
    color: D.sub,
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    paddingRight: 16,
    borderRadius: R.tile,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  rowThumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: D.raised },
  rowThumbEmpty: { alignItems: "center", justifyContent: "center" },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowName: { flex: 1, fontFamily: F.s, fontSize: 16, color: D.ink },
  rowPct: {
    fontFamily: F.s,
    fontSize: 15,
    color: D.sub,
    fontVariant: ["tabular-nums"],
    textAlign: "right",
  },
  meter: { height: 6, borderRadius: 3, backgroundColor: D.track, overflow: "hidden" },
  meterFill: { height: 6, borderRadius: 3 },

  // Resolving
  resolving: {
    backgroundColor: alpha(D.bg, 0.72),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
  },
  resolvingName: { fontFamily: F.x, fontSize: 28, color: D.ink, textAlign: "center" },
  resolvingSpecies: {
    fontFamily: F.r,
    fontStyle: "italic",
    fontSize: 15,
    color: D.sub,
    textAlign: "center",
    marginTop: 4,
  },
  resolvingHint: { fontFamily: F.r, fontSize: 14, color: D.sub, marginTop: 12 },

  // Permission
  permWrap: {
    flex: 1,
    paddingHorizontal: 28,
    backgroundColor: D.bg,
  },
  permTitle: { fontFamily: F.x, fontSize: 26, color: D.ink, marginTop: 24, lineHeight: 32 },
  permBody: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, marginTop: 12 },
  permBtn: {
    marginTop: 28,
    height: 52,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  permBtnText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },

  // Error
  errorWrap: {
    flex: 1,
    paddingHorizontal: 20,
  },
  errorCenter: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  errTitle: { fontFamily: F.x, fontSize: 26, color: D.ink, marginTop: 24, lineHeight: 32, textAlign: "center" },
  errBody: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, marginTop: 8, textAlign: "center" },
  // Shared
  linkText: { fontFamily: F.s, fontSize: 14, color: D.primary },
});
