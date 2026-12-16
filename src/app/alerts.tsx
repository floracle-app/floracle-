import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { D, F, R, SHADOW } from "../Components/dashTheme";
import { SproutImage } from "../Components/sprout/SproutImage";
import { useAlerts } from "../Components/useAlerts";
import type { AlertItem, AlertSeverity, AlertType } from "../types/api";

// Icon + colour for each kind of alert, using the same colours as the readings.
const TYPE_ICON: Record<string, { icon: any; tint: string }> = {
    LOW_MOISTURE: { icon: "water-outline", tint: D.water },
    HIGH_MOISTURE: { icon: "water", tint: D.water },
    RAPID_MOISTURE_DROP: { icon: "trending-down-outline", tint: D.water },
    LOW_LIGHT: { icon: "moon-outline", tint: D.sun },
    HIGH_LIGHT: { icon: "sunny-outline", tint: D.sun },
    LOW_TEMPERATURE: { icon: "snow-outline", tint: D.heat },
    HIGH_TEMPERATURE: { icon: "thermometer-outline", tint: D.heat },
    LOW_HUMIDITY: { icon: "cloud-outline", tint: D.air },
    HIGH_HUMIDITY: { icon: "rainy-outline", tint: D.air },
    SENSOR_OFFLINE: { icon: "wifi-outline", tint: D.faint },
    SENSOR_ERROR: { icon: "warning-outline", tint: D.orange },
    DRASTIC_TEMP_DROP: { icon: "thermometer-outline", tint: D.red },
};

const SEVERITY: Record<AlertSeverity, { label: string; dot: string; text: string }> = {
    HIGH: { label: "Urgent", dot: D.red, text: D.redText },
    MEDIUM: { label: "Soon", dot: D.orange, text: D.orangeText },
    LOW: { label: "Heads up", dot: D.blue, text: D.blueText },
};

// The backend sends timestamps with microseconds; JS only parses 3 digits.
const parseTs = (v: string) => new Date(v.replace(/(\.\d{3})\d+/, "$1"));

function timeAgo(iso: string): string {
    const mins = Math.max(0, Math.round((Date.now() - parseTs(iso).getTime()) / 60000));
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    return `${Math.round(hrs / 24)} d ago`;
}

