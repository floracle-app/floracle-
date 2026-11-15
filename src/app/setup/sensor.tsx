import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  BleDevice,
  DeviceInfo,
  FoundDevice,
  SensorKind,
  Subscription,
  connect,
  disconnect,
  forgetDevice,
  readDeviceInfo,
  requestPermissions,
  sendApiUrl,
  sendDisconnectWifi,
  sendWifiCredentials,
  startScan,
  stopScan,
  watchStatus,
} from "../../ble";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { StepNav } from "../../Components/StepTop";
import { useWizard } from "../../Components/WizardContext";
import { getApiUrl, isLocalOnlyUrl, normalizeApiUrl } from "../../config";

type Phase = "idle" | "scanning" | "connecting" | "setup";

const KIND_LABEL: Record<SensorKind, string> = {
  vessel: "plant sensor",
  zone: "room sensor",
};

// Pairs one sensor board over Bluetooth: pick it, give it Wi-Fi and the backend URL,
// then wait for it to report that it joined Wi-Fi. Pass ?kind=vessel or ?kind=zone to
// list only that type of board.
export default function SensorSetup() {
  const { kind } = useLocalSearchParams<{ kind?: SensorKind }>();
  const { setData } = useWizard();
  const [phase, setPhase] = useState<Phase>("idle");
  const [devices, setDevices] = useState<FoundDevice[]>([]);
  const [device, setDevice] = useState<BleDevice | null>(null);
  const [info, setInfo] = useState<DeviceInfo | null>(null);
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [showEnterprise, setShowEnterprise] = useState(false);
  const [apiUrl, setApiUrl] = useState(isLocalOnlyUrl(getApiUrl()) ? "" : getApiUrl());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // A sensor that is already on Wi-Fi (reused from before) can skip the Wi-Fi form.
  const [wifiChoice, setWifiChoice] = useState<"ask" | "keep" | "change">("ask");
  const sub = useRef<Subscription | null>(null);
  const deviceRef = useRef<BleDevice | null>(null);

  const joined = status.startsWith("connected");
  const paired = joined && (submitted || wifiChoice === "keep");
  const offerReuse = joined && !submitted && wifiChoice === "ask";
  const failed = status.startsWith("failed");
  const visible = kind ? devices.filter((d) => d.kind === kind) : devices;

  // Give the sensor's ID to the setup wizard as soon as the board is on Wi-Fi, so it is kept
  // even if the user leaves with the back button.
  useEffect(() => {
    if (!paired || !info || !kind) return;
    setData(kind === "vessel" ? { vesselSensorId: info.sensorId } : { zoneSensorId: info.sensorId });
  }, [paired, info, kind]);

  useEffect(
    () => () => {
      stopScan();
      sub.current?.remove();
      if (deviceRef.current) disconnect(deviceRef.current);
    },
    [],
  );

  const scan = useCallback(async () => {
    setError("");
    setDevices([]);
    if (!(await requestPermissions())) {
      setError("Bluetooth permissions denied. Allow them in Settings.");
      return;
    }
    setPhase("scanning");
    startScan(setDevices, (message) => {
      stopScan();
      setError(message);
      setPhase("idle");
    });
  }, []);

  const cancelScan = useCallback(() => {
    stopScan();
    setPhase("idle");
  }, []);

  const releaseDevice = useCallback(() => {
    sub.current?.remove();
    sub.current = null;
    if (deviceRef.current) disconnect(deviceRef.current);
    deviceRef.current = null;
    setDevice(null);
    setInfo(null);
    setStatus("");
    setSubmitted(false);
    setWifiChoice("ask");
  }, []);

  const pick = useCallback(async (found: FoundDevice) => {
    stopScan();
    setError("");
    setPhase("connecting");
    try {
      const d = await connect(found);
      deviceRef.current = d;
      const i = await readDeviceInfo(d);
      if (kind && i.kind !== kind) {
        throw new Error(`That is a ${KIND_LABEL[i.kind]}. Pick a ${KIND_LABEL[kind]}.`);
      }
      sub.current = watchStatus(d, setStatus);
      setDevice(d);
      setInfo(i);
      setPhase("setup");
    } catch (e) {
      releaseDevice();
      setError(e instanceof Error ? e.message : String(e));
      setPhase("idle");
    }
  }, [releaseDevice, kind]);

  const send = useCallback(async () => {
    if (!device || !ssid.trim()) return;
    setError("");
    setSending(true);
    try {
      await sendApiUrl(device, apiUrl);
      await sendWifiCredentials(device, ssid.trim(), password, username.trim());
      setSubmitted(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }, [device, ssid, password, username, apiUrl]);

  // Keeps the sensor's Wi-Fi. Still points it at this app's backend, because a reused sensor may
  // have been paired against another one and would otherwise send readings where the app can't see them.
  const keepWifi = useCallback(async () => {
    if (!device) return;
    setError("");
    setSending(true);
    try {
      if (normalizeApiUrl(apiUrl)) await sendApiUrl(device, apiUrl);
      setWifiChoice("keep");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }, [device, apiUrl]);

  const reset = useCallback(async () => {
    if (!device) return;
    try {
      await forgetDevice(device);
      setSubmitted(false);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [device]);

  const leaveSensor = useCallback(() => {
    // Only undo a connection this screen started; a reused sensor keeps its Wi-Fi.
    if (device && submitted) sendDisconnectWifi(device).catch(() => {});
    releaseDevice();
    setPhase("idle");
  }, [device, submitted, releaseDevice]);

  const done = useCallback(() => {
    router.canGoBack() ? router.back() : router.replace("/dashboard");
  }, []);

  const canSend = !!ssid.trim() && !!normalizeApiUrl(apiUrl) && !sending;
  const waiting = submitted && !joined && !failed;

  return (
    <View style={s.root}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
      >
        <StepNav />

        <View style={s.header}>
          <Text style={s.kicker}>Sensor</Text>
          <Text style={s.title} accessibilityRole="header">
            Connect your {kind ? KIND_LABEL[kind] : "sensor"}
          </Text>
          <Text style={s.subtitle}>
            Give the sensor your Wi-Fi so it can send live readings to Floracle.
          </Text>
        </View>

        {phase === "idle" && (
          <View style={s.card}>
            <View style={s.iconRing}>
              <Ionicons name="bluetooth" size={32} color={D.blue} />
            </View>
            <Text style={s.cardTitle}>No sensor selected</Text>
            <Text style={s.cardSub}>Power on your sensor, then tap "Scan".</Text>
          </View>
        )}

        {phase === "scanning" && (
          <>
            {visible.length === 0 ? (
              <View style={s.card}>
                <ActivityIndicator size="large" color={D.primary} style={{ marginBottom: 16 }} />
                <Text style={s.cardTitle}>Looking for sensors...</Text>
                <Text style={s.cardSub}>Keep the sensor powered on and close to your phone.</Text>
              </View>
            ) : (
              <View style={s.list}>
                {visible.map((d) => (
                  <Pressable
                    key={d.id}
                    onPress={() => pick(d)}
                    style={({ pressed }) => [s.card, s.cardRow, pressed && { opacity: 0.85 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Connect to ${d.name}`}
                  >
                    <View style={s.iconRing}>
                      <Ionicons
                        name={d.kind === "vessel" ? "water-outline" : "sunny-outline"}
                        size={24}
                        color={D.blue}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.cardTitle, { textAlign: "left" }]}>{d.name}</Text>
                      <Text style={s.statusText}>{KIND_LABEL[d.kind]}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={D.faint} />
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        {phase === "connecting" && (
          <View style={s.card}>
            <ActivityIndicator size="large" color={D.primary} style={{ marginBottom: 16 }} />
            <Text style={s.cardTitle}>Connecting...</Text>
          </View>
        )}

        {phase === "setup" && device && info && (
          <>
            <View style={[s.card, s.cardRow]}>
              <View style={[s.iconRing, s.iconRingGreen]}>
                <Ionicons name="bluetooth" size={20} color={D.sage} />
              </View>
              <View style={{ flex: 1, justifyContent: "center" }}>
                <Text style={[s.cardTitle, { textAlign: "left" }]}>{device.name ?? device.id}</Text>
                <Text style={s.statusText}>ID {info.sensorId}</Text>
                {!!status && (
                  <Text
                    style={[
                      s.statusText,
                      joined && { color: D.greenText },
                      failed && { color: D.redText },
                    ]}
                  >
                    {joined ? "Wi-Fi connected" : status}
                  </Text>
                )}
              </View>
              <Pressable onPress={leaveSensor} hitSlop={8} accessibilityLabel="Disconnect from sensor">
                <Ionicons name="close-circle-outline" size={22} color={D.faint} />
              </Pressable>
            </View>

            {offerReuse && (
              <View style={s.card}>
                <View style={[s.iconRing, s.iconRingGreen]}>
                  <Ionicons name="wifi" size={28} color={D.sage} />
                </View>
                <Text style={s.cardTitle}>Already on Wi-Fi</Text>
                <Text style={s.cardSub}>
                  This sensor is already connected to a network, so you can use it as it is. Choose
                  different Wi-Fi only if you moved it somewhere else.
                </Text>
              </View>
            )}

            {!paired && !offerReuse && (
              <View style={s.fields}>
                <Text style={s.fieldLabel}>Wi-Fi network</Text>
                <TextInput
                  style={s.input}
                  value={ssid}
                  onChangeText={setSsid}
                  placeholder="Home network name"
                  placeholderTextColor={D.faint}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={s.hint}>Sensors only work on 2.4 GHz Wi-Fi.</Text>

                <View style={s.fieldRow}>
                  <Text style={s.fieldLabel}>Password</Text>
                  <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                    <Text style={s.toggle}>{showPassword ? "Hide" : "Show"}</Text>
                  </Pressable>
                </View>
                <TextInput
                  style={s.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor={D.faint}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Pressable
                  onPress={() => setShowEnterprise((v) => !v)}
                  hitSlop={8}
                  style={s.enterpriseToggle}
                >
                  <Ionicons
                    name={showEnterprise ? "chevron-down" : "chevron-forward"}
                    size={16}
                    color={D.sub}
                  />
                  <Text style={s.enterpriseLabel}>Enterprise network (school / work)</Text>
                </Pressable>

                {showEnterprise && (
                  <>
                    <Text style={s.fieldLabel}>Username</Text>
                    <TextInput
                      style={s.input}
                      value={username}
                      onChangeText={setUsername}
                      placeholder="Leave blank for home Wi-Fi"
                      placeholderTextColor={D.faint}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </>
                )}

                <Text style={s.fieldLabel}>Backend URL</Text>
                <TextInput
                  style={s.input}
                  value={apiUrl}
                  onChangeText={setApiUrl}
                  placeholder="http://192.168.1.20:8080"
                  placeholderTextColor={D.faint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
                <Text style={s.hint}>
                  Use your computer's address on this Wi-Fi, not localhost.
                </Text>

                <Pressable onPress={reset} hitSlop={8} style={s.enterpriseToggle}>
                  <Ionicons name="refresh" size={16} color={D.sub} />
                  <Text style={s.enterpriseLabel}>Erase this sensor's saved settings</Text>
                </Pressable>
              </View>
            )}

            {paired && (
              <View style={s.card}>
                <View style={[s.iconRing, s.iconRingGreen]}>
                  <Ionicons name="checkmark" size={30} color={D.sage} />
                </View>
                <Text style={s.cardTitle}>Sensor connected</Text>
                <Text style={s.cardSub}>It is on your Wi-Fi and will start sending readings.</Text>
              </View>
            )}
          </>
        )}

        {!!error && (
          <Text style={s.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
      </ScrollView>

      <View style={s.bottomBar}>
        {paired ? (
          <Pressable onPress={done} style={({ pressed }) => [s.cta, pressed && { opacity: 0.85 }]}>
            <Text style={s.ctaText}>Done</Text>
          </Pressable>
        ) : phase === "scanning" ? (
          <Pressable
            onPress={cancelScan}
            style={({ pressed }) => [s.cta, s.ctaSecondary, pressed && { opacity: 0.85 }]}
          >
            <Text style={[s.ctaText, { color: D.ink }]}>Cancel scan</Text>
          </Pressable>
        ) : phase === "setup" && offerReuse ? (
          <>
            <Pressable
              onPress={keepWifi}
              disabled={sending}
              style={({ pressed }) => [s.cta, sending && s.ctaDisabled, pressed && { opacity: 0.85 }]}
            >
              {sending ? (
                <ActivityIndicator color={D.onPrimary} />
              ) : (
                <Text style={s.ctaText}>Use this sensor</Text>
              )}
            </Pressable>
            <Pressable onPress={() => setWifiChoice("change")} hitSlop={8} style={s.skipBtn}>
              <Text style={s.skipText}>Use different Wi-Fi</Text>
            </Pressable>
          </>
        ) : phase === "setup" ? (
          <Pressable
            onPress={send}
            disabled={!canSend || waiting}
            style={({ pressed }) => [
              s.cta,
              (!canSend || waiting) && s.ctaDisabled,
              pressed && canSend && { opacity: 0.85 },
            ]}
          >
            {sending || waiting ? (
              <ActivityIndicator color={D.onPrimary} />
            ) : (
              <Text style={s.ctaText}>{failed ? "Try again" : "Send to sensor"}</Text>
            )}
          </Pressable>
        ) : phase === "connecting" ? null : (
          <>
            <Pressable onPress={scan} style={({ pressed }) => [s.cta, pressed && { opacity: 0.85 }]}>
              <Text style={s.ctaText}>Scan for sensors</Text>
            </Pressable>
            <Pressable onPress={done} hitSlop={8} style={s.skipBtn}>
              <Text style={s.skipText}>Skip for now</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  body: { paddingBottom: 16 },
  header: { paddingHorizontal: 24, marginTop: 20, gap: 6 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink, marginTop: 6 },
  subtitle: { fontFamily: F.r, fontSize: 17, lineHeight: 25, color: D.sub, marginTop: 4 },

  list: { gap: 0 },
  card: {
    marginHorizontal: 24,
    marginTop: 24,
    padding: 20,
    borderRadius: R.card,
    backgroundColor: D.card,
    alignItems: "center",
    gap: 8,
    ...SHADOW,
  },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  iconRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  iconRingGreen: { backgroundColor: D.sageSoft, marginBottom: 0 },
  cardTitle: { fontFamily: F.d, fontSize: 18, color: D.ink, textAlign: "center" },
  cardSub: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub, textAlign: "center" },
  statusText: { fontFamily: F.r, fontSize: 14, color: D.sub, marginTop: 2 },

  fields: { marginHorizontal: 24, marginTop: 16, gap: 6 },
  fieldLabel: { fontFamily: F.s, fontSize: 14, color: D.sub, marginTop: 8 },
  fieldRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 8 },
  hint: { fontFamily: F.r, fontSize: 13, color: D.faint },
  input: {
    height: 52,
    backgroundColor: D.raised,
    borderWidth: 1.5,
    borderColor: D.line,
    borderRadius: R.tile,
    paddingHorizontal: 16,
    fontSize: 17,
    fontFamily: F.r,
    color: D.ink,
  },
  toggle: { fontFamily: F.m, fontSize: 14, color: D.primary },
  enterpriseToggle: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  enterpriseLabel: { fontFamily: F.r, fontSize: 14, color: D.sub },

  error: { fontFamily: F.r, fontSize: 14, color: D.redText, marginHorizontal: 24, marginTop: 12 },

  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
    backgroundColor: D.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    gap: 10,
    shadowColor: D.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  cta: {
    height: 56,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.primary,
  },
  ctaSecondary: { backgroundColor: D.raised },
  ctaDisabled: { backgroundColor: D.line },
  ctaText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },
  skipBtn: { alignSelf: "center", paddingVertical: 4 },
  skipText: { fontFamily: F.m, fontSize: 15, color: D.sub },
});
