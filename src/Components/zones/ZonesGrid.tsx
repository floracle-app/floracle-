// Home's Zones section: a header row, then the user's zones as cards, two per row.
// Each card is filled edge to edge with a room photo from assets/zones/.
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { GardenZone } from "../../store/garden";
import { D, F, R, SIZE, alpha } from "../dashTheme";
import { PressScale } from "../motion";

const GAP = 12;

// Room photos (4:3, already dark at the bottom). Static requires: Metro bundles these.
const ZONE_PHOTO = {
  living: require("../../../assets/zones/zone_living.jpg"),
  kitchen: require("../../../assets/zones/zone_kitchen.jpg"),
  bedroom: require("../../../assets/zones/zone_bedroom.jpg"),
  office: require("../../../assets/zones/zone_office.jpg"),
} as const;

const ROOMS = [ZONE_PHOTO.living, ZONE_PHOTO.office, ZONE_PHOTO.bedroom, ZONE_PHOTO.kitchen];

// "Living room", "kitchen 2", "Master Bedroom" → the matching room photo. Any other name
// (Balcony, Hallway...) still gets one of the room photos, always the same one for that name.
function photoFor(name: string): number {
  const n = name.toLowerCase();
  if (n.includes("living")) return ZONE_PHOTO.living;
  if (n.includes("kitchen")) return ZONE_PHOTO.kitchen;
  if (n.includes("bedroom")) return ZONE_PHOTO.bedroom;
  if (n.includes("office")) return ZONE_PHOTO.office;
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ROOMS[h % ROOMS.length];
}

// "2 plants · Room sensor" / "1 plant · No sensor"
function zoneLine(z: GardenZone) {
  const n = z.vessels.length;
  const plants = n === 0 ? "No plants yet" : `${n} ${n === 1 ? "plant" : "plants"}`;
  return `${plants} · ${z.sensorId ? "Room sensor" : "No sensor"}`;
}

function ZoneCard({ zone, width }: { zone: GardenZone; width: number }) {
  // Zones have no photo of their own yet (GardenZone has no photo field), so a room photo.
  const photo = photoFor(zone.name);
  const count = zone.vessels.length;
  return (
    // Opens the zone's own page (src/app/zone/[id].tsx).
    <PressScale
      onPress={() =>
        router.push({ pathname: "/zone/[id]", params: { id: zone.id } } as Href)
      }
      style={({ pressed }) => [
        st.card,
        { width, height: Math.round(width * 0.92) },
        pressed && { opacity: 0.85 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${zone.name}, ${zoneLine(zone)}, open details`}
    >
      <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />

      {/* Darkens the bottom ~55% so the name stays readable over any picture. */}
      <LinearGradient
        colors={[alpha(D.bg, 0), alpha(D.bg, 0.55), alpha(D.bg, 0.92)]}
        locations={[0.45, 0.7, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={st.pin}>
        <Ionicons name="location-outline" size={SIZE.iconSm + 1} color={D.ink} />
      </View>

      <View style={st.foot}>
        <View style={{ flex: 1 }}>
          <Text style={st.name} numberOfLines={1}>
            {zone.name}
          </Text>
          <Text style={st.plants} numberOfLines={1}>
            {zoneLine(zone)}
          </Text>
        </View>
      </View>
    </PressScale>
  );
}

export default function ZonesGrid({ zones }: { zones: GardenZone[] }) {
  const [rowW, setRowW] = useState(0);
  const cardW = rowW ? (rowW - GAP) / 2 : 0;

  return (
    <View style={{ marginTop: 32 }}>
      <View style={st.head}>
        <View style={st.headSide}>
          <Ionicons name="grid-outline" size={SIZE.icon} color={D.ink} />
          <Text style={st.title} accessibilityRole="header">
            Zones
          </Text>
        </View>
        {/* No zones list screen exists yet, so this is a label, not a button. */}
        <View style={st.headSide}>
          <Text style={st.headCount}>{zones.length}</Text>
          <Ionicons name="chevron-forward" size={SIZE.iconSm + 2} color={D.sub} />
        </View>
      </View>

      {zones.length === 0 ? (
        <View style={[st.empty, st.edge]}>
          <Text style={st.plants}>
            No zones yet. Tap Add to place your first plant.
          </Text>
        </View>
      ) : (
        <View
          style={[st.grid, st.edge]}
          onLayout={(e) => setRowW(e.nativeEvent.layout.width)}
        >
          {cardW > 0 &&
            zones.map((z) => <ZoneCard key={z.id} zone={z} width={cardW} />)}
        </View>
      )}
    </View>
  );
}

// Type scale (Fredoka only): 12 plants · 14 counts · 17 names and title.
const st = StyleSheet.create({
  edge: { marginHorizontal: 16 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  headSide: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontFamily: F.d, fontSize: SIZE.title, lineHeight: SIZE.title + 6, color: D.ink },
  headCount: {
    fontFamily: F.dm,
    fontSize: SIZE.body + 1,
    color: D.sub,
    fontVariant: ["tabular-nums"],
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, marginTop: 12 },
  empty: {
    marginTop: 12,
    padding: 16,
    backgroundColor: D.card,
    borderRadius: R.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  card: {
    borderRadius: R.card,
    borderWidth: 1,
    borderColor: D.hair,
    backgroundColor: D.card,
    overflow: "hidden",
  },
  pin: {
    position: "absolute",
    top: 12,
    left: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: alpha(D.bg, 0.55),
    borderWidth: 1,
    borderColor: D.hair,
    alignItems: "center",
    justifyContent: "center",
  },
  foot: {
    position: "absolute",
    left: 14,
    right: 12,
    bottom: 12,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  name: { fontFamily: F.d, fontSize: SIZE.heading + 2, lineHeight: SIZE.heading + 8, color: D.ink },
  plants: { fontFamily: F.dr, fontSize: SIZE.caption, lineHeight: 16, color: alpha(D.ink, 0.75) },
});
