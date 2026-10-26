import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ReactNode, useCallback, useEffect } from 'react';
import { AppState, AppStateStatus, Image, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { D } from './dashTheme';

const POSTER = require('../../assets/images/sketch-theme.jpg');
const VIDEO  = require('../../assets/videos/wallpaper_loop.mp4');

export default function VideoBackground({ children }: { children?: ReactNode }) {
  const reduceMotion = useReducedMotion();

  const player = useVideoPlayer(VIDEO, (p) => {
    p.loop  = true;
    p.muted = true;
    if (!reduceMotion) p.play();
  });

  // Play/pause when the screen gains or loses focus (tab switch, navigate away)
  useFocusEffect(
    useCallback(() => {
      if (!reduceMotion) player.play();
      return () => { try { player.pause(); } catch {} };
    }, [player, reduceMotion]),
  );

  // Play/pause when the app goes to the background (home button, task switcher)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      try {
        if (state === 'active') { if (!reduceMotion) player.play(); }
        else { player.pause(); }
      } catch {}
    });
    return () => sub.remove();
  }, [player, reduceMotion]);

  return (
    <View style={s.root}>
      {/* Still poster — shown instantly and used as fallback for Reduce Motion */}
      <Image
        source={POSTER}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />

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
      <View style={s.overlay} pointerEvents="none" />

      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: D.bg },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
});
