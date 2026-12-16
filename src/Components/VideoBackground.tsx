import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ReactNode, useCallback, useEffect, useRef } from 'react';
import { AppState, AppStateStatus, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { alpha, D } from "./dashTheme";
import { useTour } from "./tour/useTourTarget";

const VIDEO = require('../../assets/videos/wallpaper_loop.mp4');

// dim: how much of the graphite background sits over the video (0 to 1).
export default function VideoBackground({ children, dim = 0.45 }: { children?: ReactNode; dim?: number }) {
  const reduceMotion = useReducedMotion();

  // Paused while Sprout's walkthrough is open: the walkthrough dims the screen anyway, and
  // playing a full-screen video under its see-through layer made the tour stutter on Android.
  const { active: touring } = useTour();
  const touringRef = useRef(touring);
  touringRef.current = touring;
  const focused = useRef(false);
  const canPlay = () => !reduceMotion && !touringRef.current;

  const player = useVideoPlayer(VIDEO, (p) => {
    p.loop  = true;
    p.muted = true;
    if (canPlay()) p.play();
  });

  // Play/pause when the screen gains or loses focus (tab switch, navigate away)
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (canPlay()) player.play();
      return () => {
        focused.current = false;
        try { player.pause(); } catch {}
      };
    }, [player, reduceMotion]),
  );

  // Pause when the walkthrough opens; carry on when it closes (if this screen is showing).
  useEffect(() => {
    try {
      if (touring) player.pause();
      else if (focused.current && canPlay()) player.play();
    } catch {}
  }, [touring, player]);

  // Play/pause when the app goes to the background (home button, task switcher)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      try {
        if (state === 'active') { if (focused.current && canPlay()) player.play(); }
        else { player.pause(); }
      } catch {}
    });
    return () => sub.remove();
  }, [player, reduceMotion]);

  return (
    <View style={s.root}>
      {/* Looping video — skipped entirely when Reduce Motion is enabled */}
      {!reduceMotion && (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          nativeControls={false}
          contentFit="cover"
          allowsPictureInPicture={false}
        />
      )}

      {/* Dark overlay — keeps text readable regardless of video content */}
      <View style={[s.overlay, dim !== 0.45 && { backgroundColor: alpha(D.bg, dim) }]} pointerEvents="none" />

      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: D.bg },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: alpha(D.shadow, 0.45) },
});