function AlertCard({
                       alert,
                       onResolve,
                   }: {
    alert: AlertItem;
    onResolve: (id: string) => void;
}) {
    const t = TYPE_ICON[alert.type] ?? { icon: "alert-circle-outline", tint: D.sub };
    const sev = SEVERITY[alert.severity];
    const open = alert.resolvedAt == null;
    return (
        <View style={s.card}>
            <View style={s.row}>
                <View style={[s.iconWrap, { backgroundColor: D.raised }]}>
                    <Ionicons name={t.icon} size={20} color={t.tint} />
                </View>
                <View style={{ flex: 1 }}>
                    {alert.vesselLabel ? (
                        <Text style={s.plant}>
                            {alert.vesselLabel}
                            {alert.plantName ? ` · ${alert.plantName}` : ""}
                        </Text>
                    ) : null}
                    <Text style={s.title}>{alert.message}</Text>
                    <View style={s.metaRow}>
                        <View style={[s.dot, { backgroundColor: open ? sev.dot : D.green }]} />
                        <Text style={[s.sev, { color: open ? sev.text : D.greenText }]}>
                            {open ? sev.label : "Resolved"}
                        </Text>
                        <Text style={s.when}>
                            · {open ? timeAgo(alert.createdAt) : `closed ${timeAgo(alert.resolvedAt!)}`}
                        </Text>
                    </View>
                </View>
            </View>

            {alert.suggestionTitle ? (
                <View style={s.tip}>
                    <Text style={s.tipTitle}>{alert.suggestionTitle}</Text>
                    {alert.suggestionBody ? (
                        <Text style={s.tipBody}>{alert.suggestionBody}</Text>
                    ) : null}
                </View>
            ) : null}

            {open ? (
                <Pressable
                    onPress={() => onResolve(alert.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Mark this alert as resolved"
                    style={({ pressed }) => [s.resolveBtn, pressed && { opacity: 0.8 }]}
                >
                    <Ionicons name="checkmark" size={16} color={D.onPrimary} />
                    <Text style={s.resolveText}>Mark as resolved</Text>
                </Pressable>
            ) : null}
        </View>
    );
}

export default function AlertsScreen() {
    const { top } = useSafeAreaInsets();
    const [showResolved, setShowResolved] = useState(false);
    const { alerts, status, resolve, reload } = useAlerts({ resolved: showResolved });
    const [resolveError, setResolveError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    // Pull down on the list to check for new alerts right away.
    const onRefresh = async () => {
        setRefreshing(true);
        await reload();
        setRefreshing(false);
    };

    const handleResolve = async (id: string) => {
        setResolveError(null);
        const ok = await resolve(id);
        if (!ok) {
            setResolveError(
                "Couldn't resolve that alert. Make sure the API is running and allows PATCH requests.",
            );
        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: D.bg }}>
            <Stack.Screen options={{ headerShown: false }} />
            <ScrollView
                contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 60 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.sub} />
                }
            >
                <View style={s.topBar}>
                    <Pressable
                        onPress={() => router.back()}
                        accessibilityRole="button"
                        accessibilityLabel="Back"
                        hitSlop={8}
                        style={s.back}
                    >
                        <Ionicons name="chevron-back" size={22} color={D.ink} />
                    </Pressable>
                    <View style={s.titleRow}>
                        <Text style={s.screenTitle} accessibilityRole="header">
                            Alerts
                        </Text>
                        {/* A small worried Sprout while open alerts need you. */}
                        {!showResolved && alerts.length > 0 ? (
                            <SproutImage pose="confused" size={56} />
                        ) : null}
                    </View>
                    {status === "loading" ? (
                        <ActivityIndicator size="small" color={D.sub} />
                    ) : (
                        <View style={{ width: 20 }} />
                    )}
                </View>

                <View style={s.toggle}>
                    {[false, true].map((r) => (
                        <Pressable
                            key={String(r)}
                            onPress={() => setShowResolved(r)}
                            accessibilityRole="button"
                            style={[s.toggleBtn, showResolved === r && s.toggleOn]}
                        >
                            <Text style={[s.toggleText, showResolved === r && { color: D.onPrimary }]}>
                                {r ? "Resolved" : "Open"}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                {resolveError ? <Text style={s.errorText}>{resolveError}</Text> : null}

                {status === "error" && alerts.length === 0 ? (
                    <View style={s.emptyBox}>
                        <SproutImage pose="rain" size={72} float />
                        <Text style={s.empty}>
                            Can't reach the server right now. Check that the API is running.
                        </Text>
                    </View>
                ) : alerts.length === 0 && status === "ok" ? (
                    <View style={s.emptyBox}>
                        {showResolved ? (
                            <View style={s.emptyIcon}>
                                <Ionicons name="checkmark" size={20} color={D.green} />
                            </View>
                        ) : (
                            // Nothing open: Sprout is relaxed.
                            <SproutImage pose="sunglasses" size={96} float />
                        )}
                        <Text style={s.title}>{showResolved ? "Nothing resolved yet" : "All set"}</Text>
                        <Text style={s.empty}>
                            {showResolved
                                ? "Closed alerts will show up here."
                                : "No open alerts. We'll flag anything that needs you."}
                        </Text>
                    </View>
                ) : (
                    alerts.map((a) => (
                        <AlertCard key={a.id} alert={a} onResolve={handleResolve} />
                    ))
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
    titleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    toggle: {
        flexDirection: "row",
        alignSelf: "center",
        backgroundColor: D.raised,
        borderRadius: R.pill,
        padding: 4,
        marginTop: 18,
        marginBottom: 6,
    },
    toggleBtn: { paddingVertical: 8, paddingHorizontal: 22, borderRadius: R.pill },
    toggleOn: { backgroundColor: D.primary },
    toggleText: { fontFamily: F.s, fontSize: 14, color: D.sub },
    card: {
        marginHorizontal: 16,
        marginTop: 12,
        padding: 16,
        backgroundColor: D.card,
        borderRadius: R.card,
        ...SHADOW,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    iconWrap: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    plant: { fontFamily: F.s, fontSize: 12.5, color: D.sub, marginBottom: 2 },
    title: { fontFamily: F.s, fontSize: 15, color: D.ink },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
    dot: { width: 7, height: 7, borderRadius: 3.5 },
    sev: { fontFamily: F.s, fontSize: 12.5 },
    when: { fontFamily: F.r, fontSize: 12.5, color: D.faint },
    tip: {
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: D.line,
    },
    tipTitle: { fontFamily: F.s, fontSize: 13.5, color: D.primary },
    tipBody: {
        fontFamily: F.r,
        fontSize: 13.5,
        lineHeight: 19,
        color: D.sub,
        marginTop: 4,
    },
    resolveBtn: {
        marginTop: 14,
        minHeight: 44,
        borderRadius: R.pill,
        backgroundColor: D.primary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
    },
    resolveText: { fontFamily: F.d, fontSize: 15, color: D.onPrimary },
    emptyBox: { alignItems: "center", paddingHorizontal: 32, paddingTop: 48, gap: 8 },
    emptyIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: D.sageSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    errorText: {
        fontFamily: F.s,
        fontSize: 13,
        color: D.redText,
        textAlign: "center",
        marginHorizontal: 24,
        marginTop: 12,
    },
    empty: {
        fontFamily: F.r,
        fontSize: 13.5,
        lineHeight: 19,
        color: D.sub,
        textAlign: "center",
        paddingHorizontal: 24,
        marginTop: 8,
    },
});