import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchBrowse } from "../Components/browsePlants";
import type { BrowseFilters } from "../Components/browsePlants";
import { D, F, R, SHADOW } from "../Components/dashTheme";
import type { Plant } from "../Components/WizardContext";

type Option = {
    key: string;
    title: string;
    sub: string;
    icon: any;
    filters: BrowseFilters;
};

// Light is measured in lux in the plant table.
const LIGHT: Option[] = [
    {
        key: "dim",
        title: "Dim",
        sub: "Far from a window, or a north-facing room",
        icon: "moon-outline",
        filters: { lightMax: 1000 },
    },
    {
        key: "medium",
        title: "Bright, no direct sun",
        sub: "A well-lit room or a spot near a window",
        icon: "partly-sunny-outline",
        filters: { lightMin: 2000, lightMax: 5000 },
    },
    {
        key: "sunny",
        title: "Sunny",
        sub: "A south or west window with direct sun",
        icon: "sunny-outline",
        filters: { lightMin: 20000 },
    },
];

// maxMoistureMin keeps plants that are happy with soil as dry as that percentage.
const WATER: Option[] = [
    {
        key: "rarely",
        title: "Rarely",
        sub: "I forget, or I'm away a lot",
        icon: "hourglass-outline",
        filters: { maxMoistureMin: 15 },
    },
    {
        key: "weekly",
        title: "About once a week",
        sub: "A steady routine",
        icon: "water-outline",
        filters: { maxMoistureMin: 25 },
    },
    {
        key: "often",
        title: "Often",
        sub: "I like looking after my plants",
        icon: "rainy-outline",
        filters: {},
    },
];

const MAX_SHOWN = 20;

