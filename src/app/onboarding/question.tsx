// Sprout's four onboarding questions on a single screen, so Sprout stays put and just
// hops for each new question. Its speech bubble asks the question; the answers are
// single-select cards with an illustration. Answers are saved on this phone only.
//
// Smoothness: all four answer pages are built once and sit side by side; Continue and
// Back just slide the row (on the UI thread). Nothing is rebuilt mid-transition, and
// each illustration's SVG is parsed once and reused.
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useState } from "react";
import {
  BackHandler,
  InteractionManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type JsxAST, parse, SvgAst } from "react-native-svg";
import { D, F, R } from "../../Components/dashTheme";
import { OPTION_ART } from "../../Components/onboarding/optionArt";
import SproutSays, {
  type SproutFace,
} from "../../Components/sprout/SproutSays";
import {
  type OnboardingAnswers,
  saveOnboardingAnswers,
} from "../../store/onboarding";

type Question = {
  key: keyof OnboardingAnswers;
  face: SproutFace;
  text: string;
  // label: the answer (title line); hint: what it means (description line)
  options: { key: string; label: string; hint: string }[];
};

const QUESTIONS: Question[] = [
  {
    key: "experience",
    face: "curious",
    text: "How's your plant experience so far?",
    options: [
      {
        key: "just_starting",
        label: "Just getting started",
        hint: "New to plants and happy to be guided",
      },
      {
        key: "killed_a_few",
        label: "I've killed a few",
        hint: "Some didn't make it, and I want to do better",
      },
      {
        key: "get_by",
        label: "I get by",
        hint: "Most of my plants do fine, I want to level up",
      },
      {
        key: "give_advice",
        label: "Friends ask me for advice",
        hint: "I know my way around a pot, show me the details",
      },
    ],
  },
  {
    key: "goal",
    face: "wondering",
    text: "What do you want from Floracle?",
    options: [
      {
        key: "keep_alive",
        label: "Just keep my plants alive",
        hint: "Tell me only when something needs me",
      },
      {
        key: "understand_needs",
        label: "Help me understand what each plant needs",
        hint: "Explain the why: light, water and soil",
      },
      {
        key: "show_data",
        label: "I'm a plant nerd, show me the data",
        hint: "Give me readings, charts and trends",
      },
    ],
  },
  {
    key: "plantAmbition",
    face: "dreamy",
    text: "How do you want your plants to do?",
    options: [
      {
        key: "surviving",
        label: "Barely surviving is fine",
        hint: "Alive is a win, warn me only when it's in danger",
      },
      {
        key: "steady",
        label: "Healthy and steady",
        hint: "Happy and green, no drama",
      },
      {
        key: "thriving",
        label: "Thriving, with new growth",
        hint: "New leaves and strong roots, warn me early",
      },
      {
        key: "show_off",
        label: "Show-off level",
        hint: "The best-looking plant on the block, warn me at the first sign",
      },
    ],
  },
  {
    key: "nudgeTime",
    face: "happy",
    text: "When should I nudge you?",
    options: [
      {
        key: "morning",
        label: "Morning",
        hint: "A gentle check-in to start the day",
      },
      {
        key: "evening",
        label: "Evening",
        hint: "A reminder once the day winds down",
      },
      {
        key: "only_problems",
        label: "Only when something's wrong",
        hint: "Stay quiet unless a plant needs me",
      },
      {
        key: "never",
        label: "Don't send reminders",
        hint: "I'll check the app myself",
      },
    ],
  },
];

const EMPTY: OnboardingAnswers = {
  experience: null,
  goal: null,
  plantAmbition: null,
  nudgeTime: null,
};

// Parsed SVGs, kept for the life of the app: each file is parsed the first time it's shown.
const parsed = new Map<string, JsxAST | null>();
function artFor(key: string) {
  if (!parsed.has(key))
    parsed.set(key, OPTION_ART[key] ? parse(OPTION_ART[key]) : null);
  return parsed.get(key) ?? null;
}

type CardProps = {
  qKey: keyof OnboardingAnswers;
  oKey: string;
  label: string;
  hint: string;
  art: string; // key into OPTION_ART, "q{question}_{option}"
  on: boolean;
  onPick: (q: keyof OnboardingAnswers, o: string) => void;
};

// Memoised: picking an answer redraws only the two cards whose selection changed.
const OptionCard = memo(function OptionCard({
  qKey,
  oKey,
  label,
  hint,
  art,
  on,
  onPick,
}: CardProps) {
  const ast = artFor(art);
  return (
    <Pressable
      onPress={() => onPick(qKey, oKey)}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      // Both lines read out together, e.g. "I get by. Most of my plants do fine…"
      accessibilityLabel={`${label}. ${hint}`}
      style={({ pressed }) => [
        st.option,
        on && st.optionOn,
        pressed && !on && { backgroundColor: D.raised },
      ]}
    >
      {/* Decorative: the label already says what the option is. */}
      <View
        style={st.art}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {ast && (
          <SvgAst ast={ast} override={{ width: "100%", height: "100%" }} />
        )}
      </View>
      <View style={st.optionText}>
        <Text style={st.optionTitle}>{label}</Text>
        <Text style={st.optionHint} numberOfLines={2}>
          {hint}
        </Text>
      </View>
      {on && (
        <View style={st.check}>
          <Ionicons name="checkmark" size={13} color={D.onPrimary} />
        </View>
      )}
    </Pressable>
  );
});

