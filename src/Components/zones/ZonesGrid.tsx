// Home's Zones section: a header row, then the user's zones as cards, two per row.
// Each card is filled edge to edge with the zone's picture: its own illustration from
// assets/zones/ when the name matches one, otherwise a plain placeholder.
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { JsxAST, SvgAst, parse } from "react-native-svg";
import type { GardenZone } from "../../store/garden";
import { D, F, SURFACE, alpha } from "../dashTheme";
import { ZONE_ART, ZoneArtKey } from "./zoneArt";

const GAP = 12;

// "Living room", "kitchen 2", "Master Bedroom" → the illustration it should use, if any.
function artKey(name: string): ZoneArtKey | null {
  const n = name.toLowerCase();
  if (n.includes("living")) return "living";
  if (n.includes("kitchen")) return "kitchen";
  if (n.includes("bedroom")) return "bedroom";
  if (n.includes("office")) return "office";
  return null;
}

// Each illustration is parsed once. A file that fails to parse just isn't shown.
const parsed = new Map<ZoneArtKey, JsxAST | null>();
function artFor(key: ZoneArtKey | null) {
  if (!key) return null;
  if (!parsed.has(key)) {
    const xml = ZONE_ART[key];
    let ast: JsxAST | null = null;
    try {
      ast = xml ? parse(xml) : null;
    } catch {}
    parsed.set(key, ast);
  }
  return parsed.get(key) ?? null;
}

// Up to two plant names, then "+N" for the rest.
function plantLine(z: GardenZone) {
  const names = z.vessels.map((v) => v.plantName || v.nickname);
  if (names.length === 0) return "No plants yet";
  const shown = names.slice(0, 2).join(", ");
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown;
}

function ZoneCard({ zone, width }: { zone: GardenZone; width: number }) {
  const ast = artFor(artKey(zone.name));
  const count = zone.vessels.length;
  return (
    <View
      style={[st.card, { width, height: width * 1.1 }]}
      accessible
      accessibilityLabel={`${zone.name}, ${count} ${count === 1 ? "plant" : "plants"}: ${plantLine(zone)}`}
    >
      {ast ? (
        <SvgAst
          ast={ast}
          override={{
            width: "100%",
            height: "100%",
            preserveAspectRatio: "xMidYMid slice",
          }}
        />
      ) : (
        // Placeholder: the zone's first letter on the card colour.
        <View style={st.placeholder}>
          <Text style={st.initial}>{zone.name[0]?.toUpperCase()}</Text>
        </View>
      )}

      {/* Darkens the bottom so the name stays readable over any picture. */}
      <LinearGradient
        colors={[alpha(D.bg, 0), alpha(D.bg, 0.92)]}
        locations={[0.35, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={st.pin}>
        <Ionicons name="location-outline" size={14} color={D.ink} />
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
        <View style={st.count}>
          <Text style={st.countText}>{count}</Text>
        </View>
      </View>
    </View>
  );
}

export default function ZonesGrid({ zones }: { zones: GardenZone[] }) {
  const [rowW, setRowW] = useState(0);
  const cardW = rowW ? (rowW - GAP) / 2 : 0;

  return (
    <View style={{ marginTop: 32 }}>
      <View style={st.head}>
        <View style={st.headLeft}>
          <Ionicons name="grid-outline" size={16} color={D.sub} />
          <Text style={st.title} accessibilityRole="header">
            Zones
          </Text>
        </View>
        <View style={st.headLeft}>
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

// Type scale (Fredoka only): 12 badges and plants · 14 count · 17 names and title.
const st = StyleSheet.create({
  edge: { marginHorizontal: 16 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  headLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontFamily: F.d, fontSize: 17, lineHeight: 24, color: D.ink },
  headCount: {
    fontFamily: F.dr,
    fontSize: 14,
    color: D.sub,
    fontVariant: ["tabular-nums"],
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, marginTop: 12 },
  empty: { ...SURFACE, marginTop: 12, padding: 16 },
  card: { ...SURFACE, overflow: "hidden" },
  placeholder: {
    ...StyleSheet.absoluteFill,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: F.d, fontSize: 76, color: alpha(D.ink, 0.12) },
  pin: {
    position: "absolute",
    top: 10,
    left: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: alpha(D.bg, 0.6),
    borderWidth: 1,
    borderColor: D.hair,
    alignItems: "center",
    justifyContent: "center",
  },
  foot: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  name: { fontFamily: F.dm, fontSize: 17, lineHeight: 22, color: D.ink },
  plants: { fontFamily: F.dr, fontSize: 12, lineHeight: 16, color: D.sub },
  count: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: alpha(D.bg, 0.6),
    borderWidth: 1,
    borderColor: D.hair,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: {
    fontFamily: F.dm,
    fontSize: 12,
    color: D.ink,
    fontVariant: ["tabular-nums"],
  },
});
