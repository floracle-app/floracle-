// Sprout's intro: the pot sits on the bottom edge and Sprout sprouts out of it.
// The sprouting is a pre-rendered video (like the wallpaper), so it plays smoothly on any
// phone: sprout_grow.mp4 plays once, then sprout_idle.mp4 loops (its first frame is
// grow's last). Made by scripts/render_sprout.py from the layer PNGs.
// Once Sprout's eyes open, a speech bubble pops in, then "Let's get started" fades in.
// Tapping anywhere while it plays jumps to the finished state.
import { useEventListener } from "expo";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import {
  CANVAS_H,
  EYES_OPEN_FROM,
  POT_BOTTOM,
  ROOT_X,
  VIDEO_ASPECT,
  VIDEO_SPAN,
  VIDEO_X0,
} from "../../Components/sprout/sproutParams";
import { hasDoneOnboarding, markOnboardingDone } from "../../store/onboarding";

const GROW = require("../../../assets/sprout/sprout_grow.mp4");
const IDLE = require("../../../assets/sprout/sprout_idle.mp4");
const STILL = require("../../../assets/sprout/sprout_still.png"); // Reduce Motion

const BUBBLE_AT = EYES_OPEN_FROM * 1000; // ms after the video starts: as the eyes open
const CTA_AT = BUBBLE_AT + 700;