export default function OnboardingQuestion() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>(EMPTY);
  const [saving, setSaving] = useState(false);

  const q = QUESTIONS[index];
  const picked = answers[q.key];

  const pick = useCallback((qKey: keyof OnboardingAnswers, oKey: string) => {
    setAnswers((a) => ({ ...a, [qKey]: oKey }));
  }, []);

  // Page 1 is built straight away; pages 2–4 right after the screen has opened, so
  // opening it stays quick and they are ready long before Continue is pressed.
  const [built, setBuilt] = useState(1);
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() =>
      setBuilt(QUESTIONS.length),
    );
    return () => task.cancel();
  }, []);

  // Slide the row of pages to the current question.
  const { width: W } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    const to = -index * W;
    x.value = reduceMotion
      ? to
      : withTiming(to, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [index, W, reduceMotion]);
  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  const back = () => {
    if (index > 0) setIndex(index - 1);
    else router.back(); // to Sprout's intro
  };

  // Android's back button steps back through the questions too.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [index]);

  // Continue (with an answer) and Skip (this question, saved as null) both move on.
  const next = async (value: string | null) => {
    const all = { ...answers, [q.key]: value };
    setAnswers(all);
    if (index < QUESTIONS.length - 1) {
      setIndex(index + 1);
      return;
    }
    setSaving(true);
    await saveOnboardingAnswers(userId, all);
    router.replace({ pathname: "/onboarding/done", params: { userId } });
  };

  return (
    <View style={[st.screen, { paddingTop: top + 4 }]}>
      <View style={st.header}>
        <Pressable
          onPress={back}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={st.headerBtn}
        >
          <Ionicons name="chevron-back" size={24} color={D.ink} />
        </Pressable>
        <Text
          style={st.count}
          accessibilityLabel={`Question ${index + 1} of ${QUESTIONS.length}`}
        >
          {index + 1} of {QUESTIONS.length}
        </Text>
        <Pressable
          onPress={() => next(null)}
          disabled={saving}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Skip this question"
          style={[st.headerBtn, { alignItems: "flex-end" }]}
        >
          <Text style={st.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={st.progress}>
        {QUESTIONS.map((_, i) => (
          <View key={i} style={[st.segment, i <= index && st.segmentOn]} />
        ))}
      </View>

      {/* Sprout, the answers and Continue form one group, centred in the space under
          the progress bar. The row of pages is as tall as its tallest page (rows
          stretch their children), so nothing jumps between 3- and 4-answer
          questions. On a short screen the whole group scrolls. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          st.group,
          { paddingBottom: Math.max(bottom, 16) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={st.sprout}>
          <SproutSays face={q.face} text={q.text} cue={index} />
        </View>

        <View style={st.pager}>
          <Animated.View
            style={[st.row, { width: W * QUESTIONS.length }, rowStyle]}
          >
            {QUESTIONS.map((pq, qi) => {
              const current = qi === index;
              return (
                <View
                  key={pq.key}
                  style={[st.page, { width: W }]}
                  // Only the page on screen is read out by screen readers.
                  accessibilityElementsHidden={!current}
                  importantForAccessibility={
                    current ? "auto" : "no-hide-descendants"
                  }
                >
                  {qi < built && (
                    <View style={st.options} accessibilityRole="radiogroup">
                      {pq.options.map((o, i) => (
                        <OptionCard
                          key={o.key}
                          qKey={pq.key}
                          oKey={o.key}
                          label={o.label}
                          hint={o.hint}
                          art={`q${qi + 1}_${i + 1}`}
                          on={answers[pq.key] === o.key}
                          onPick={pick}
                        />
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </Animated.View>
        </View>

        <View style={st.footer}>
          <Pressable
            onPress={() => next(picked)}
            disabled={!picked || saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: !picked || saving }}
            style={({ pressed }) => [
              st.cta,
              (!picked || saving) && st.ctaOff,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={[st.ctaText, (!picked || saving) && st.ctaTextOff]}>
              Continue
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  headerBtn: {
    minWidth: 56,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  count: { fontFamily: F.s, fontSize: 15, color: D.sub },
  skip: { fontFamily: F.s, fontSize: 15, color: D.sub },
  progress: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 20,
    marginTop: 4,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: R.pill,
    backgroundColor: D.track,
  },
  segmentOn: { backgroundColor: D.primary },
  // Centres the group vertically; the extra bottom padding (set inline, above the
  // system bar) lifts Continue well clear of the screen's bottom edge.
  group: { flexGrow: 1, justifyContent: "center", paddingTop: 16 },
  sprout: { paddingHorizontal: 20, paddingBottom: 20 },
  pager: { overflow: "hidden" },
  row: { flexDirection: "row" },
  page: { paddingHorizontal: 20 },
  options: { gap: 10 },
  // Compact card: 60 px illustration + text. 80 px tall at least, so the whole card is
  // an easy touch target.
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    paddingRight: 14,
    borderRadius: R.tile,
    backgroundColor: D.card,
    borderWidth: 1.5,
    borderColor: D.hair,
  },
  optionOn: { borderColor: D.primary, backgroundColor: D.mustardSoft },
  art: { width: 60, height: 60 },
  // Right padding keeps the text clear of the check mark.
  optionText: { flex: 1, gap: 2, paddingRight: 12 },
  optionTitle: { fontFamily: F.d, fontSize: 16, lineHeight: 20, color: D.ink },
  // TODO(step 3): Fredoka 400 once it is loaded; Nunito (F.r) until then.
  optionHint: { fontFamily: F.r, fontSize: 12.5, lineHeight: 17, color: D.sub },
  check: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  footer: { paddingHorizontal: 20, paddingTop: 28 },
  cta: {
    height: 56,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaOff: { backgroundColor: D.raised },
  ctaText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },
  ctaTextOff: { color: D.faint },
});
