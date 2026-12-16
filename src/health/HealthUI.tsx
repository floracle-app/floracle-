// Pieces shared by the health screens. They copy the plant identification screens' look:
// the same buttons, cards, photo disc and Sprout placement.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import type { ReactNode } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, D, F, R, SHADOW } from "../Components/dashTheme";
import { SproutArt, type SproutPose } from "../Components/SproutArt";
import { SproutImage, type SproutPoseKey } from "../Components/sprout/SproutImage";
import { useZones } from "../store/garden";
import { entryLabel, type SensorLine } from "./healthResult";
import type { HealthEntry } from "./healthStore";
import { REMINDER_DAYS, type ReminderKind, useReminder } from "./healthReminders";

// Which Sprout shows on which health screen.
// TODO: there is no "sick" or "doctor" Sprout artwork yet; they borrow existing poses.
export const SPROUT_HEALTH_POSES = {
  home: "stand",
  camera: "camera",
  analyzing: "magnifier",
  notSure: "wonder",
  healthy: "cheer",
  sick: "wonder", // TODO: a sick Sprout
  doctor: "stand", // TODO: a doctor Sprout
} as const satisfies Record<string, SproutPose>;

export { SproutArt };

// The pot the route is about, found by its local id (like the plant screen).
export function useHealthVessel(id: string | undefined) {
  const zones = useZones();
  const zone = zones.find((z) => z.vessels.some((v) => v.id === id));
  const vessel = zone?.vessels.find((v) => v.id === id);
  return { zone, vessel, name: vessel?.nickname || vessel?.plantName || "your plant" };
}

// ── Layout ────────────────────────────────────────────────────────────────────

// A scrolling page on the app background with a round close or back button.
export function HealthPage({
  children,
  icon = "close",
  onClose = () => router.back(),
  footer,
  center = false,
}: {
  children: ReactNode;
  icon?: "close" | "chevron-back";
  onClose?: () => void;
  footer?: ReactNode;
  // Sits the button and the content together in the middle of the screen, with the same
  // space above and below, so the button moves with the content.
  center?: boolean;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const button = (
    <Pressable
      onPress={onClose}
      style={h.iconBtn}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={icon === "close" ? "Close" : "Back"}
    >
      <Ionicons name={icon} size={22} color={D.ink} />
    </Pressable>
  );
  // Equal padding top and bottom, clear of the status bar and the navigation bar.
  const even = Math.max(top, bottom) + 24;
  return (
    <View style={h.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          h.page,
          center
            ? { paddingTop: even, paddingBottom: even, justifyContent: "center" }
            : { paddingTop: top + 8, paddingBottom: bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {button}
        {children}
        {footer ? (
          <>
            <View style={{ flexGrow: 1, minHeight: 24 }} />
            {footer}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

// ── Buttons ───────────────────────────────────────────────────────────────────

export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        h.primaryBtn,
        disabled && { backgroundColor: D.line },
        pressed && !disabled && { opacity: 0.85 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={20} color={disabled ? D.faint : D.onPrimary} /> : null}
      <Text style={[h.primaryBtnText, disabled && { color: D.faint }]}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  style,
}: {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [h.secondaryBtn, pressed && { opacity: 0.85 }, style]}
    >
      <Text style={h.secondaryBtnText}>{label}</Text>
    </Pressable>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link" style={{ alignSelf: "center", paddingVertical: 4 }}>
      <Text style={h.link}>{label}</Text>
    </Pressable>
  );
}

// ── Cards ─────────────────────────────────────────────────────────────────────

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[h.card, style]}>{children}</View>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <Text style={h.cardTitle}>{children}</Text>;
}

// The user's photo as a round specimen disc in an amber ring, like the identify results.
export function PhotoDisc({
  uri,
  size = 168,
  badge,
}: {
  uri: string | null | undefined;
  size?: number;
  badge?: "check";
}) {
  return (
    <View style={[h.discRing, { width: size + 18, height: size + 18, borderRadius: (size + 18) / 2 }]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: D.card }} />
      ) : (
        <View style={[h.discEmpty, { width: size, height: size, borderRadius: size / 2 }]}>
          <Ionicons name="leaf-outline" size={size / 3} color={D.faint} />
        </View>
      )}
      {badge === "check" && (
        <View style={h.discBadge}>
          <Ionicons name="checkmark" size={20} color={D.onPrimary} />
        </View>
      )}
    </View>
  );
}

