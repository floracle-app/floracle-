import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ElementRef } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import {
  fetchPlants,
  importFromLookup,
  type PlantbookCandidate,
  searchWiderCatalog,
} from "../../Components/searchPlants";
import { StepArt, StepNav } from "../../Components/StepTop";
import { Plant, useWizard, useWizardFooter } from "../../Components/WizardContext";
import plantsData from "../../data/plants.json";
import sproutFaces from "../../../assets/sprout/sprout_faces.json";

// Sprout perches on the scan card. Same artwork as onboarding and the scan screens.
const SPROUT_H = 84;
const SPROUT_W = Math.round((SPROUT_H * sproutFaces.size[0]) / sproutFaces.size[1]);

export type { Plant } from "../../Components/WizardContext";

// ── Offline fallback ──────────────────────────────────────────────────────────
// 200 plants bundled with the app. Used only when the backend is unreachable.

const LOCAL_PLANTS = (plantsData as Plant[]).filter((p) => !!p.photo_url);

const startsAnyWord = (text: string, t: string) =>
  text.split(/[\s-]+/).some((w) => w.startsWith(t));

function scoreLocal(p: Plant, t: string): number {
  const common = p.common_name.toLowerCase();
  const species = p.species.toLowerCase();
  if (common.startsWith(t)) return 0;
  if (startsAnyWord(common, t)) return 1;
  if (startsAnyWord(species, t)) return 2;
  if (common.includes(t) || species.includes(t)) return 3;
  return -1;
}

