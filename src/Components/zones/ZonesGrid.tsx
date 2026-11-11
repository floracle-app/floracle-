// Home's Zones section: a header row, then the user's zones as cards, two per row.
// Each card is filled edge to edge with the zone's picture: the room photo from
// assets/zones/ when the name matches one, otherwise a plain placeholder.
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { GardenZone } from "../../store/garden";
import { D, F, R, alpha } from "../dashTheme";

const GAP = 12;

// Room photos (4:3, already dark at the bottom). Static requires: Metro bundles these.
const ZONE_PHOTO = {
  living: require("../../../assets/zones/zone_living.jpg"),
  kitchen: require("../../../assets/zones/zone_kitchen.jpg"),
  bedroom: require("../../../assets/zones/zone_bedroom.jpg"),
  office: require("../../../assets/zones/zone_office.jpg"),
} as const;

// "Living room", "kitchen 2", "Master Bedroom" → the photo it should use, if any.
// Matches whichever way the zone was made (preset chip or typed by hand).
function photoFor(name: string): number | null {
  const n = name.toLowerCase();
  if (n.includes("living")) return ZONE_PHOTO.living;
  if (n.includes("kitchen")) return ZONE_PHOTO.kitchen;
  if (n.includes("bedroom")) return ZONE_PHOTO.bedroom;
  if (n.includes("office")) return ZONE_PHOTO.office;
  return null;
}

// Up to two plant names, then "+N" for the rest.
function plantLine(z: GardenZone) {
  const names = z.vessels.map((v) => v.plantName || v.nickname);
  if (names.length === 0) return "No plants yet";
  const shown = names.slice(0, 2).join(", ");
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown;
}

function ZoneCard({ zone, width }: { zone: GardenZone; width: number }) {
  // Zones have no photo of their own yet (GardenZone has no photo field), so the room
  // photo is the first choice.
  const photo = photoFor(zone.name);
  const count = zone.vessels.length;
  return (
    // Opens the zone's own page (src/app/zone/[id].tsx).
    <Pressable
      onPress={() =>
        router.push({ pathname: "/zone/[id]", params: { id: zone.id } } as Href)
      }
      style={({ pressed }) => [
        st.card,
        { width, height: Math.round(width * 0.92) },
        pressed && { opacity: 0.85 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${zone.name}, ${count} ${count === 1 ? "plant" : "plants"}: ${plantLine(zone)}, open details`}
    >
      {photo ? (
        <Image
          source={photo}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />
      ) : (
        // Placeholder: the zone's first letter on the card colour.
        <View style={st.placeholder}>
          <Text style={st.initial}>{zone.name[0]?.toUpperCase()}</Text>
        </View>
      )}

      {/* Darkens the bottom ~55% so the name stays readable over any picture. */}
      <LinearGradient
        colors={[alpha(D.bg, 0), alpha(D.bg, 0.55), alpha(D.bg, 0.92)]}
        locations={[0.45, 0.7, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={st.pin}>
        <Ionicons name="location-outline" size={16} color={D.ink} />
      </View>

      <View style={st.foot}>
        <View style={{ flex: 1 }}>
          <Text style={st.name} numberOfLines={1}>
            {zone.name}
          </Text>
          <Text style={st.plants} numberOfLines={2}>
            {plantLine(zone)}
          </Text>
        </View>
        {count > 0 ? (
          // Green: it counts plants.
          <View style={st.count}>
            <Text style={st.countText}>{count}</Text>
            <Ionicons name="leaf-outline" size={14} color={D.greenText} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function ZonesGrid({ zones }: { zones: GardenZone[] }) {
  const [rowW, setRowW] = useState(0);
  const cardW = rowW ? (rowW - GAP) / 2 : 0;

  return (
    <View style={{ marginTop: 32 }}>
      <View style={st.head}>
        <View style={st.headSide}>
          <Ionicons name="grid-outline" size={18} color={D.sub} />
          <Text style={st.title} accessibilityRole="header">
            Zones
          </Text>
        </View>
        {/* No zones list screen exists yet, so this is a label, not a button. */}
        <View style={st.headSide}>
          <Text style={st.headCount}>{zones.length}</Text>
          <Ionicons name="chevron-forward" size={16} color={D.faint} />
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
  title: { fontFamily: F.d, fontSize: 17, lineHeight: 24, color: D.ink },
  headCount: {
    fontFamily: F.dr,
    fontSize: 14,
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
  placeholder: {
    ...StyleSheet.absoluteFill,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: F.d, fontSize: 76, color: alpha(D.ink, 0.12) },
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
  name: { fontFamily: F.dm, fontSize: 17, lineHeight: 22, color: D.ink },
  plants: { fontFamily: F.dr, fontSize: 12, lineHeight: 16, color: D.sub },
  count: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: R.pill,
    backgroundColor: alpha(D.bg, 0.6),
    borderWidth: 1,
    borderColor: alpha(D.green, 0.35),
  },
  countText: {
    fontFamily: F.dm,
    fontSize: 14,
    color: D.greenText,
    fontVariant: ["tabular-nums"],
  },
});
