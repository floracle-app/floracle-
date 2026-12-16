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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GlassSegment from "../../Components/GlassSegment";
import SensorPairRow from "../../Components/SensorPairRow";
import SoftField from "../../Components/SoftField";
import WizardFooter from "../../Components/WizardFooter";
import { D, F, R } from "../../Components/dashTheme";
import { useKeyboardHeight } from "../../Components/useKeyboardHeight";
import { useWizard } from "../../Components/WizardContext";
import { CloseButton } from "../../Components/StepTop";
import { getCurrentUserId } from "../../auth";
import { createEmptyZone, findZone, useZones } from "../../store/garden";

// Preset zone names, shown as chips under the name field. Just names: the light choice
// below is not saved, so presets carry no per-room settings.
const SUGGESTIONS = ["Living room", "Kitchen", "Bedroom", "Office"];
const LIGHT = ["Low", "Medium", "Bright"] as const;
type Light = (typeof LIGHT)[number];

const LIGHT_OPTIONS = LIGHT.map((l) => ({ key: l, label: l }));

export default function ZoneStep() {
  // intent "zone" = opened from Home's + button: saving the zone is the main action and
  // adding a plant is the optional extra. Otherwise (onboarding, "Add a plant") it's the reverse.
  const { userId, intent } = useLocalSearchParams<{ userId?: string; intent?: string }>();
  const zoneOnly = intent === "zone";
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
      if (zoneOnly && router.canGoBack()) router.back();
      else router.replace("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [name, userId, saving, data.zoneSensorId, zoneOnly]);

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
              : zoneOnly
                ? "Name the room or area. You can add plants to it any time."
                : "Name the room or area where this plant will live."}
          </Text>

          <View style={{ gap: 12 }}>
            <SoftField
              label="Zone name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Balcony"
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
            <GlassSegment
              id="lightDrop"
              options={LIGHT_OPTIONS}
              value={light}
              onChange={setLight}
            />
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
            onPress={zoneOnly ? next : saveWithoutPlants}
            disabled={!name.trim() || saving}
            accessibilityRole="button"
            style={[s.link, (!name.trim() || saving) && { opacity: 0.4 }]}
          >
            <Text style={s.linkText}>
              {zoneOnly ? "Add a plant to it now" : saving ? "Saving..." : "Save zone without plants"}
            </Text>
          </Pressable>
        </View>

        {/* Footer: the last item in the scroll content, so it can never cover the form.
            The spacer pushes it to the bottom of the screen when the form is short,
            and keeps at least 24px between it and the last card when the form is long. */}
        <View style={s.spacer} />
        <WizardFooter
          index={0}
          label={zoneOnly ? "Save zone" : "Create zone"}
          onPress={zoneOnly ? saveWithoutPlants : next}
          disabled={!name.trim()}
          loading={zoneOnly && saving}
          dots={!zoneOnly}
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
});