function searchLocalPlants(q: string): Plant[] {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  return LOCAL_PLANTS.map((p) => ({ p, s: scoreLocal(p, t) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s)
    .slice(0, 8)
    .map((x) => x.p);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const toTitleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// ── Search state ──────────────────────────────────────────────────────────────

type SearchState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "results"; plants: Plant[] }
  | { kind: "empty" }
  | { kind: "error"; plants: Plant[] }   // offline — plants = local fallback
  | { kind: "wider-loading" }
  | {
      kind: "wider-results";
      candidates: PlantbookCandidate[];
      savingPid: string | null;
      errorPid: string | null;
      saveError: string | null;
    }
  | { kind: "wider-empty" }
  | { kind: "wider-error" };

// ── Screen ────────────────────────────────────────────────────────────────────

export default function SearchStep() {
  const { data, setData } = useWizard();
  const params = useLocalSearchParams<{ q?: string }>();
  const inputRef = useRef<ElementRef<typeof TextInput>>(null);
  const [query, setQuery] = useState(params.q ?? "");
  const [focused, setFocused] = useState(false);
  const [picked, setPicked] = useState<Plant | null>(data.plant ?? null);
  const [state, setState] = useState<SearchState>({ kind: "idle" });

  // Debounced backend search. Each keystroke resets the 300 ms timer.
  // The AbortController cancels in-flight requests when the query changes,
  // so a slow earlier response can never overwrite a newer one.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setState({ kind: "idle" });
      return;
    }

    setState({ kind: "loading" });

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const plants = await fetchPlants(q, controller.signal);
        if (controller.signal.aborted) return;
        setState(plants.length ? { kind: "results", plants } : { kind: "empty" });
      } catch (e) {
        if (controller.signal.aborted) return;
        // Backend unreachable — fall back to the bundled list.
        const fallback = searchLocalPlants(q);
        setState({ kind: "error", plants: fallback });
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const next = useCallback(() => {
    if (!picked) return;
    setData({ plant: picked });
    router.push("/setup/confirm");
  }, [picked]);

  const searchWider = useCallback(() => {
    const q = query.trim();
    setState({ kind: "wider-loading" });
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      setState((prev) =>
        prev.kind === "wider-loading" ? { kind: "wider-error" } : prev,
      );
    }, 8000);
    (async () => {
      try {
        const candidates = await searchWiderCatalog(q, controller.signal);
        if (timedOut || controller.signal.aborted) return;
        clearTimeout(timer);
        setState((prev) => {
          if (prev.kind !== "wider-loading") return prev;
          return candidates.length
            ? { kind: "wider-results", candidates, savingPid: null, errorPid: null, saveError: null }
            : { kind: "wider-empty" };
        });
      } catch {
        if (timedOut || controller.signal.aborted) return;
        clearTimeout(timer);
        setState((prev) =>
          prev.kind === "wider-loading" ? { kind: "wider-error" } : prev,
        );
      }
    })();
  }, [query]);

  const importCandidate = useCallback(async (pid: string) => {
    setState((prev) =>
      prev.kind === "wider-results"
        ? { ...prev, savingPid: pid, errorPid: null, saveError: null }
        : prev,
    );
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      setState((prev) =>
        prev.kind === "wider-results"
          ? { ...prev, savingPid: null, errorPid: pid, saveError: "Timed out — try again." }
          : prev,
      );
    }, 8000);
    try {
      const plant = await importFromLookup(pid, controller.signal);
      if (timedOut || controller.signal.aborted) return;
      clearTimeout(timer);
      setPicked(plant);
      setState({ kind: "results", plants: [plant] });
    } catch {
      if (timedOut || controller.signal.aborted) return;
      clearTimeout(timer);
      setState((prev) =>
        prev.kind === "wider-results"
          ? { ...prev, savingPid: null, errorPid: pid, saveError: "Couldn't add this plant — try again." }
          : prev,
      );
    }
  }, []);

  useWizardFooter({ label: "Continue", onPress: next, disabled: !picked });

  // ── Render helpers ──────────────────────────────────────────────────────────

  function renderWiderList(
    candidates: PlantbookCandidate[],
    savingPid: string | null,
    errorPid: string | null,
    saveError: string | null,
  ) {
    return (
      <View style={{ marginTop: 16 }}>
        <View style={s.offlineBadge}>
          <Ionicons name="globe-outline" size={14} color={D.sub} />
          <Text style={s.offlineText}>From the wider plant catalog</Text>
        </View>
        <Text style={s.count}>
          {candidates.length} {candidates.length === 1 ? "result" : "results"}
        </Text>
        <View style={s.list}>
          {candidates.map((c, i) => {
            const saving = savingPid === c.pid;
            const hasErr = errorPid === c.pid && !!saveError;
            const busy = !!savingPid;
            return (
              <Pressable
                key={c.pid}
                onPress={() => !busy && importCandidate(c.pid)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={`${toTitleCase(c.name)}, add to your plants`}
                style={({ pressed }) => [
                  s.row,
                  i > 0 && s.divider,
                  !busy && pressed && { backgroundColor: D.raised },
                  busy && !saving && { opacity: 0.45 },
                ]}
              >
                <View style={[s.thumb, s.thumbEmpty]}>
                  {saving ? (
                    <ActivityIndicator size="small" color={D.primary} />
                  ) : (
                    <Ionicons name="leaf" size={22} color={D.sub} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.common}>{toTitleCase(c.name)}</Text>
                  <Text style={s.latin}>{c.category}</Text>
                  {hasErr && (
                    <Text style={[s.latin, { color: D.red, marginTop: 2 }]}>
                      {saveError}
                    </Text>
                  )}
                </View>
                {!saving && (
                  <Ionicons name="add-circle-outline" size={22} color={D.primary} />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  function renderList(plants: Plant[], offline = false) {
    return (
      <View style={{ marginTop: 16 }}>
        {offline && (
          <View style={s.offlineBadge}>
            <Ionicons name="cloud-offline-outline" size={14} color={D.sub} />
            <Text style={s.offlineText}>Offline results</Text>
          </View>
        )}
        <Text style={s.count}>
          {plants.length} {plants.length === 1 ? "result" : "results"}
        </Text>
        <View style={s.list}>
          {plants.map((p, i) => {
            const on = picked?.id === p.id;
            return (
              <Pressable
                key={p.id ?? p.species}
                onPress={() => setPicked(p)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${p.common_name}, ${p.species}`}
                style={({ pressed }) => [
                  s.row,
                  i > 0 && s.divider,
                  pressed && { backgroundColor: D.raised },
                  on && { backgroundColor: D.mustardSoft },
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
                    <Ionicons name="leaf" size={22} color={D.sub} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={s.common}>{p.common_name}</Text>
                  <Text style={s.latin}>{p.species}</Text>
                </View>
                {on && (
                  <Ionicons name="checkmark" size={22} color={D.primary} />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  function renderBody() {
    switch (state.kind) {
      case "idle":
        return (
          <View style={{ marginTop: 8 }}>
            <View style={{ marginTop: SPROUT_H - 20 }}>
              <Image
                source={require("../../../assets/sprout/sprout_face_curious.png")}
                style={s.sprout}
                resizeMode="contain"
                accessible={false}
              />
              <Pressable
                onPress={() => router.push("/setup/scan")}
                accessibilityRole="button"
                accessibilityLabel="Scan your plant"
                style={({ pressed }) => [s.scanCard, pressed && { backgroundColor: D.raised }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.scanTitle}>Scan your plant</Text>
                  <Text style={s.scanSub}>Point your camera and we'll identify it</Text>
                </View>
                <View style={s.scanIconWrap}>
                  <Ionicons name="scan-outline" size={28} color={D.primary} />
                </View>
                <Ionicons name="chevron-forward" size={18} color={D.faint} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => inputRef.current?.focus()}
              accessibilityRole="button"
              style={{ alignItems: "center", marginTop: 18, paddingVertical: 4 }}
            >
              <Text style={s.searchLink}>Search by name instead</Text>
            </Pressable>
          </View>
        );
      case "loading":
        return (
          <View style={s.center}>
            <ActivityIndicator size="large" color={D.primary} />
          </View>
        );
      case "results":
        return renderList(state.plants);
      case "empty":
        return (
          <View style={s.center}>
            <Ionicons name="search-outline" size={40} color={D.faint} />
            <Text style={s.emptyText}>No plants found</Text>
            <Text style={s.emptyHint}>Try a different name or spelling.</Text>
            <Pressable
              onPress={searchWider}
              accessibilityRole="button"
              style={({ pressed }) => [s.widerBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={s.widerBtnText}>Search the wider plant database</Text>
            </Pressable>
          </View>
        );
      case "error":
        return renderList(state.plants, true);
      case "wider-loading":
        return (
          <View style={s.center}>
            <ActivityIndicator size="large" color={D.primary} />
            <Text style={s.emptyHint}>Searching the wider catalog…</Text>
          </View>
        );
      case "wider-results":
        return renderWiderList(
          state.candidates,
          state.savingPid,
          state.errorPid,
          state.saveError,
        );
      case "wider-empty":
        return (
          <View style={s.center}>
            <Ionicons name="search-outline" size={40} color={D.faint} />
            <Text style={s.emptyText}>Nothing found there either</Text>
            <Text style={s.emptyHint}>
              Try the common name — the catalog may not have newer Latin names.
            </Text>
          </View>
        );
      case "wider-error":
        return (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={40} color={D.faint} />
            <Text style={s.emptyText}>The wider search is busy right now</Text>
            <Text style={s.emptyHint}>Try again later.</Text>
            <Pressable
              onPress={searchWider}
              accessibilityRole="button"
              style={({ pressed }) => [s.widerBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={s.widerBtnText}>Retry</Text>
            </Pressable>
          </View>
        );
    }
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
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

        <View style={[s.field, focused && s.fieldOn]}>
          <Ionicons name="search" size={20} color={D.sub} />
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setPicked(null);
            }}
            placeholder="Monstera, spider plant, fern…"
            placeholderTextColor={D.faint}
            selectionColor={D.primary}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoCorrect={false}
            returnKeyType="search"
            style={s.input}
          />
        </View>

        {renderBody()}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingTop: 20, paddingBottom: 24 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary, textAlign: "center" },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink, marginTop: 6, textAlign: "center" },
  subtitle: { fontFamily: F.r, fontSize: 16, lineHeight: 23, color: D.sub, marginTop: 8, textAlign: "center", paddingHorizontal: 8 },
  field: { marginTop: 24, minHeight: 56, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 18, ...SHADOW, borderRadius: R.pill, borderWidth: 2, borderColor: D.hair, backgroundColor: D.card },
  fieldOn: { borderColor: D.primary },
  input: { flex: 1, fontFamily: F.m, fontSize: 17, color: D.ink, paddingVertical: 12 },
  center: { alignItems: "center", paddingVertical: 48, gap: 12 },
  count: { fontFamily: F.m, fontSize: 13, color: D.sub },
  list: { marginTop: 8, borderRadius: R.card, backgroundColor: D.card, overflow: "hidden", ...SHADOW },
  row: { minHeight: 70, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: D.line },
  thumb: { width: 50, height: 50, borderRadius: 16, marginRight: 12, backgroundColor: D.raised },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  common: { fontFamily: F.s, fontSize: 17, color: D.ink },
  latin: { fontFamily: F.r, fontStyle: "italic", fontSize: 14, color: D.sub, marginTop: 2 },
  hint: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, textAlign: "center", marginTop: 16 },
  emptyText: { fontFamily: F.d, fontSize: 18, color: D.ink },
  emptyHint: { fontFamily: F.r, fontSize: 14, color: D.sub },
  offlineBadge: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 6 },
  offlineText: { fontFamily: F.s, fontSize: 13, color: D.sub },
  widerBtn: { marginTop: 20, paddingVertical: 12, paddingHorizontal: 24, borderRadius: R.pill, borderWidth: 1.5, borderColor: D.primary },
  widerBtnText: { fontFamily: F.s, fontSize: 15, color: D.primary },
  scanCard: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 20, paddingRight: 16, paddingVertical: 20, borderRadius: R.card, backgroundColor: D.card, ...SHADOW },
  scanIconWrap: { width: 52, height: 52, borderRadius: 16, backgroundColor: D.mustardSoft, alignItems: "center", justifyContent: "center" },
  scanTitle: { fontFamily: F.x, fontSize: 20, color: D.ink },
  scanSub: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, marginTop: 2 },
  // Stands on the card's top edge, above the camera tile.
  sprout: { position: "absolute", top: -(SPROUT_H - 20), right: 56, width: SPROUT_W, height: SPROUT_H, zIndex: 1 },
  searchLink: { fontFamily: F.s, fontSize: 15, color: D.primary },
});
