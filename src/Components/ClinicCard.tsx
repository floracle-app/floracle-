// Plant Clinic card: reusable entry point into Kindwise photo health checks and diagnostic history.
import { Ionicons } from "@expo/vector-icons";
import { type Href, router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { daysAgo, homeStatus } from "../health/healthResult";
import { useHealthHistory } from "../health/healthStore";
import { alpha, D, F, R, SHADOW } from "./dashTheme";
import { ART, RATIO } from "./plantPageArt";

export default function ClinicCard({
  localId,
  serverId,
}: {
  localId: string;
  serverId?: string;
}) {
  const { entries } = useHealthHistory(serverId);
  const last = homeStatus(entries);
  const canCheck = !!serverId;
  return (
    <View style={s.clinicWrap}>
      <View style={s.clinic}>
        <Text style={s.clinicTitle}>Plant Clinic</Text>
        <Text style={s.clinicKicker}>AI check-up</Text>
        <Pressable
          onPress={() => router.push(`/health/${localId}/check` as Href)}
          disabled={!canCheck}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canCheck }}
          style={({ pressed }) => [
            s.clinicBtn,
            !canCheck && { opacity: 0.45 },
            pressed && { backgroundColor: alpha(D.primary, 0.24) },
          ]}
        >
          <Ionicons name="camera" size={18} color={D.primary} />
          <Text style={s.clinicBtnText}>Start a new diagnosis</Text>
        </Pressable>
        <Text style={s.clinicSub}>
          {!canCheck
            ? "Available once this plant is saved to the server."
            : last.status === "attention" && last.issue && last.lastAt != null
              ? `Last check found ${last.issue.toLowerCase()}, ${daysAgo(last.lastAt)}.`
              : last.status === "good" && last.lastAt != null
                ? `Looked healthy ${daysAgo(last.lastAt)}.`
                : "Suspect an issue? Take a photo and we'll check it."}
        </Text>
        <Pressable
          onPress={() => router.push(`/health/${localId}/history` as Href)}
          hitSlop={8}
          accessibilityRole="link"
          style={{ alignSelf: "flex-start", marginTop: 10 }}
        >
          <Text style={s.clinicLink}>Diagnostic history</Text>
        </Pressable>
      </View>
      {/* Doctor Sprout stands on the card's right edge. Above it on Android, where the card's
          elevation would otherwise draw over it. */}
      <View style={s.clinicSprout} pointerEvents="none">
        <Image
          source={ART.sproutDoctor}
          style={{ width: 150 * RATIO.sproutDoctor, height: 150 }}
          accessible={false}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  clinicWrap: { marginHorizontal: 16, marginTop: 20 },
  clinic: {
    padding: 20,
    paddingRight: 116,
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  clinicTitle: { fontFamily: F.x, fontSize: 24, lineHeight: 28, color: D.ink },
  clinicKicker: { fontFamily: F.s, fontSize: 13, color: D.primary, marginTop: 2 },
  clinicBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 16,
    height: 44,
    borderRadius: R.pill,
    backgroundColor: D.mustardSoft,
    borderWidth: 1,
    borderColor: alpha(D.primary, 0.4),
  },
  clinicBtnText: { fontFamily: F.d, fontSize: 16, color: D.primary },
  clinicSub: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, marginTop: 12 },
  clinicLink: { fontFamily: F.s, fontSize: 14, color: D.sub, textDecorationLine: "underline" },
  clinicSprout: { position: "absolute", right: -6, bottom: -4, zIndex: 1, elevation: 6 },
});
