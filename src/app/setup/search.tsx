import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { C } from "../../Components/StepHero";
import { StepArt, StepNav } from "../../Components/StepTop";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";

export type Plant = {
  id: number;
  common_name: string;
  species: string;
  min_soil_moist: number;
  max_soil_moist: number;
  min_temp: number;
  max_temp: number;
  min_light_lux: number;
  max_light_lux: number;
};

// Remove when GET /plants?q= exists
const MOCK: Plant[] = [
  {
    id: 1,
    common_name: "Monstera",
    species: "Monstera deliciosa",
    min_soil_moist: 15,
    max_soil_moist: 60,
    min_temp: 12,
    max_temp: 32,
    min_light_lux: 2500,
    max_light_lux: 30000,
  },
  {
    id: 2,
    common_name: "Spider plant",
    species: "Chlorophytum comosum",
    min_soil_moist: 15,
    max_soil_moist: 60,
    min_temp: 8,
    max_temp: 32,
    min_light_lux: 1500,
    max_light_lux: 25000,
  },
  {
    id: 3,
    common_name: "Golden pothos",
    species: "Epipremnum aureum",
    min_soil_moist: 15,
    max_soil_moist: 60,
    min_temp: 10,
    max_temp: 32,
    min_light_lux: 800,
    max_light_lux: 20000,
  },
  {
    id: 4,
    common_name: "Boston fern",
    species: "Nephrolepis exaltata",
    min_soil_moist: 30,
    max_soil_moist: 70,
    min_temp: 12,
    max_temp: 30,
    min_light_lux: 1000,
    max_light_lux: 12000,
  },
];

async function searchPlants(q: string): Promise<Plant[]> {
  const t = q.toLowerCase();
  return MOCK.filter(
    (p) =>
      p.common_name.toLowerCase().includes(t) ||
      p.species.toLowerCase().includes(t),
  );
}

export default function SearchStep() {
  const { data, setData } = useWizard();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<Plant[]>([]);
  const [picked, setPicked] = useState<Plant | null>(data.plant ?? null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      const r = await searchPlants(q);
      if (live) setResults(r);
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);

  const next = useCallback(() => {
    if (!picked) return;
    setData({ plant: picked });
    router.push("/setup/confirm");
  }, [picked]);

  useWizardFooter({ label: "Continue", onPress: next, disabled: !picked });

  const searching = query.trim().length >= 2;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={s.body}
      keyboardShouldPersistTaps="handled"
    >
      <StepNav />
      <View style={{ paddingHorizontal: 24, marginTop: 20 }}>
        <Text style={s.kicker}>Step 3 of 4</Text>
        <Text style={s.title} accessibilityRole="header">
          What are you growing?
        </Text>
        <Text style={s.subtitle}>
          Search by common or botanical name. We'll pull its care needs for you.
        </Text>

        <View
          style={[
            s.field,
            focused && { backgroundColor: "#25292D", borderColor: C.gold },
          ]}
        >
          <Ionicons name="search" size={20} color={C.sub} />
          <TextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setPicked(null);
            }}
            placeholder="Monstera, spider plant, fern…"
            placeholderTextColor={C.sub}
            selectionColor={C.gold}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoCorrect={false}
            returnKeyType="search"
            style={s.input}
          />
        </View>

        {searching ? (
          <View style={{ marginTop: 16 }}>
            <Text style={s.count}>
              {results.length} {results.length === 1 ? "result" : "results"}
            </Text>
            <View style={s.list}>
              {results.map((p, i) => {
                const on = picked?.id === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setPicked(p)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => [
                      s.row,
                      i > 0 && s.divider,
                      (on || pressed) && { backgroundColor: "#25292D" },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={s.common}>{p.common_name}</Text>
                      <Text style={s.latin}>{p.species}</Text>
                    </View>
                    {on && (
                      <Ionicons name="checkmark" size={22} color={C.gold} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <>
            <View style={{ marginTop: 24 }}>
              <StepArt
                source={require("../../../assets/images/monstera_stone_pot.png")}
                height={236}
                shadowWidth={150}
                label="A monstera in a stone pot"
              />
            </View>
            <Text style={s.hint}>
              Not sure of the name? Try the leaf shape, like "split leaf".
            </Text>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingTop: 20, paddingBottom: 24 },
  kicker: { fontFamily: "IBMPlexSans_500Medium", fontSize: 14, color: C.gold },
  title: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: C.ink,
    marginTop: 8,
  },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    lineHeight: 25,
    color: C.sub,
    marginTop: 10,
  },
  field: {
    marginTop: 24,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.field,
  },
  input: {
    flex: 1,
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    color: C.ink,
    paddingVertical: 12,
  },
  count: { fontFamily: "IBMPlexSans_400Regular", fontSize: 13, color: C.sub },
  list: {
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: C.field,
    overflow: "hidden",
  },
  row: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  common: { fontFamily: "IBMPlexSans_500Medium", fontSize: 17, color: C.ink },
  latin: {
    fontFamily: "IBMPlexSans_400Regular",
    fontStyle: "italic",
    fontSize: 14,
    color: C.sub,
    marginTop: 2,
  },

  hint: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: C.sub,
    textAlign: "center",
    marginTop: 16,
  },
});