// A thin bar showing a share, in the accent colour.
export function Meter({ pct, style }: { pct: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[h.meter, style]}>
      <View style={[h.meterFill, { width: `${Math.max(2, Math.min(100, pct))}%` }]} />
    </View>
  );
}

const LINE_DOT: Record<SensorLine["status"], string> = { ok: D.green, low: D.orange, high: D.orange };

// Sensor readings compared with the plant's ideal range. Rows that can't be computed are
// never passed in.
export function SensorLines({ lines }: { lines: SensorLine[] }) {
  return (
    <View style={{ gap: 8 }}>
      {lines.map((l) => (
        <View key={l.key} style={h.sensorRow}>
          <View style={[h.dot, { backgroundColor: LINE_DOT[l.status] }]} />
          <Text style={h.sensorText}>{l.text}</Text>
        </View>
      ))}
    </View>
  );
}

// "Check again in N days" with a working reminder switch.
export function ReminderCard({
  vesselId,
  kind,
  plantName,
  switchLabel,
}: {
  vesselId: string | undefined;
  kind: ReminderKind;
  plantName: string;
  switchLabel?: string;
}) {
  const { on, busy, toggle } = useReminder(vesselId, kind, plantName);
  const days = REMINDER_DAYS[kind];
  const when = days % 7 === 0 ? `${days / 7} ${days === 7 ? "week" : "weeks"}` : `${days} days`;
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Ionicons name="alarm-outline" size={22} color={D.primary} />
      <View style={{ flex: 1 }}>
        <Text style={h.rowTitle}>Check again in {when}</Text>
        <Text style={h.rowSub}>{switchLabel ?? (on ? "We'll remind you" : "Get a reminder on this phone")}</Text>
      </View>
      <Switch
        value={on}
        onValueChange={toggle}
        disabled={busy || !vesselId}
        trackColor={{ false: D.track, true: D.primary }}
        thumbColor={D.ink}
        accessibilityLabel={`Remind me to check again in ${when}`}
      />
    </Card>
  );
}

// ── History timeline ──────────────────────────────────────────────────────────

const ENTRY_DOT: Record<HealthEntry["kind"], string> = {
  issue: D.orange,
  healthy: D.green,
  unsure: D.faint,
  no_plant: D.faint,
};

const shortDate = (at: number) =>
  new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function HistoryTimeline({
  entries,
  onOpen,
}: {
  entries: HealthEntry[];
  onOpen?: (e: HealthEntry) => void; // only issues with a plan can be opened
}) {
  if (!entries.length) return <Text style={h.rowSub}>No checks yet</Text>;
  return (
    <View>
      {entries.map((e, i) => {
        const openable = !!onOpen && e.kind === "issue" && !!e.plan;
        return (
          <Pressable
            key={e.id}
            onPress={openable ? () => onOpen!(e) : undefined}
            disabled={!openable}
            accessibilityRole={openable ? "button" : undefined}
            style={({ pressed }) => [h.tlRow, pressed && { opacity: 0.7 }]}
          >
            <View style={h.tlRail}>
              <View style={[h.tlDot, { backgroundColor: ENTRY_DOT[e.kind] }]} />
              {i < entries.length - 1 && <View style={h.tlLine} />}
            </View>
            <View style={{ flex: 1, paddingBottom: 16 }}>
              <Text style={h.tlDate}>{shortDate(e.at)}</Text>
              <Text style={h.rowTitle}>
                {entryLabel(e)}
                {e.kind === "issue" && e.confidence != null ? (
                  <Text style={h.rowSub}>  {e.confidence}%</Text>
                ) : null}
              </Text>
              {e.chips?.length ? <Text style={h.rowSub}>You noticed: {e.chips.join(", ")}</Text> : null}
            </View>
            {openable && <Ionicons name="chevron-forward" size={16} color={D.faint} style={{ marginTop: 10 }} />}
          </Pressable>
        );
      })}
    </View>
  );
}

