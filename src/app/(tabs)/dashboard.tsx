import { Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { ReactNode, useState } from "react";
import { useAlerts } from "../../Components/useAlerts";
import {
  Image,
  Modal,
  Pressable,
    RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { D, F, R, SHADOW, STATUS } from "../../Components/dashTheme";
import { GardenZone, setPendingZone, useZones } from "../../store/garden";

const today = new Date().toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const hour = new Date().getHours();
const greeting =
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

// ---- Building blocks ----
function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: string;
  children: ReactNode;
}) {
  return (
    <View style={{ marginTop: 36 }}>
      <View style={s.secHead}>
        <Text style={s.secTitle} accessibilityRole="header">
          {title}
        </Text>
        {action ? <Text style={s.secAction}>{action}</Text> : null}
      </View>
      {children}
    </View>
  );
}
const Card = ({ children, style }: { children: ReactNode; style?: object }) => (
  <View style={[s.card, style]}>{children}</View>
);

function IconBtn({
  name,
  color,
  label,
  onPress,
}: {
  name: any;
  color: string;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.iconBtn,
        pressed && { backgroundColor: "rgba(255,255,255,0.12)" },
      ]}
    >
      <Ionicons name={name} size={22} color={color} />
    </Pressable>
  );
}

// Circles: only the pots the user created, then a "+" circle at the end.
function PlantStrip({
  zones,
  onAdd,
}: {
  zones: GardenZone[];
  onAdd: () => void;
}) {
  const vessels = zones.flatMap((z) => z.vessels);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.stripContent}
      style={{ marginTop: 22 }}
    >
      {vessels.map((v) => (
        <Pressable
          key={v.id}
          onPress={() =>
            router.push({ pathname: "/vessel/[id]", params: { id: v.id } } as Href)
          }
          style={s.stripItem}
          accessibilityRole="button"
          accessibilityLabel={`${v.nickname}, open details`}
        >
          <View style={[s.ring, { borderColor: STATUS.none.dot }]}>
            {v.photoUrl ? (
              <Image
                source={{ uri: v.photoUrl }}
                style={s.ringImg}
                resizeMode="cover"
              />
            ) : (
              <View style={[s.ringImg, s.initial]}>
                <Text style={{ fontFamily: F.m, fontSize: 20, color: D.sub }}>
                  {v.nickname[0]?.toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          <Text style={s.stripName} numberOfLines={1}>
            {v.nickname}
          </Text>
        </Pressable>
      ))}
      <Pressable
        onPress={onAdd}
        style={s.stripItem}
        accessibilityRole="button"
        accessibilityLabel="Add a plant"
      >
        <View style={[s.ring, s.ringAdd]}>
          <Ionicons name="add" size={26} color={D.gold} />
        </View>
        <Text style={s.stripName}>Add</Text>
      </Pressable>
    </ScrollView>
  );
}

// Table of the user's zones.
function ZonesTable({ zones }: { zones: GardenZone[] }) {
  return (
    <Card style={{ paddingVertical: 4 }}>
      <View style={[s.tRow, s.tHead, s.divider]}>
        <Text style={[s.tHeadText, { flex: 1 }]}>ZONE</Text>
        <Text style={s.tHeadText}>PLANTS</Text>
      </View>
      {zones.length === 0 ? (
        <View style={s.tRow}>
          <Text style={[s.body, { flex: 1 }]}>
            No zones yet. Tap + to add your first plant.
          </Text>
        </View>
      ) : (
        zones.map((z, i) => (
          <View
            key={z.id}
            style={[s.tRow, i < zones.length - 1 && s.divider]}
            accessibilityLabel={`${z.name}, ${z.vessels.length} plants`}
          >
            <View style={s.zoneIcon}>
              <Ionicons name="location-outline" size={20} color={D.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.itemTitle} numberOfLines={1}>
                {z.name}
              </Text>
              <Text style={[s.meta, { marginTop: 2 }]} numberOfLines={1}>
                {z.vessels.map((v) => v.plantName).join(", ")}
              </Text>
            </View>
            <Text style={s.count}>{z.vessels.length}</Text>
          </View>
        ))
      )}
    </Card>
  );
}

// Bottom sheet: pick an existing zone or a new one, with directions for each.
function AddSheet({
  visible,
  zones,
  onClose,
}: {
  visible: boolean;
  zones: GardenZone[];
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [picked, setPicked] = useState<string | null>(null); // zone id or "new"
  const sel = picked ?? (zones.length === 0 ? "new" : null);
  const zone = zones.find((z) => z.id === sel);

  const close = () => {
    setPicked(null);
    onClose();
  };
  const go = () => {
    if (!sel) return;
    if (zone) {
      setPendingZone(zone.name);
      close();
      router.push("/setup/vessel"); // zone already known: skip naming it
    } else {
      setPendingZone(null);
      close();
      router.push("/setup/zone"); // new zone: start at the beginning
    }
  };

  const options = [
    ...zones.map((z) => ({
      id: z.id,
      title: z.name,
      sub: `${z.vessels.length} ${z.vessels.length === 1 ? "plant" : "plants"}`,
      icon: "location-outline" as const,
    })),
    {
      id: "new",
      title: "New zone",
      sub: "A different room or area",
      icon: "add-circle-outline" as const,
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.backdrop} onPress={close} accessibilityLabel="Close" />
      <View style={[s.sheet, { paddingBottom: bottom + 20 }]}>
        <View style={s.grab} />
        <Text style={s.sheetTitle} accessibilityRole="header">
          Add a plant
        </Text>
        <Text style={[s.body, { marginTop: 4 }]}>
          Where is it going to live?
        </Text>

        <View style={{ marginTop: 16 }}>
          {options.map((o, i) => {
            const on = sel === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => setPicked(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[s.opt, on && s.optOn, i > 0 && { marginTop: 8 }]}
              >
                <Ionicons name={o.icon} size={22} color={on ? D.gold : D.sub} />
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle}>{o.title}</Text>
                  <Text style={[s.meta, { marginTop: 1 }]}>{o.sub}</Text>
                </View>
                {on ? (
                  <Ionicons name="checkmark" size={20} color={D.gold} />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {sel ? (
          <Text style={[s.body, { marginTop: 14, lineHeight: 20 }]}>
            {zone
              ? `It will go in ${zone.name}. Next you'll name your pot, pick the plant, then confirm.`
              : "A zone is a room or area, like Kitchen or Balcony. Next you'll name the new zone, name your pot, pick the plant, then confirm."}
          </Text>
        ) : null}

        <Pressable
          onPress={go}
          disabled={!sel}
          accessibilityRole="button"
          style={({ pressed }) => [
            s.cta,
            !sel && { opacity: 0.4 },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={{ fontFamily: F.d, fontSize: 17, color: D.onPrimary }}>
            Continue
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

// ---- Screen ----
export default function Dashboard() {
  const { top } = useSafeAreaInsets();
  const zones = useZones();
  const { alerts, reload } = useAlerts({ resolved: false });
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const [adding, setAdding] = useState(false);

  return (
    <AnimatedWallpaper>

<ScrollView
  contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 120 }}
  showsVerticalScrollIndicator={false}
  refreshControl={
  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.sub} />
}
  >
        <View style={s.topBar}>
          <Text style={s.meta}>{today}</Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <IconBtn
                name="refresh-outline"
                color={D.ink}
                label="Refresh alerts"
                onPress={onRefresh}
            />
            <IconBtn
                name="notifications-outline"
                color={alerts.length ? D.gold : D.ink}
                label={`Alerts, ${alerts.length} open`}
                onPress={() => router.push("/alerts" as Href)}
            />
            <IconBtn
              name="add"
              color={D.gold}
              label="Add a plant"
              onPress={() => setAdding(true)}
            />
            <Pressable style={s.avatar} accessibilityLabel="Account">
              <Ionicons name="person-outline" size={18} color={D.ink} />
            </Pressable>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
          <Text style={s.hello} accessibilityRole="header">
            {greeting}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
            <Ionicons name="location-outline" size={14} color={D.sub} />
            <Text style={s.meta}>Brooklyn · 57°F, cloudy · 62% humidity</Text>
          </View>
        </View>

        <PlantStrip zones={zones} onAdd={() => setAdding(true)} />

  <Section
      title="Needs attention"
      action={alerts.length ? String(alerts.length) : undefined}
  >
    {alerts.length === 0 ? (
        <Card style={s.empty}>
          <View style={s.emptyIcon}>
            <Ionicons name="checkmark" size={20} color={D.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>All set</Text>
            <Text style={[s.body, { marginTop: 2 }]}>
              Nothing to show yet. We'll flag anything that needs you here.
            </Text>
          </View>
        </Card>
    ) : (
        <Pressable
            onPress={() => router.push("/alerts" as Href)}
            accessibilityRole="button"
            accessibilityLabel="See all alerts"
        >
          <Card style={{ paddingVertical: 4 }}>
            {alerts.slice(0, 3).map((a, i) => (
                <View
                    key={a.id}
                    style={[s.tRow, i < Math.min(alerts.length, 3) - 1 && s.divider]}
                >
                  <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor:
                            a.severity === "HIGH"
                                ? D.red
                                : a.severity === "MEDIUM"
                                    ? D.orange
                                    : D.blue,
                      }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.itemTitle} numberOfLines={1}>
                      {a.vesselLabel ? `${a.vesselLabel}: ${a.message}` : a.message}
                    </Text>
                    {a.suggestionTitle ? (
                        <Text style={s.body} numberOfLines={1}>
                          {a.suggestionTitle}
                        </Text>
                    ) : null}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={D.faint} />
                </View>
            ))}
          </Card>
        </Pressable>
    )}
  </Section>

        <Section title="Your zones" action={zones.length ? String(zones.length) : undefined}>
          <ZonesTable zones={zones} />
        </Section>
      </ScrollView>

      <AddSheet visible={adding} zones={zones} onClose={() => setAdding(false)} />
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 20, paddingRight: 12 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: D.raised, alignItems: "center", justifyContent: "center", marginLeft: 4 },
  hello: { fontFamily: F.x, fontSize: 30, lineHeight: 35, letterSpacing: -0.4, color: D.ink },
  meta: { fontFamily: F.r, fontSize: 13, color: D.sub },
  secHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 20 },
  secTitle: { fontFamily: F.d, fontSize: 19, color: D.ink },
  secAction: { fontFamily: F.s, fontSize: 13, color: D.primary, backgroundColor: D.mustardSoft, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 2, overflow: "hidden" },
  card: { marginHorizontal: 16, marginTop: 12, backgroundColor: D.card, borderRadius: R.card, paddingHorizontal: 18, ...SHADOW },
  divider: { borderBottomWidth: 1, borderBottomColor: D.line },
  itemTitle: { fontFamily: F.s, fontSize: 15, color: D.ink },
  body: { fontFamily: F.r, fontSize: 13.5, lineHeight: 19, color: D.sub },
  empty: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  emptyIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: D.sageSoft, alignItems: "center", justifyContent: "center" },
  initial: { backgroundColor: D.raised, alignItems: "center", justifyContent: "center" },
  stripContent: { paddingHorizontal: 20, gap: 14 },
  stripItem: { width: 72, alignItems: "center", gap: 8 },
  ring: { width: 70, height: 70, borderRadius: 35, borderWidth: 2.5, padding: 3 },
  ringImg: { width: 58, height: 58, borderRadius: 29 },
  ringAdd: { borderStyle: "dashed", borderColor: "rgba(245,166,35,0.55)", backgroundColor: D.mustardSoft, alignItems: "center", justifyContent: "center" },
  stripName: { fontFamily: F.s, fontSize: 13, color: D.ink, maxWidth: 72 },
  tRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  tHead: { paddingVertical: 10 },
  tHeadText: { fontFamily: F.s, fontSize: 11, letterSpacing: 0.8, color: D.faint },
  zoneIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: D.raised, alignItems: "center", justifyContent: "center" },
  count: { fontFamily: F.d, fontSize: 16, color: D.ink, minWidth: 40, textAlign: "right", fontVariant: ["tabular-nums"] },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { backgroundColor: D.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 10 },
  grab: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: D.faint, marginBottom: 14 },
  sheetTitle: { fontFamily: F.x, fontSize: 24, color: D.ink },
  opt: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, borderWidth: 2, borderColor: "transparent", backgroundColor: D.raised },
  optOn: { borderColor: D.primary, backgroundColor: D.mustardSoft },
  cta: { marginTop: 20, minHeight: 56, borderRadius: R.pill, backgroundColor: D.primary, alignItems: "center", justifyContent: "center" },
});
