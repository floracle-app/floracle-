import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { router, Stack } from "expo-router";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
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
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import { IdentifyError, identifyPlant, type IdentifyResult } from "../../Components/identify";
import { fetchPlants, importFromLookup, searchWiderCatalog } from "../../Components/searchPlants";
import { useWizard } from "../../Components/WizardContext";
import sproutFaces from "../../../assets/sprout/sprout_faces.json";

// ── Constants ─────────────────────────────────────────────────────────────────

const LOW_CONFIDENCE = 0.15;
const GOOD_MATCH = 0.5;
const SLOW_AFTER_MS = 8000;
const SEND_SIZE = 1024; // the cropped square is sent at most this many pixels wide
const DISC = 168; // diameter of the photo on the results screen

// Sprout reacts to each step. Same artwork as onboarding (Sprout in its pot).
const SPROUT = {
  curious: require("../../../assets/sprout/sprout_face_curious.png"),
  wondering: require("../../../assets/sprout/sprout_face_wondering.png"),
  delighted: require("../../../assets/sprout/sprout_face_delighted.png"),
};
const SPROUT_RATIO = sproutFaces.size[0] / sproutFaces.size[1];

function Sprout({ face, height }: { face: keyof typeof SPROUT; height: number }) {
  return (
    <Image
      source={SPROUT[face]}
      style={{ height, width: Math.round(height * SPROUT_RATIO) }}
      resizeMode="contain"
      accessible={false}
    />
  );
}

const VEIL = alpha(D.shadow, 0.55); // darkens everything outside the frame
const WHITE = D.ink; // the frame, icons and text drawn over the camera

const TIPS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: "scan-outline", text: "Fill the square with one plant. Only the square is sent." },
  { icon: "leaf-outline", text: "Get close enough that the leaves are sharp" },
  { icon: "flower-outline", text: "Include a flower or fruit if the plant has one" },
  { icon: "sunny-outline", text: "Shoot in even light, without glare" },
];

// Remove "×" hybrid markers and collapse spaces before searching our DB.
const normalizeSpecies = (s: string) =>
  s.replace(/×/g, "").replace(/\s+/g, " ").trim();

// ── State machine ─────────────────────────────────────────────────────────────

type ErrorType = "low_confidence" | "not_found" | "rate_limit" | "network";

type ScanState =
  | { kind: "camera" }
  | { kind: "preview"; uri: string }
  | { kind: "scanning"; uri: string }
  | { kind: "results"; uri: string; results: IdentifyResult[] } // uri: the cropped square
  | { kind: "resolving"; uri: string; chosen: IdentifyResult }
  | { kind: "error"; type: ErrorType; hintName?: string };

// ── The frame ─────────────────────────────────────────────────────────────────

type Size = { w: number; h: number };
type Frame = { x: number; y: number; size: number };

// The square that is photographed and sent for identification. The camera, preview and
// scanning steps all draw it from this one function, so it never moves between them.
function frameFor({ w, h }: Size): Frame {
  const size = Math.round(Math.min(w * 0.8, h * 0.5));
  return { x: Math.round((w - size) / 2), y: Math.round(h * 0.42 - size / 2), size };
}

// ── Image helpers ─────────────────────────────────────────────────────────────

// Cuts the frame's square out of a photo shown full screen with "cover" (as the camera
// preview and the preview Image both are), so only what the user framed is sent.
async function cropToFrame(uri: string, view: Size, frame: Frame): Promise<string> {
  // A first pass applies the photo's rotation, so width and height match the screen.
  const base = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  const scale = Math.max(view.w / base.width, view.h / base.height);
  const offX = (view.w - base.width * scale) / 2;
  const offY = (view.h - base.height * scale) / 2;
  const side = Math.floor(Math.min(frame.size / scale, base.width, base.height));
  const clampTo = (v: number, max: number) => Math.round(Math.min(Math.max(0, v), max));
  const crop = {
    originX: clampTo((frame.x - offX) / scale, base.width - side),
    originY: clampTo((frame.y - offY) / scale, base.height - side),
    width: side,
    height: side,
  };
  const actions: ImageManipulator.Action[] = [{ crop }];
  if (side > SEND_SIZE) actions.push({ resize: { width: SEND_SIZE, height: SEND_SIZE } });
  const out = await ImageManipulator.manipulateAsync(base.uri, actions, {
    compress: 0.8,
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

// ── FrameMask: darkens everything outside the square ─────────────────────────

function FrameMask({
  frame,
  veil = VEIL,
  children,
}: {
  frame: Frame;
  veil?: string;
  children?: ReactNode;
}) {
  const { x, y, size } = frame;
  const v = { backgroundColor: veil };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[sc.veil, v, { top: 0, left: 0, right: 0, height: y }]} />
      <View style={[sc.veil, v, { top: y + size, left: 0, right: 0, bottom: 0 }]} />
      <View style={[sc.veil, v, { top: y, left: 0, width: x, height: size }]} />
      <View style={[sc.veil, v, { top: y, left: x + size, right: 0, height: size }]} />
      {/* Inside the square: anything drawn here (the scan line) is clipped to it */}
      <View style={{ position: "absolute", left: x, top: y, width: size, height: size, overflow: "hidden" }}>
        {children}
      </View>
      <View style={{ position: "absolute", left: x, top: y, width: size, height: size }}>
        <View style={[sc.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 }]} />
        <View style={[sc.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 }]} />
        <View style={[sc.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
        <View style={[sc.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 }]} />
      </View>
    </View>
  );
}