export default function Quiz() {
    const { top } = useSafeAreaInsets();
    const [light, setLight] = useState<Option | null>(null);
    const [water, setWater] = useState<Option | null>(null);
    const [plants, setPlants] = useState<Plant[]>([]);
    const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");

    // 0 = light question, 1 = watering question, 2 = results
    const step = light === null ? 0 : water === null ? 1 : 2;

    const find = async (l: Option, w: Option) => {
        setStatus("loading");
        try {
            setPlants(await fetchBrowse({ ...l.filters, ...w.filters }));
            setStatus("ok");
        } catch {
            setStatus("error");
        }
    };

    const pickWater = (o: Option) => {
        setWater(o);
        if (light) find(light, o);
    };

    const restart = () => {
        setLight(null);
        setWater(null);
        setPlants([]);
        setStatus("idle");
    };

    const goBack = () => {
        if (step === 2) {
            setWater(null);
            setStatus("idle");
        } else if (step === 1) {
            setLight(null);
        } else {
            router.back();
        }
    };

    const options = step === 0 ? LIGHT : WATER;

    return (
        <View style={{ flex: 1, backgroundColor: D.bg }}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView
                contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 60 }}
                showsVerticalScrollIndicator={false}
            >
                <View style={s.topBar}>
                    <Pressable
                        onPress={goBack}
                        accessibilityRole="button"
                        accessibilityLabel="Back"
                        hitSlop={8}
                        style={s.back}
                    >
                        <Ionicons name="chevron-back" size={22} color={D.ink} />
                    </Pressable>
                    <Text style={s.screenTitle} accessibilityRole="header">
                        Find your plant
                    </Text>
                    <View style={{ width: 40 }} />
                </View>

                {step < 2 ? (
                    <View style={s.body}>
                        <Text style={s.stepLabel}>Question {step + 1} of 2</Text>
                        <Text style={s.question}>
                            {step === 0
                                ? "How much light does the spot get?"
                                : "How often will you water?"}
                        </Text>
                        {options.map((o) => (
                            <Pressable
                                key={o.key}
                                onPress={() => (step === 0 ? setLight(o) : pickWater(o))}
                                accessibilityRole="button"
                                style={({ pressed }) => [s.option, pressed && { opacity: 0.8 }]}
                            >
                                <View style={s.optionIcon}>
                                    <Ionicons name={o.icon} size={22} color={D.gold} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.optionTitle}>{o.title}</Text>
                                    <Text style={s.optionSub}>{o.sub}</Text>
                                </View>
                                <Ionicons name="chevron-forward" size={16} color={D.faint} />
                            </Pressable>
                        ))}
                    </View>
                ) : (
                    <View style={s.body}>
                        {status === "loading" ? (
                            <ActivityIndicator size="small" color={D.sub} style={{ marginTop: 40 }} />
                        ) : status === "error" ? (
                            <View style={s.centerBox}>
                                <Text style={s.empty}>
                                    Can't reach the server right now. Check that the API is running.
                                </Text>
                                <Pressable
                                    onPress={() => light && water && find(light, water)}
                                    accessibilityRole="button"
                                    style={s.button}
                                >
                                    <Text style={s.buttonText}>Try again</Text>
                                </Pressable>
                            </View>
                        ) : (
                            <>
                                <Text style={s.stepLabel}>
                                    {light?.title} · {water?.title}
                                </Text>
                                <Text style={s.question}>
                                    {plants.length === 0
                                        ? "No matches"
                                        : `${plants.length} ${plants.length === 1 ? "plant" : "plants"} to try`}
                                </Text>
                                {plants.length === 0 ? (
                                    <Text style={s.empty}>
                                        No plants match both answers. Try a different combination.
                                    </Text>
                                ) : null}
                                {plants.slice(0, MAX_SHOWN).map((p) => (
                                    <View key={p.id} style={s.plantCard}>
                                        {p.photo_url ? (
                                            <Image source={{ uri: p.photo_url }} style={s.photo} resizeMode="cover" />
                                        ) : (
                                            <View style={[s.photo, s.photoEmpty]}>
                                                <Text style={{ fontFamily: F.m, fontSize: 20, color: D.sub }}>
                                                    {p.common_name?.[0]?.toUpperCase() ?? "?"}
                                                </Text>
                                            </View>
                                        )}
                                        <View style={{ flex: 1 }}>
                                            <Text style={s.plantName} numberOfLines={1}>
                                                {p.common_name}
                                            </Text>
                                            <Text style={s.plantSpecies} numberOfLines={1}>
                                                {p.species}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                                {plants.length > MAX_SHOWN ? (
                                    <Text style={s.empty}>
                                        Showing {MAX_SHOWN} of {plants.length}. Pick a narrower answer to see fewer.
                                    </Text>
                                ) : null}
                                <Pressable onPress={restart} accessibilityRole="button" style={s.button}>
                                    <Text style={s.buttonText}>Start over</Text>
                                </Pressable>
                            </>
                        )}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
    },
    back: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: D.raised,
    },
    screenTitle: { fontFamily: F.x, fontSize: 24, color: D.ink },
    body: { paddingHorizontal: 16, paddingTop: 24 },
    stepLabel: { fontFamily: F.s, fontSize: 13, color: D.sub },
    question: { fontFamily: F.x, fontSize: 26, lineHeight: 31, color: D.ink, marginTop: 6, marginBottom: 8 },
    option: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginTop: 12,
        padding: 16,
        backgroundColor: D.card,
        borderRadius: R.card,
        ...SHADOW,
    },
    optionIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: D.raised,
        alignItems: "center",
        justifyContent: "center",
    },
    optionTitle: { fontFamily: F.s, fontSize: 16, color: D.ink },
    optionSub: { fontFamily: F.r, fontSize: 13.5, lineHeight: 19, color: D.sub, marginTop: 2 },
    plantCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginTop: 12,
        padding: 12,
        backgroundColor: D.card,
        borderRadius: R.card,
        ...SHADOW,
    },
    photo: { width: 56, height: 56, borderRadius: 16 },
    photoEmpty: { backgroundColor: D.raised, alignItems: "center", justifyContent: "center" },
    plantName: { fontFamily: F.s, fontSize: 15, color: D.ink },
    plantSpecies: { fontFamily: F.r, fontSize: 13, color: D.sub, marginTop: 2 },
    centerBox: { alignItems: "center", paddingTop: 40, gap: 16 },
    empty: {
        fontFamily: F.r,
        fontSize: 13.5,
        lineHeight: 19,
        color: D.sub,
        textAlign: "center",
        paddingHorizontal: 16,
        marginTop: 16,
    },
    button: {
        marginTop: 20,
        minHeight: 48,
        borderRadius: R.pill,
        backgroundColor: D.primary,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 28,
        alignSelf: "center",
    },
    buttonText: { fontFamily: F.d, fontSize: 15, color: D.onPrimary },
});