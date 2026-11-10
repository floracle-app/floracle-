import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GlassSurface from "../../Components/GlassSurface";
import SensorPairRow from "../../Components/SensorPairRow";
import SoftField from "../../Components/SoftField";
import WizardFooter from "../../Components/WizardFooter";
import { D, F, R } from "../../Components/dashTheme";
import { useKeyboardHeight } from "../../Components/useKeyboardHeight";
import { useWizard } from "../../Components/WizardContext";
import { CloseButton } from "../../Components/StepTop";
import { getCurrentUserId } from "../../auth";
import { createEmptyZone, findZone, useZones } from "../../store/garden";

const SUGGESTIONS = ["Bedroom", "Kitchen", "Office"];
const LIGHT = ["Low", "Medium", "Bright"] as const;
type Light = (typeof LIGHT)[number];

// Segmented control in the iOS style: a translucent glass thumb slides behind the
// chosen option, and the chosen label turns amber instead of the whole segment filling.
const SEG_PAD = 4;
const SEG_GAP = 4;

function LightSegment({
  value,
  onChange,
}: {
  value: Light;
  onChange: (l: Light) => void;
}) {
  const index = LIGHT.indexOf(value);
  const [width, setWidth] = useState(0);
  const itemW = width
    ? (width - SEG_PAD * 2 - SEG_GAP * (LIGHT.length - 1)) / LIGHT.length
    : 0;
  const x = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (!itemW) return;
    const to = index * (itemW + SEG_GAP);
    // First layout: jump into place. After that: slide.
    x.value = placed.current
      ? withTiming(to, { duration: 260, easing: Easing.out(Easing.cubic) })
      : to;
    placed.current = true;
  }, [index, itemW]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      style={s.segment}
      accessibilityRole="radiogroup"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {itemW > 0 && (
        <Animated.View pointerEvents="none" style={[s.segThumb, { width: itemW }, thumb]}>
          <GlassSurface radius={R.pill} tint={D.track} style={{ flex: 1 }} />
        </Animated.View>
      )}
      {LIGHT.map((l) => {
        const on = l === value;
        return (
          <Pressable
            key={l}
            onPress={() => onChange(l)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={s.segItem}
          >
            <Text style={[s.segText, on && s.segTextOn]}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ZoneStep() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { data, setData } = useWizard();
  const existingZones = useZones();
  const isFirstZone = existingZones.length === 0;
  const [name, setName] = useState("");
  const [light, setLight] = useState<Light>("Bright"); // UI only, not saved

  const next = useCallback(() => {
    setData({ zoneName: name.trim(), userId });
    router.push("/setup/vessel");
  }, [name, userId]);

  // Saves just the zone (and its room sensor, if one was paired) and skips the plant steps.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const saveWithoutPlants = useCallback(async () => {
    const owner = userId ?? getCurrentUserId();
    if (!name.trim() || saving) return;
    if (!owner) {
      setError("No user id. Sign in again.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await createEmptyZone({ userId: owner, name, sensorId: data.zoneSensorId });
      router.replace("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [name, userId, saving, data.zoneSensorId]);

  const { top, bottom } = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const typing = keyboard > 0;

  // How much of this screen the keyboard actually covers. Android (adjustResize) shrinks
  // the window, so the screen's own height drops and nothing is covered; iOS overlays it.
  const [height, setHeight] = useState(0);
  const restHeight = useRef(0);
  if (!typing && height) restHeight.current = height;
  const covered = typing
    ? Math.max(0, keyboard - Math.max(0, restHeight.current - height))
    : 0;

  // Keep the focused field in view: scroll the banner away once the keyboard is up.
  const scroll = useRef<ScrollView>(null);
  const bodyY = useRef(0);
  const [typingName, setTypingName] = useState(false);
  useEffect(() => {
    if (typing && typingName)
      scroll.current?.scrollTo({ y: bodyY.current, animated: true });
  }, [typing, typingName]);

  return (
    <View style={s.screen} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: covered }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.hero}>
          <Image
            source={require("../../../assets/images/zone-sprouts.jpeg")}
            style={s.heroImg}
            resizeMode="cover"
            accessible
            accessibilityLabel="Seedlings sprouting from soil"
          />
          {/* Darkens the top for the logo, then fades into the exact page background. */}
          <LinearGradient
            colors={[`${D.bg}99`, `${D.bg}00`, `${D.bg}00`, `${D.bg}CC`, D.bg]}
            locations={[0, 0.28, 0.45, 0.8, 1]}
            style={s.heroImg}
          />
          <Image
            source={require("../../../assets/images/updated_floracle_logo.png")}
            style={s.mark}
          />
          <View style={[s.close, { top: top + 8 }]}>
            <CloseButton confirm={!!name.trim()} />
          </View>
          <View style={s.heroText}>
            <Text style={s.title} accessibilityRole="header">
              {isFirstZone ? "Create your first zone" : "Add a new zone"}
            </Text>
          </View>
        </View>

        <View style={s.body} onLayout={(e) => (bodyY.current = e.nativeEvent.layout.y)}>
          <Text style={s.subtitle}>
            {isFirstZone
              ? "Plants in the same zone share its light and air readings."
              : "Name the room or area where this plant will live."}
          </Text>

          <View style={{ gap: 12 }}>
            <SoftField
              label="Zone name"
              value={name}
              onChangeText={setName}
              placeholder="Living room"
              autoCapitalize="words"
              returnKeyType="done"
              onFocus={() => setTypingName(true)}
              onBlur={() => setTypingName(false)}
            />
            <View style={s.chips}>
              {SUGGESTIONS.map((x) => {
                const on = name === x;
                return (
                  <Pressable
                    key={x}
                    onPress={() => setName(x)}
                    accessibilityRole="button"
                    style={({ pressed }) => [s.chip, (pressed || on) && s.chipOn]}
                  >
                    <Text style={[s.chipText, on && { color: D.primary }]}>{x}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={s.label}>How much light does it get?</Text>
            <LightSegment value={light} onChange={setLight} />
          </View>

          {!findZone(name)?.sensorId && (
            <SensorPairRow kind="zone" sensorId={data.zoneSensorId} />
          )}

          {!!error && (
            <Text style={s.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          )}
          <Pressable
            onPress={saveWithoutPlants}
            disabled={!name.trim() || saving}
            accessibilityRole="button"
            style={[s.link, (!name.trim() || saving) && { opacity: 0.4 }]}
          >
            <Text style={s.linkText}>{saving ? "Saving..." : "Save zone without plants"}</Text>
          </Pressable>
        </View>

        {/* Footer: the last item in the scroll content, so it can never cover the form.
            The spacer pushes it to the bottom of the screen when the form is short,
            and keeps at least 24px between it and the last card when the form is long. */}
        <View style={s.spacer} />
        <WizardFooter
          index={0}
          label="Create zone"
          onPress={next}
          disabled={!name.trim()}
          bottomInset={bottom}
        />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  // Screen root. Solid page background, so the banner's gradient and the footer both end in the same colour.
  screen: { flex: 1, backgroundColor: D.bg },
  hero: { height: 280, justifyContent: "space-between" },
  heroImg: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  mark: { width: 72, height: 72, alignSelf: "center", marginTop: 44 },
  close: { position: "absolute", right: 14 },
  heroText: { paddingHorizontal: 24, paddingBottom: 8 },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink },
  body: { paddingHorizontal: 24, paddingTop: 16, gap: 24 },
  spacer: { flexGrow: 1, minHeight: 24 },
  subtitle: { fontFamily: F.r, fontSize: 17, lineHeight: 25, color: D.sub },
  label: { fontFamily: F.s, fontSize: 14, color: D.sub },
  error: { fontFamily: F.r, fontSize: 14, color: D.redText },
  link: { alignSelf: "center", minHeight: 44, justifyContent: "center" },
  linkText: { fontFamily: F.m, fontSize: 15, color: D.primary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 18, borderRadius: R.pill, backgroundColor: D.card, borderWidth: 2, borderColor: "transparent", justifyContent: "center" },
  chipOn: { backgroundColor: D.sageSoft, borderColor: D.primary },
  chipText: { fontFamily: F.m, fontSize: 15, color: D.ink },
  segment: { flexDirection: "row", gap: SEG_GAP, padding: SEG_PAD, backgroundColor: D.raised, borderRadius: R.pill },
  // Glass thumb: Liquid Glass on iOS 26, otherwise a faint tint, light edge and sheen (GlassSurface).
  segThumb: { position: "absolute", top: SEG_PAD, bottom: SEG_PAD, left: SEG_PAD },
  segItem: { flex: 1, minHeight: 46, borderRadius: R.pill, alignItems: "center", justifyContent: "center" },
  segText: { fontFamily: F.m, fontSize: 15, color: D.sub },
  segTextOn: { fontFamily: F.d, color: D.primary },
});
