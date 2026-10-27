import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { router, Stack } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { IdentifyError, identifyPlant, type IdentifyResult } from "../../Components/identify";
import { fetchPlants, importFromLookup, searchWiderCatalog } from "../../Components/searchPlants";
import { useWizard } from "../../Components/WizardContext";

// ── Constants ─────────────────────────────────────────────────────────────────

const LOW_CONFIDENCE = 0.15;
const { width: SW, height: SH } = Dimensions.get("window");

const SCAN_MESSAGES = [
  "Reading leaf geometry…",
  "Analyzing vein patterns…",
  "Comparing edge morphology…",
  "Scanning botanical index…",
  "Measuring growth ratios…",
  "Cross-referencing flora…",
  "Examining surface texture…",
  "Mapping pigmentation…",
  "Identifying plant family…",
  "Calculating match score…",
];

// Remove "×" hybrid markers and collapse spaces before searching our DB.
const normalizeSpecies = (s: string) =>
  s.replace(/×/g, "").replace(/\s+/g, " ").trim();

// ── State machine ─────────────────────────────────────────────────────────────

type ErrorType = "low_confidence" | "not_found" | "rate_limit" | "network";

type ScanState =
  | { kind: "camera" }
  | { kind: "preview"; uri: string; width: number; height: number }
  | { kind: "scanning"; uri: string }
  | { kind: "results"; uri: string; results: IdentifyResult[] }
  | { kind: "resolving"; uri: string; chosen: IdentifyResult }
  | { kind: "error"; uri: string | null; type: ErrorType; hintName?: string };

// ── Image helpers ─────────────────────────────────────────────────────────────

async function compressPhoto(
  uri: string,
  width: number,
  height: number,
): Promise<string> {
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const actions: ImageManipulator.Action[] = scale < 1
    ? [{ resize: { width: Math.round(width * scale), height: Math.round(height * scale) } }]
    : [];
  const out = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return out.uri;
}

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

// ── ViewfinderFrame ───────────────────────────────────────────────────────────

function ViewfinderFrame() {
  const size = SW * 0.78;
  const top = SH * 0.18;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top,
        left: (SW - size) / 2,
        width: size,
        height: size,
      }}
    >
      {/* Corner brackets */}
      <View style={[sc.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 }]} />
      <View style={[sc.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 }]} />
      <View style={[sc.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
      <View style={[sc.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 }]} />
      <Text style={sc.hint}>Fit the whole plant, leaves in focus</Text>
    </View>
  );
}

// ── TopBar ────────────────────────────────────────────────────────────────────

function TopBar({
  onClose,
  flash,
  onFlash,
}: {
  onClose: () => void;
  flash: "off" | "on";
  onFlash: () => void;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[sc.topBar, { paddingTop: top + 8 }]}>
      <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close camera" style={sc.iconBtn}>
        <Ionicons name="close" size={24} color="#fff" />
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={onFlash} hitSlop={10} accessibilityLabel="Toggle flash" style={sc.iconBtn}>
          <Ionicons
            name={flash === "on" ? "flash" : "flash-off"}
            size={22}
            color={flash === "on" ? D.mustard : "#fff"}
          />
        </Pressable>
        <Pressable hitSlop={10} accessibilityLabel="Help" style={sc.iconBtn}>
          <Ionicons name="help-circle-outline" size={22} color="#fff" />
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
    <View style={[sc.bottomBar, { paddingBottom: bottom + 20 }]}>
      {/* Gallery thumbnail or placeholder */}
      <Pressable
        onPress={onGallery}
        disabled={disabled}
        accessibilityLabel="Choose from gallery"
        style={sc.galleryBtn}
      >
        {galleryUri ? (
          <Image source={{ uri: galleryUri }} style={sc.galleryThumb} />
        ) : (
          <Ionicons name="image-outline" size={26} color="#fff" />
        )}
      </Pressable>

      {/* Shutter */}
      <Pressable
        onPress={onShutter}
        disabled={disabled}
        accessibilityLabel="Take photo"
        style={({ pressed }) => [sc.shutter, pressed && { transform: [{ scale: 0.93 }] }]}
      >
        <View style={sc.shutterInner} />
      </Pressable>

      {/* Flip */}
      <Pressable
        onPress={onFlip}
        disabled={disabled}
        accessibilityLabel="Flip camera"
        style={sc.iconBtn}
      >
        <Ionicons name="camera-reverse-outline" size={28} color="#fff" />
      </Pressable>
    </View>
  );
}