export default function SproutIntro() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  // The video spans the screen's full width; k = screen px per canvas px.
  const k = W / VIDEO_SPAN;
  const videoH = W / VIDEO_ASPECT;
  // The video runs a little past the pot; hang that part below the screen so the pot
  // sits right on the bottom edge.
  const below = (CANVAS_H - POT_BOTTOM) * k;

  const grow = useVideoPlayer(GROW, (p) => {
    p.muted = true;
    if (!reduceMotion) p.play();
  });
  const idle = useVideoPlayer(IDLE, (p) => {
    p.muted = true;
    p.loop = true;
  });

  const [growHidden, setGrowHidden] = useState(reduceMotion);
  const [ready, setReady] = useState(false); // the button can be tapped
  const started = useRef(false);
  const done = useRef(reduceMotion); // reached (or skipped to) the finished state
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const bubbleIn = useSharedValue(0);
  const ctaIn = useSharedValue(0);
  const showBubble = () => {
    bubbleIn.value = withSpring(1, { damping: 11, stiffness: 180 });
  };
  const showCta = () => {
    ctaIn.value = withTiming(1, { duration: 400 });
    setReady(true);
  };

  // Time the bubble from when the video actually starts, not from when the screen opens.
  useEventListener(grow, "playingChange", ({ isPlaying }) => {
    if (!isPlaying || started.current) return;
    started.current = true;
    timers.current = [
      setTimeout(showBubble, BUBBLE_AT),
      setTimeout(showCta, CTA_AT),
    ];
  });

  const toIdle = () => {
    done.current = true;
    idle.play();
  };
  useEventListener(grow, "playToEnd", toIdle);
  // Hide the grow video only once the loop is really playing, so there is never a gap.
  useEventListener(idle, "playingChange", ({ isPlaying }) => {
    if (isPlaying) setGrowHidden(true);
  });

  // Tap anywhere while it plays: jump to Sprout grown and idling, bubble and button shown.
  const finish = () => {
    if (done.current) return;
    timers.current.forEach(clearTimeout);
    grow.pause();
    toIdle();
    showBubble();
    showCta();
  };

  useEffect(() => {
    if (reduceMotion) {
      showBubble();
      showCta();
    }
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: Math.min(bubbleIn.value, 1),
    transform: [{ scale: 0.6 + 0.4 * bubbleIn.value }],
  }));
  const ctaStyle = useAnimatedStyle(() => ({
    opacity: ctaIn.value,
    transform: [{ translateY: (1 - ctaIn.value) * 12 }],
  }));

  // Shown once per account: if this account already finished or skipped it, go on.
  useEffect(() => {
    if (!userId) return; // "Preview Sprout (dev)"
    hasDoneOnboarding(userId).then((seen) => {
      if (seen) router.replace({ pathname: "/setup/zone", params: { userId } });
    });
  }, [userId]);

  // Pause the loop while the questions are on top; resume on coming back.
  // When this screen is replaced (Skip for now, or the account already did the quiz),
  // expo-video releases the player before this cleanup runs, and pausing a released
  // player throws. There's nothing left to pause then, so that error is ignored.
  useFocusEffect(
    useCallback(() => {
      if (done.current && !reduceMotion) idle.play();
      return () => {
        try {
          idle.pause();
        } catch {}
      };
    }, [idle, reduceMotion]),
  );

  const skipAll = async () => {
    await markOnboardingDone(userId);
    router.replace({ pathname: "/setup/zone", params: { userId } });
  };
  const start = () =>
    router.push({ pathname: "/onboarding/question", params: { userId } });

  // Point the bubble's tail at Sprout.
  const tailLeft = Math.min(
    Math.max((ROOT_X - VIDEO_X0) * k - 24 - 10, 24),
    W - 48 - 44,
  );

  return (
    <Pressable style={st.screen} onPress={finish} accessible={false}>
      <View style={[st.top, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={skipAll}
          hitSlop={12}
          accessibilityRole="button"
          style={st.skip}
        >
          <Text style={st.skipText}>Skip for now</Text>
        </Pressable>
      </View>

      <View style={st.talk}>
        <Animated.View
          style={[
            st.bubble,
            { transformOrigin: [tailLeft + 10, "100%", 0] },
            bubbleStyle,
          ]}
          accessibilityLiveRegion="polite"
        >
          <Text style={st.bubbleText}>
            Hi, I'm Sprout! I'll help you keep your plants happy.
          </Text>
          <View style={[st.tail, { left: tailLeft }]} />
        </Animated.View>

        <Animated.View
          style={[st.ctaWrap, ctaStyle]}
          pointerEvents={ready ? "auto" : "none"}
        >
          <Pressable
            onPress={start}
            accessibilityRole="button"
            accessibilityElementsHidden={!ready}
            style={({ pressed }) => [st.cta, pressed && { opacity: 0.85 }]}
          >
            <Text style={st.ctaText}>Let's get started</Text>
          </Pressable>
        </Animated.View>
      </View>

      <View style={{ height: videoH - below }} pointerEvents="none">
        <View style={[st.video, { height: videoH }]}>
          {reduceMotion ? (
            <Image
              source={STILL}
              style={StyleSheet.absoluteFill}
              contentFit="fill"
            />
          ) : (
            <>
              <VideoView
                player={idle}
                style={StyleSheet.absoluteFill}
                contentFit="fill"
                nativeControls={false}
                surfaceType="textureView"
              />
              <VideoView
                player={grow}
                style={[StyleSheet.absoluteFill, growHidden && st.hidden]}
                contentFit="fill"
                nativeControls={false}
                surfaceType="textureView"
              />
            </>
          )}
          {/* Blends the video's top edge into the page, so no seam can show. */}
          <LinearGradient colors={[D.bg, alpha(D.bg, 0)]} style={st.fade} />
        </View>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  top: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 20,
  },
  skip: { minHeight: 44, justifyContent: "center" },
  skipText: { fontFamily: F.s, fontSize: 15, color: D.sub },
  talk: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 24,
    paddingBottom: 4,
    gap: 20,
  },
  bubble: {
    backgroundColor: D.card,
    borderRadius: R.card,
    paddingHorizontal: 20,
    paddingVertical: 18,
    ...SHADOW,
  },
  bubbleText: { fontFamily: F.d, fontSize: 20, lineHeight: 27, color: D.ink },
  // A square turned 45°, half hidden under the bubble.
  tail: {
    position: "absolute",
    bottom: -9,
    width: 20,
    height: 20,
    backgroundColor: D.card,
    transform: [{ rotate: "45deg" }],
    borderRadius: 3,
  },
  ctaWrap: { alignSelf: "stretch" },
  cta: {
    height: 56,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },
  video: { position: "absolute", left: 0, right: 0, top: 0 },
  hidden: { opacity: 0 },
  fade: { position: "absolute", left: 0, right: 0, top: 0, height: 32 },
});
