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
  "Looking closely…",
  "Checking the leaves…",
  "Matching species…",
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

  // Step b: try the wider catalog, import if exact match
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
    // not fatal — fall through to manual search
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

// ── ScanningOverlay ───────────────────────────────────────────────────────────

function ScanningOverlay() {
  const sweepY   = useSharedValue(0);
  const magX     = useSharedValue(0);
  const magY     = useSharedValue(0);
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    // Sweep line: top → bottom loop
    sweepY.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.linear }),
      -1,
      false,
    );
    // Magnifying glass drift
    magX.value = withRepeat(
      withSequence(
        withTiming(36,  { duration: 2800, easing: Easing.inOut(Easing.quad) }),
        withTiming(-24, { duration: 2800, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    magY.value = withRepeat(
      withSequence(
        withTiming(-28, { duration: 3400, easing: Easing.inOut(Easing.quad) }),
        withTiming(20,  { duration: 3400, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    // Cycle status text every 1.5 s
    const timer = setInterval(
      () => setMsgIdx((i) => (i + 1) % SCAN_MESSAGES.length),
      1500,
    );
    return () => {
      cancelAnimation(sweepY);
      cancelAnimation(magX);
      cancelAnimation(magY);
      clearInterval(timer);
    };
  }, []);

  const sweepStyle = useAnimatedStyle(() => ({
    top: `${sweepY.value * 100}%`,
  }));
  const magStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: magX.value }, { translateY: magY.value }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Dark veil */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.35)" }]} />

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
        {/* The bright glowing line itself */}
        <View style={sc.sweepLine} />
      </Animated.View>

      {/* Floating magnifying glass */}
      <Animated.View style={[sc.magWrap, magStyle]}>
        <Ionicons name="search" size={38} color="rgba(255,255,255,0.55)" />
      </Animated.View>

      {/* Status text */}
      <View style={sc.scanMsgWrap}>
        <Text style={sc.scanMsg}>{SCAN_MESSAGES[msgIdx]}</Text>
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
      accessibilityLabel={`${name}, ${pct}% confidence, tap to select`}
      style={({ pressed }) => [sc.chip, pressed && { opacity: 0.8 }]}
    >
      <View style={sc.chipThumb}>
        <Ionicons name="leaf" size={20} color={D.sage} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={sc.chipName} numberOfLines={1}>{name}</Text>
        <Text style={sc.chipSpecies} numberOfLines={1}>{result.scientificName}</Text>
        <Text style={sc.chipHint}>Tap for details</Text>
      </View>
      <View style={[sc.confPill, { backgroundColor: good ? D.sage : D.orange }]}>
        <Text style={sc.confText}>{pct}%</Text>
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
      const outcome = await resolveSpecies(chosen.scientificName);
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
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={["rgba(0,0,0,0.25)", "rgba(0,0,0,0.72)"]}
          locations={[0, 0.55]}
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
        <View style={[sc.resultsWrap, { paddingBottom: bottom + 24 }]}>
          <Text style={sc.resultsLabel}>Best matches</Text>
          {state.results.map((r) => (
            <ResultChip
              key={r.scientificName}
              result={r}
              onPress={() => handlePickResult(state.uri, r)}
            />
          ))}
          <Pressable onPress={() => goManual()} style={{ alignSelf: "center", marginTop: 14 }}>
            <Text style={sc.linkText}>Enter manually instead</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Resolving ─────────────────────────────────────────────────────────────────

  if (state.kind === "resolving") {
    return (
      <View style={sc.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", gap: 16 }]}>
          <ActivityIndicator size="large" color={D.primary} />
          <Text style={sc.scanMsg}>
            Looking up {state.chosen.commonNames[0] ?? state.chosen.scientificName}…
          </Text>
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
  magWrap: {
    position: "absolute",
    top: "38%",
    left: "42%",
  },
  scanMsgWrap: {
    position: "absolute",
    bottom: "14%",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  scanMsg: {
    fontFamily: F.m,
    fontSize: 15,
    color: "rgba(255,255,255,0.85)",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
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

  // Result chips
  resultsWrap: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    gap: 10,
  },
  resultsLabel: {
    fontFamily: F.s,
    fontSize: 12,
    letterSpacing: 0.8,
    color: "rgba(255,255,255,0.6)",
    marginBottom: 2,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: R.card,
    backgroundColor: "rgba(21,23,26,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  chipThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  chipName: { fontFamily: F.s, fontSize: 15, color: D.ink },
  chipSpecies: { fontFamily: F.r, fontStyle: "italic", fontSize: 12, color: D.sub, marginTop: 1 },
  chipHint: { fontFamily: F.r, fontSize: 11, color: D.faint, marginTop: 2 },
  confPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.pill,
    alignSelf: "center",
  },
  confText: { fontFamily: F.s, fontSize: 12, color: "#fff" },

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