// ── PulsingDot ────────────────────────────────────────────────────────────────

function PulsingDot({ delay }: { delay: number }) {
  const opacity = useSharedValue(0.3);
  const dotStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1,   { duration: 400 }),
          withTiming(0.3, { duration: 400 }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(opacity);
  }, [delay]);
  return <Animated.View style={[sc.dot, dotStyle]} />;
}

// ── ScanningOverlay ───────────────────────────────────────────────────────────

function ScanningOverlay() {
  const sweepY      = useSharedValue(0);
  const cornerPulse = useSharedValue(1);
  const textOpacity = useSharedValue(1);
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    sweepY.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.linear }),
      -1,
      false,
    );
    cornerPulse.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1,    { duration: 900, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
    );

    let idx = 0;
    const timer = setInterval(() => {
      // Fade out → swap message → fade in
      textOpacity.value = withSequence(
        withTiming(0, { duration: 200 }),
        withTiming(1, { duration: 320 }),
      );
      setTimeout(() => {
        idx = (idx + 1) % SCAN_MESSAGES.length;
        setMsgIdx(idx);
      }, 200);
    }, 2200);

    return () => {
      cancelAnimation(sweepY);
      cancelAnimation(cornerPulse);
      cancelAnimation(textOpacity);
      clearInterval(timer);
    };
  }, []);

  const sweepStyle  = useAnimatedStyle(() => ({ top: `${sweepY.value * 100}%` }));
  const frameStyle  = useAnimatedStyle(() => ({ transform: [{ scale: cornerPulse.value }] }));
  const textStyle   = useAnimatedStyle(() => ({ opacity: textOpacity.value }));

  const frameSize = SW * 0.72;
  const frameTop  = (SH - frameSize) / 2 - SH * 0.04;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Dark veil */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.38)" }]} />

      {/* Sweep band */}
      <Animated.View style={[sc.sweepWrap, sweepStyle]}>
        <LinearGradient
          colors={[
            "rgba(127,181,97,0)",
            "rgba(127,181,97,0.22)",
            "rgba(127,181,97,0.55)",
            "rgba(127,181,97,0.22)",
            "rgba(127,181,97,0)",
          ]}
          style={sc.sweepBand}
        />
        <View style={sc.sweepLine} />
      </Animated.View>

      {/* Pulsing analysis frame */}
      <Animated.View
        style={[
          frameStyle,
          { position: "absolute", top: frameTop, left: (SW - frameSize) / 2, width: frameSize, height: frameSize },
        ]}
      >
        <View style={[sc.scanCorner, { top: 0, left: 0, borderTopWidth: 2.5, borderLeftWidth: 2.5 }]} />
        <View style={[sc.scanCorner, { top: 0, right: 0, borderTopWidth: 2.5, borderRightWidth: 2.5 }]} />
        <View style={[sc.scanCorner, { bottom: 0, left: 0, borderBottomWidth: 2.5, borderLeftWidth: 2.5 }]} />
        <View style={[sc.scanCorner, { bottom: 0, right: 0, borderBottomWidth: 2.5, borderRightWidth: 2.5 }]} />
      </Animated.View>

      {/* Status text + bouncing dots */}
      <View style={sc.scanMsgWrap}>
        <View style={sc.scanDots}>
          <PulsingDot delay={0} />
          <PulsingDot delay={220} />
          <PulsingDot delay={440} />
        </View>
        <Animated.Text style={[sc.scanMsg, textStyle]}>
          {SCAN_MESSAGES[msgIdx]}
        </Animated.Text>
      </View>
    </View>
  );
}