// Text just under the square.
function FrameCaption({ frame, children }: { frame: Frame; children: ReactNode }) {
  return (
    <View style={[sc.caption, { top: frame.y + frame.size + 16 }]} pointerEvents="none">
      {children}
    </View>
  );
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

// ── ScanLine: one quiet sweep, inside the square only ─────────────────────────

const TRAIL = 72;

function ScanLine({ size }: { size: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(
      withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
      -1,
      false,
    );
    return () => cancelAnimation(t);
  }, [t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -TRAIL + t.value * (size + TRAIL) }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, right: 0, height: TRAIL }, style]}>
      <LinearGradient
        colors={[alpha(D.primary, 0), alpha(D.primary, 0.2)]}
        style={StyleSheet.absoluteFill}
      />
      <View style={sc.scanLine} />
    </Animated.View>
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
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${pct}% match`}
      style={({ pressed }) => [
        sc.row,
        best && { borderColor: alpha(D.primary, 0.6) },
        pressed && { backgroundColor: D.raised },
      ]}
    >
      <View style={sc.rowTop}>
        <View style={{ flex: 1 }}>
          <Text style={sc.rowName} numberOfLines={1}>{name}</Text>
          {common ? (
            <Text style={sc.rowSpecies} numberOfLines={1}>{result.scientificName}</Text>
          ) : null}
        </View>
        <Text style={[sc.rowPct, best && { color: D.ink }]}>{pct}%</Text>
        <Ionicons name="chevron-forward" size={16} color={D.faint} />
      </View>
      {/* How sure the match is, as a share of the row */}
      <View style={sc.meter}>
        <View
          style={[
            sc.meterFill,
            { width: `${Math.max(2, pct)}%`, backgroundColor: best ? D.primary : alpha(D.ink, 0.28) },
          ]}
        />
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
    setState({ kind: "preview", uri: photo.uri });
  }, []);

  const handleGallery = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.9,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setLastGalleryUri(asset.uri);
    setState({ kind: "preview", uri: asset.uri });
  }, []);

  // ── Identify ─────────────────────────────────────────────────────────────────

  const handleUsePhoto = useCallback(
    async (uri: string) => {
      setState({ kind: "scanning", uri });
      try {
        const square = await cropToFrame(uri, view, frameFor(view));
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
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <FrameMask frame={frame} />
        <View style={[sc.previewBar, { paddingTop: top + 12 }]}>
          <View style={sc.titleBar}>
            <Text style={sc.previewTitle}>Use this photo?</Text>
          </View>
        </View>
        <FrameCaption frame={frame}>
          <Text style={sc.captionText}>Only the square is sent to identify your plant</Text>
        </FrameCaption>
        <View style={[sc.previewActions, { paddingBottom: bottom + 24 }]}>
          <View style={sc.previewSprout} pointerEvents="none">
            <Sprout face="curious" height={96} />
          </View>
          <Pressable
            onPress={() => setState({ kind: "camera" })}
            style={({ pressed }) => [sc.secondaryBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
            accessibilityLabel="Retake photo"
          >
            <Text style={sc.secondaryBtnText}>Retake</Text>
          </Pressable>
          <Pressable
            onPress={() => handleUsePhoto(state.uri)}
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
        <Image source={{ uri: state.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <FrameMask frame={frame} veil={alpha(D.bg, 0.94)}>
          <ScanLine size={frame.size} />
        </FrameMask>
        <View style={[sc.scanStatus, { bottom: bottom + 32 }]} pointerEvents="none">
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={sc.statusTitle}>Identifying{"\n"}your plant</Text>
            <Text style={[sc.captionText, { textAlign: "left" }]}>
              {slow ? "Still working. A slow connection can take a little longer" : "This takes a few seconds"}
            </Text>
          </View>
          <Sprout face="curious" height={136} />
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
            {/* Above the card (zIndex for iOS, elevation for Android, where the card's own
                elevation would otherwise draw it on top) */}
            <View style={[sc.disc, { zIndex: 1, elevation: 8, backgroundColor: D.bg }]}>
              <Image source={{ uri: state.uri }} style={sc.discPhoto} resizeMode="cover" />
              <View style={sc.discBadge}>
                <Ionicons name="checkmark" size={18} color={D.onPrimary} />
              </View>
            </View>

            <View style={sc.matchCard}>
              <Text style={sc.matchName}>Looks like{"\n"}{common ?? best.scientificName}</Text>
              {common ? <Text style={sc.matchSpecies}>{best.scientificName}</Text> : null}
              <Text style={sc.matchPct}>{pct}% match</Text>
              <View style={[sc.meter, { height: 8, borderRadius: 4, alignSelf: "stretch" }]}>
                <View style={[sc.meterFill, { height: 8, borderRadius: 4, width: `${pct}%`, backgroundColor: D.primary }]} />
              </View>
            </View>

            {state.results.length > 1 && (
              <Pressable
                onPress={() => setShowAll(true)}
                style={({ pressed }) => [sc.otherRow, pressed && { backgroundColor: D.raised }]}
                accessibilityRole="button"
              >
                <Image source={{ uri: state.uri }} style={sc.otherThumb} resizeMode="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={sc.otherLead}>Not right?</Text>
                  <Text style={sc.otherText}>See other matches</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={D.faint} />
              </Pressable>
            )}

            <View style={{ flex: 1, minHeight: 24 }} />
            <View style={{ alignItems: "center" }}>
              <Sprout face="delighted" height={152} />
            </View>
            <Pressable
              onPress={() => handlePickResult(state.uri, best)}
              style={({ pressed }) => [sc.primaryBtn, { marginTop: 16 }, pressed && { opacity: 0.85 }]}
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

          {/* The square that was identified, shown as a specimen disc */}
          <View style={sc.disc}>
            <Image source={{ uri: state.uri }} style={sc.discPhoto} resizeMode="cover" />
          </View>

          <Text style={sc.resultsTitle}>Best matches</Text>
          <Text style={sc.resultsSub}>
            {confident
              ? "Tap the one that matches your plant"
              : "No strong match. Pick the closest one, or retake the photo closer up"}
          </Text>
          <View style={{ gap: 8, marginTop: 24 }}>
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
          <View style={sc.retakeRow}>
            <Pressable
              onPress={retake}
              style={({ pressed }) => [sc.secondaryBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
            >
              <Text style={sc.secondaryBtnText}>Retake photo</Text>
            </Pressable>
            {!confident && (
              <View style={sc.listSprout} pointerEvents="none">
                <Sprout face="wondering" height={96} />
              </View>
            )}
          </View>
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
            <Sprout face="wondering" height={168} />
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

  // Frame
  veil: { position: "absolute", backgroundColor: VEIL },
  corner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: D.primary,
    borderRadius: 4,
  },
  caption: {
    position: "absolute",
    left: 24,
    right: 24,
    alignItems: "center",
    gap: 4,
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
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: D.primary,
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
  previewSprout: { position: "absolute", right: 16, bottom: "100%", marginBottom: -8 },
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
  retakeRow: { flexDirection: "row", alignItems: "center", marginTop: 24 },
  listSprout: { position: "absolute", right: -4, bottom: -12 },
  discBadge: {
    position: "absolute",
    right: 6,
    bottom: 6,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: D.primary,
    borderWidth: 3,
    borderColor: D.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  // The card sits under the disc; the disc overlaps its top edge.
  matchCard: {
    marginTop: -(DISC + 16) / 2,
    paddingTop: (DISC + 16) / 2 + 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderRadius: R.card,
    backgroundColor: D.card,
    alignItems: "center",
    ...SHADOW,
  },
  matchName: { fontFamily: F.x, fontSize: 28, lineHeight: 34, color: D.ink, textAlign: "center" },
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
    fontSize: 28,
    color: D.primary,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
    marginTop: 16,
    marginBottom: 8,
  },
  otherRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    padding: 12,
    borderRadius: R.tile,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  otherThumb: { width: 40, height: 40, borderRadius: 20 },
  otherLead: { fontFamily: F.r, fontSize: 13, color: D.sub },
  otherText: { fontFamily: F.s, fontSize: 15, color: D.primary },
  // Photo in a thin ring with a small gap, so it reads as a framed specimen.
  disc: {
    alignSelf: "center",
    width: DISC + 16,
    height: DISC + 16,
    borderRadius: (DISC + 16) / 2,
    padding: 7,
    borderWidth: 1.5,
    borderColor: alpha(D.primary, 0.7),
    marginTop: 4,
  },
  discPhoto: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    backgroundColor: D.card,
  },
  resultsTitle: { fontFamily: F.x, fontSize: 24, color: D.ink, textAlign: "center", marginTop: 24 },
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
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    borderRadius: R.tile,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
    gap: 12,
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowName: { fontFamily: F.s, fontSize: 16, color: D.ink },
  // Scientific names are italic by botanical convention.
  rowSpecies: { fontFamily: F.r, fontStyle: "italic", fontSize: 13, color: D.sub, marginTop: 2 },
  rowPct: {
    fontFamily: F.s,
    fontSize: 15,
    color: D.sub,
    fontVariant: ["tabular-nums"],
    minWidth: 40,
    textAlign: "right",
  },
  meter: { height: 4, borderRadius: 2, backgroundColor: D.track, overflow: "hidden" },
  meterFill: { height: 4, borderRadius: 2 },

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