// ── States: a plain card with Sprout and one button ───────────────────────────

// Pass `pose` for the painted Sprout used across Plant Clinic, or `sticker` for a sticker pose
// (only the daily-limit card uses one, drawn at 96 pt to stay sharp).
export function StateView({
  pose,
  sticker,
  title,
  body,
  button,
  onPress,
}: {
  pose?: SproutPose;
  sticker?: SproutPoseKey;
  title: string;
  body: string;
  button: string;
  onPress: () => void;
}) {
  return (
    <HealthPage footer={<PrimaryButton label={button} onPress={onPress} />}>
      <View style={h.stateCenter}>
        {sticker ? (
          <SproutImage pose={sticker} size={96} float />
        ) : pose ? (
          <SproutArt pose={pose} height={176} />
        ) : null}
        <Card style={{ alignSelf: "stretch", marginTop: 16, alignItems: "center" }}>
          <Text style={h.stateTitle}>{title}</Text>
          <Text style={h.stateBody}>{body}</Text>
        </Card>
      </View>
    </HealthPage>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

export const h = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  page: { flexGrow: 1, paddingHorizontal: 20 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },

  title: { fontFamily: F.x, fontSize: 30, lineHeight: 36, color: D.ink },
  sub: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, marginTop: 4 },
  section: { fontFamily: F.d, fontSize: 19, color: D.ink, marginTop: 28, marginBottom: 12 },
  body: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.ink },
  fine: { fontFamily: F.r, fontSize: 13, lineHeight: 18, color: D.sub },
  link: { fontFamily: F.s, fontSize: 15, color: D.primary },

  primaryBtn: {
    height: 52,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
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
  },
  secondaryBtnText: { fontFamily: F.s, fontSize: 15, color: D.ink },

  card: {
    padding: 16,
    borderRadius: R.tile,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  cardTitle: { fontFamily: F.d, fontSize: 17, color: D.ink, marginBottom: 12 },
  rowTitle: { fontFamily: F.s, fontSize: 16, color: D.ink },
  rowSub: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, marginTop: 2 },

  discRing: {
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: D.primary,
  },
  discEmpty: { backgroundColor: D.raised, alignItems: "center", justifyContent: "center" },
  discBadge: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: D.green,
    borderWidth: 3,
    borderColor: D.bg,
    alignItems: "center",
    justifyContent: "center",
  },

  meter: { height: 6, borderRadius: 3, backgroundColor: D.track, overflow: "hidden" },
  meterFill: { height: 6, borderRadius: 3, backgroundColor: D.primary },

  sensorRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  sensorText: { flex: 1, fontFamily: F.r, fontSize: 14, lineHeight: 21, color: D.ink },

  tlRow: { flexDirection: "row", gap: 12 },
  tlRail: { width: 12, alignItems: "center" },
  tlDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  tlLine: { flex: 1, width: 2, marginTop: 4, backgroundColor: D.line },
  tlDate: { fontFamily: F.m, fontSize: 13, color: D.sub },

  stateCenter: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 24 },
  stateTitle: { fontFamily: F.x, fontSize: 24, lineHeight: 30, color: D.ink, textAlign: "center" },
  stateBody: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, textAlign: "center", marginTop: 8 },

  shadow: { ...SHADOW },
});