// ── ResultChip ────────────────────────────────────────────────────────────────

function ResultChip({
  result,
  onPress,
}: {
  result: IdentifyResult;
  onPress: () => void;
}) {
  const pct = Math.round(result.score * 100);
  const good = result.score >= 0.5;
  const name = result.commonNames[0] ?? result.scientificName;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${pct}% confidence`}
      style={({ pressed }) => [sc.chip, pressed && { opacity: 0.78 }]}
    >
      <View style={[sc.chipThumb, { backgroundColor: good ? "rgba(111,154,91,0.18)" : "rgba(232,162,74,0.18)" }]}>
        <Ionicons name="leaf" size={20} color={good ? D.sage : D.orange} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={sc.chipName} numberOfLines={1}>{name}</Text>
        <Text style={sc.chipSpecies} numberOfLines={1}>{result.scientificName}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <View style={[sc.confPill, { backgroundColor: good ? "rgba(111,154,91,0.20)" : "rgba(232,162,74,0.20)" }]}>
          <Text style={[sc.confText, { color: good ? D.greenText : D.orangeText }]}>{pct}%</Text>
        </View>
        <Ionicons name="chevron-forward" size={14} color={D.faint} />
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

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/setup/search");
  }, []);

  const goManual = useCallback((q?: string) => {
    if (q) router.replace({ pathname: "/setup/search", params: { q } });
    else router.replace("/setup/search");
  }, []);

  // ── Capture ──────────────────────────────────────────────────────────────────

  const handleShutter = useCallback(async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
    if (!photo) return;
    setState({ kind: "preview", uri: photo.uri, width: photo.width, height: photo.height });
  }, []);

  const handleGallery = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.9,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setLastGalleryUri(asset.uri);
    setState({ kind: "preview", uri: asset.uri, width: asset.width ?? 1280, height: asset.height ?? 1280 });
  }, []);

  // ── Identify ─────────────────────────────────────────────────────────────────

  const handleUsePhoto = useCallback(
    async (uri: string, width: number, height: number) => {
      setState({ kind: "scanning", uri });
      try {
        const compressed = await compressPhoto(uri, width, height);
        const results = await identifyPlant(compressed);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (!results.length || results[0].score < LOW_CONFIDENCE) {
          setState({ kind: "error", uri, type: "low_confidence" });
        } else {
          setState({ kind: "results", uri, results: results.slice(0, 3) });
        }
      } catch (e) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        const code = e instanceof IdentifyError ? e.code : "network";
        setState({
          kind: "error",
          uri,
          type: code === "not_found" ? "not_found"
              : code === "rate_limit" ? "rate_limit"
              : "network",
        });
      }
    },
    [],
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
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <CameraView
          ref={cameraRef}
          facing={facing}
          flash={flash}
          style={StyleSheet.absoluteFill}
        />
        <ViewfinderFrame />
        <TopBar
          onClose={goBack}
          flash={flash}
          onFlash={() => setFlash((f) => (f === "off" ? "on" : "off"))}
        />
        <BottomBar
          onShutter={handleShutter}
          onFlip={() => setFacing((f) => (f === "back" ? "front" : "back"))}
          onGallery={handleGallery}
          galleryUri={lastGalleryUri}
          disabled={false}
        />
      </View>
    );
  }

  // ── Preview ───────────────────────────────────────────────────────────────────

  if (state.kind === "preview") {
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={["rgba(0,0,0,0.5)", "transparent", "transparent", "rgba(0,0,0,0.7)"]}
          locations={[0, 0.15, 0.7, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={[sc.previewBar, { paddingTop: top + 12 }]}>
          <Text style={sc.previewTitle}>Use this photo?</Text>
        </View>
        <View style={[sc.previewActions, { paddingBottom: bottom + 28 }]}>
          <Pressable
            onPress={() => setState({ kind: "camera" })}
            style={sc.retakeBtn}
            accessibilityLabel="Retake photo"
          >
            <Ionicons name="camera-outline" size={20} color={D.ink} />
            <Text style={sc.retakeText}>Retake</Text>
          </Pressable>
          <Pressable
            onPress={() => handleUsePhoto(state.uri, state.width, state.height)}
            style={sc.useBtn}
            accessibilityLabel="Use this photo"
          >
            <Text style={sc.useBtnText}>Use photo</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Scanning ──────────────────────────────────────────────────────────────────

  if (state.kind === "scanning") {
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <ScanningOverlay />
      </View>
    );
  }

  // ── Results ───────────────────────────────────────────────────────────────────

  if (state.kind === "results") {
    const photoH = SH * 0.50;
    return (
      <View style={[sc.root, { backgroundColor: D.bg }]}>
        <Stack.Screen options={{ headerShown: false }} />

        {/* Photo — top half, rounded bottom edge */}
        <View style={{ width: SW, height: photoH, overflow: "hidden", borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
          <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <LinearGradient
            colors={["rgba(0,0,0,0.48)", "transparent"]}
            locations={[0, 0.32]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <Pressable
            onPress={() => setState({ kind: "camera" })}
            style={[sc.iconBtn, { position: "absolute", top: top + 12, left: 16 }]}
            accessibilityLabel="Retake photo"
          >
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>

        {/* Results panel */}
        <View style={[sc.resultsPanel, { paddingBottom: bottom + 20 }]}>
          <Text style={sc.resultsPanelTitle}>Best matches</Text>
          <Text style={sc.resultsPanelSub}>Select a result to add this plant</Text>
          <View style={{ gap: 10, marginTop: 16 }}>
            {state.results.map((r) => (
              <ResultChip
                key={r.scientificName}
                result={r}
                onPress={() => handlePickResult(state.uri, r)}
              />
            ))}
          </View>
          <Pressable onPress={() => goManual()} style={{ alignSelf: "center", marginTop: 16 }}>
            <Text style={sc.linkText}>Enter manually instead</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Resolving ─────────────────────────────────────────────────────────────────

  if (state.kind === "resolving") {
    const displayName = state.chosen.commonNames[0] ?? state.chosen.scientificName;
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center", paddingHorizontal: 36 }]}>
          <View style={sc.resolvingIcon}>
            <Ionicons name="leaf" size={32} color={D.sage} />
          </View>
          <Text style={sc.resolvingName}>{displayName}</Text>
          <Text style={sc.resolvingSpecies} numberOfLines={2}>{state.chosen.scientificName}</Text>
          <View style={sc.resolvingDots}>
            <PulsingDot delay={0} />
            <PulsingDot delay={220} />
            <PulsingDot delay={440} />
          </View>
          <Text style={sc.resolvingHint}>Confirming details…</Text>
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
      title: "We couldn't identify this one",
      body: "This plant isn't in our database yet. Search by name and we'll help you find it.",
      showRetry: false,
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
        <View style={[sc.errorWrap, { paddingTop: top + 20, paddingBottom: bottom + 32 }]}>
          <Pressable onPress={goBack} style={[sc.iconBtn, { alignSelf: "flex-start" }]}>
            <Ionicons name="close" size={24} color={D.ink} />
          </Pressable>
          <View style={sc.errorIcon}>
            <Ionicons
              name={state.type === "rate_limit" ? "timer-outline" : "leaf-outline"}
              size={40}
              color={D.primary}
            />
          </View>
          <Text style={sc.errTitle}>{cfg.title}</Text>
          <Text style={sc.errBody}>{cfg.body}</Text>
          <View style={sc.errorBtns}>
            {cfg.showRetry && state.uri && (
              <Pressable
                onPress={() =>
                  setState({ kind: "preview", uri: state.uri!, width: 1280, height: 1280 })
                }
                style={sc.retakeBtn}
                accessibilityLabel="Retake photo"
              >
                <Ionicons name="camera-outline" size={18} color={D.ink} />
                <Text style={sc.retakeText}>Retake</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => goManual(state.hintName)}
              style={sc.useBtn}
              accessibilityLabel="Search by name"
            >
              <Text style={sc.useBtnText}>Enter manually</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return null;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const sc = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },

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
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(0,0,0,0.40)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Viewfinder
  corner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: "#ffffff",
    borderRadius: 2,
  },
  hint: {
    position: "absolute",
    bottom: -28,
    alignSelf: "center",
    fontFamily: F.r,
    fontSize: 13,
    color: "rgba(255,255,255,0.80)",
    textAlign: "center",
  },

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
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  galleryThumb: { width: 52, height: 52 },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#fff",
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#fff",
  },

  // Scanning overlay
  sweepWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 80,
    marginTop: -40,
  },
  sweepBand: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sweepLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2.5,
    top: "50%",
    backgroundColor: "rgba(127,181,97,0.95)",
    shadowColor: D.green,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  scanCorner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: D.sage,
    borderRadius: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: D.sage,
  },
  scanDots: {
    flexDirection: "row",
    gap: 5,
    marginBottom: 10,
  },
  scanMsgWrap: {
    position: "absolute",
    bottom: "12%",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  scanMsg: {
    fontFamily: F.m,
    fontSize: 15,
    color: "rgba(255,255,255,0.88)",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
    textAlign: "center",
  },

  // Preview
  previewBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingBottom: 12,
    zIndex: 10,
  },
  previewTitle: {
    fontFamily: F.d,
    fontSize: 18,
    color: "#fff",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  previewActions: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingHorizontal: 24,
  },
  retakeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: R.pill,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  retakeText: { fontFamily: F.s, fontSize: 15, color: D.ink },
  useBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  useBtnText: { fontFamily: F.d, fontSize: 16, color: D.onPrimary },

  // Results panel
  resultsPanel: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  resultsPanelTitle: {
    fontFamily: F.x,
    fontSize: 22,
    color: D.ink,
    letterSpacing: -0.3,
  },
  resultsPanelSub: {
    fontFamily: F.r,
    fontSize: 13,
    color: D.sub,
    marginTop: 3,
  },

  // Result chips
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: R.card,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  chipThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  chipName: { fontFamily: F.s, fontSize: 15, color: D.ink },
  chipSpecies: { fontFamily: F.r, fontStyle: "italic", fontSize: 12, color: D.sub, marginTop: 2 },
  confPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.pill,
  },
  confText: { fontFamily: F.s, fontSize: 12 },

  // Resolving
  resolvingIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(111,154,91,0.16)",
    borderWidth: 1,
    borderColor: "rgba(111,154,91,0.32)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  resolvingName: {
    fontFamily: F.x,
    fontSize: 26,
    color: D.ink,
    textAlign: "center",
    letterSpacing: -0.3,
  },
  resolvingSpecies: {
    fontFamily: F.r,
    fontStyle: "italic",
    fontSize: 14,
    color: D.sub,
    textAlign: "center",
    marginTop: 6,
  },
  resolvingDots: {
    flexDirection: "row",
    gap: 6,
    marginTop: 26,
  },
  resolvingHint: {
    fontFamily: F.r,
    fontSize: 13,
    color: D.faint,
    marginTop: 10,
  },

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
    height: 54,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  permBtnText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },

  // Error
  errorWrap: {
    flex: 1,
    paddingHorizontal: 28,
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 40,
    ...SHADOW,
  },
  errTitle: { fontFamily: F.x, fontSize: 26, color: D.ink, marginTop: 20, lineHeight: 32 },
  errBody: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, marginTop: 10 },
  errorBtns: {
    flexDirection: "row",
    gap: 12,
    marginTop: 28,
  },

  // Shared
  linkText: { fontFamily: F.s, fontSize: 14, color: D.primary },
});
