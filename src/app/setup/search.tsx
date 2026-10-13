import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { C } from "../../Components/StepHero";
import { StepArt, StepNav } from "../../Components/StepTop";
import {
    Plant,
    useWizard,
    useWizardFooter,
} from "../../Components/WizardContext";
import plantsData from "../../data/plants.json";

export type { Plant } from "../../Components/WizardContext";

// 200 plants bundled with the app (built by scripts/seed-plants.mjs).
// Swap this for GET /api/plants/search?q= once the backend has the catalog.
const PLANTS = (plantsData as Plant[]).filter((p) => !!p.photo_url);

const startsAnyWord = (text: string, t: string) =>
  text.split(/[\s-]+/).some((w) => w.startsWith(t));

// 0 = common name starts with it ("mon" -> Monstera)
// 1 = a word in the common name starts with it ("mon" -> Chinese money plant)
// 2 = a word in the botanical name starts with it
// 3 = it appears somewhere inside either name (last resort)
function score(p: Plant, t: string): number {
  const common = p.common_name.toLowerCase();
  const species = p.species.toLowerCase();
  if (common.startsWith(t)) return 0;
  if (startsAnyWord(common, t)) return 1;
  if (startsAnyWord(species, t)) return 2;
  if (common.includes(t) || species.includes(t)) return 3;
  return -1;
}

function searchPlants(q: string): Plant[] {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  return PLANTS.map((p) => ({ p, s: score(p, t) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s) // stable: keeps list order within a tier
    .slice(0, 8)
    .map((x) => x.p);
}

export default function SearchStep() {
  const { data, setData } = useWizard();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [picked, setPicked] = useState<Plant | null>(data.plant ?? null);

  // Runs on every keystroke. Filtering 200 items takes well under a millisecond.
  const results = useMemo(() => searchPlants(query), [query]);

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
                    accessibilityLabel={`${p.common_name}, ${p.species}`}
                    style={({ pressed }) => [
                      s.row,
                      i > 0 && s.divider,
                      (on || pressed) && { backgroundColor: "#25292D" },
                    ]}
                  >
                    {p.photo_url ? (
                      <Image
                        source={{ uri: p.photo_url }}
                        style={s.thumb}
                        accessibilityIgnoresInvertColors
                      />
                    ) : (
                      <View style={[s.thumb, s.thumbEmpty]}>
                        <Ionicons name="leaf" size={22} color={C.sub} />
                      </View>
                    )}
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
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    marginRight: 12,
    backgroundColor: C.raised,
  },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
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
