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
import { SproutImage } from "../Components/sprout/SproutImage";
import type { Plant } from "../Components/WizardContext";

type Option = {
    key: string;
    title: string;
    short: string; // used in the results summary line
    sub: string;
    icon: any;
    filters: BrowseFilters;
};

type Question = {
    key: string;
    text: string;
    options: Option[];
};

// Light is measured in lux in the plant table.
const LIGHT: Option[] = [
    {
        key: "dim",
        title: "Dim",
        short: "Dim light",
        sub: "Far from a window, or a north-facing room",
        icon: "moon-outline",
        filters: { lightMax: 1000 },
    },
    {
        key: "medium",
        title: "Bright, no direct sun",
        short: "Bright light",
        sub: "A well-lit room or a spot near a window",
        icon: "partly-sunny-outline",
        filters: { lightMin: 2000, lightMax: 5000 },
    },
    {
        key: "sunny",
        title: "Sunny",
        short: "Sunny",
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
        short: "Rarely watered",
        sub: "I forget, or I'm away a lot",
        icon: "hourglass-outline",
        filters: { maxMoistureMin: 15 },
    },
    {
        key: "weekly",
        title: "About once a week",
        short: "Weekly",
        sub: "A steady routine",
        icon: "water-outline",
        filters: { maxMoistureMin: 25 },
    },
    {
        key: "often",
        title: "Often",
        short: "Often watered",
        sub: "I like looking after my plants",
        icon: "rainy-outline",
        filters: {},
    },
];

// The plant table stores temperature in Celsius. Each answer is one temperature the plant has
// to tolerate: with tempMin = tempMax the API keeps plants whose range includes it.
const TEMP: Option[] = [
    {
        key: "cool",
        title: "Cool",
        short: "Cool room",
        sub: "Around 55\u00b0F (13\u00b0C): a hallway, porch or unheated room",
        icon: "snow-outline",
        filters: { tempMin: 13, tempMax: 13 },
    },
    {
        key: "average",
        title: "Average",
        short: "Room temperature",
        sub: "Around 70\u00b0F (21\u00b0C): a typical heated home",
        icon: "home-outline",
        filters: { tempMin: 21, tempMax: 21 },
    },
    {
        key: "warm",
        title: "Warm",
        short: "Warm room",
        sub: "Around 80\u00b0F (27\u00b0C): a sunny or very warm room",
        icon: "thermometer-outline",
        filters: { tempMin: 27, tempMax: 27 },
    },
];

// forgiving keeps plants that tolerate a wide range of light and moisture.
const TOUGH: Option[] = [
    {
        key: "tough",
        title: "Hard to kill",
        short: "Beginner-friendly",
        sub: "I'm new to plants, or I'm busy",
        icon: "shield-checkmark-outline",
        filters: { forgiving: true },
    },
    {
        key: "any",
        title: "Any plant",
        short: "Any difficulty",
        sub: "I'm happy to learn what it needs",
        icon: "leaf-outline",
        filters: {},
    },
];

// To add a question, add an entry here. Nothing else needs to change.
const QUESTIONS: Question[] = [
    { key: "light", text: "How much light does the spot get?", options: LIGHT },
    { key: "water", text: "How often will you water?", options: WATER },
    { key: "temp", text: "How warm is the room?", options: TEMP },
    { key: "tough", text: "How forgiving should the plant be?", options: TOUGH },
];

const MAX_SHOWN = 20;

export default function Quiz() {
    const { top } = useSafeAreaInsets();
    const [picked, setPicked] = useState<Option[]>([]); // one answer per question so far
    const [plants, setPlants] = useState<Plant[]>([]);
    const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");

    const total = QUESTIONS.length;
    const step = picked.length; // equals total once every question is answered
    const done = step === total;

    const find = async (chosen: Option[]) => {
        setStatus("loading");
        try {
            const filters: BrowseFilters = Object.assign({}, ...chosen.map((o) => o.filters));
            setPlants(await fetchBrowse(filters));
            setStatus("ok");
        } catch {
            setStatus("error");
        }
    };

    const pick = (o: Option) => {
        const next = [...picked, o];
        setPicked(next);
        if (next.length === total) find(next);
    };

    const restart = () => {
        setPicked([]);
        setPlants([]);
        setStatus("idle");
    };

    const goBack = () => {
        if (step === 0) {
            router.back();
        } else {
            setPicked(picked.slice(0, -1));
            setStatus("idle");
        }
    };

    const question = QUESTIONS[step];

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

                {!done ? (
                    <View style={s.body}>
                        <Text style={s.stepLabel}>
                            Question {step + 1} of {total}
                        </Text>
                        <Text style={s.question}>{question.text}</Text>
                        {question.options.map((o) => (
                            <Pressable
                                key={o.key}
                                onPress={() => pick(o)}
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
                                <SproutImage pose="rain" size={72} float />
                                <Text style={s.empty}>
                                    Can't reach the server right now. Check that the API is running.
                                </Text>
                                <Pressable
                                    onPress={() => find(picked)}
                                    accessibilityRole="button"
                                    style={s.button}
                                >
                                    <Text style={s.buttonText}>Try again</Text>
                                </Pressable>
                            </View>
                        ) : (
                            <>
                                <Text style={s.stepLabel}>
                                    {picked.map((o) => o.short).join(" · ")}
                                </Text>
                                <Text style={s.question}>
                                    {plants.length === 0
                                        ? "No matches"
                                        : `${plants.length} ${plants.length === 1 ? "plant" : "plants"} to try`}
                                </Text>
                                {plants.length === 0 ? (
                                    <>
                                        <SproutImage
                                            pose="confused"
                                            size={88}
                                            float
                                            style={{ alignSelf: "center", marginTop: 20 }}
                                        />
                                        <Text style={s.empty}>
                                            No plants match all of your answers. Try a different combination.
                                        </Text>
                                    </>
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
