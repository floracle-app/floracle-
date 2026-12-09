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
  WifiNetwork,
  WifiSecurity,
  connect,
  disconnect,
  forgetDevice,
  readDeviceInfo,
  requestPermissions,
  sendApiUrl,
  sendDisconnectWifi,
  scanWifiNetworks,
  sendWifiCredentials,
  signalBars,
  startScan,
  stopScan,
  watchStatus,
} from "../../ble";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { StepNav } from "../../Components/StepTop";
import { useWizard } from "../../Components/WizardContext";
import { getApiUrl, isLocalOnlyUrl, normalizeApiUrl } from "../../config";

type Phase = "idle" | "scanning" | "connecting" | "setup";
// Progress of the board's Wi-Fi scan. "unsupported" means older firmware that cannot scan.
type WifiScan = "idle" | "scanning" | "done" | "failed" | "unsupported";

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
  // Security of the network picked from the list, or null when the name was typed.
  const [security, setSecurity] = useState<WifiSecurity | null>(null);
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [wifiScan, setWifiScan] = useState<WifiScan>("idle");
  const [wifiScanError, setWifiScanError] = useState("");
  // True when the user types the network name (hidden network, or the scan is unavailable).
  const [manualSsid, setManualSsid] = useState(false);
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
  const showWifiForm = phase === "setup" && !paired && !offerReuse;
  const typing = manualSsid || wifiScan === "unsupported";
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
    setNetworks([]);
    setWifiScan("idle");
    setWifiScanError("");
    setManualSsid(false);
    setSsid("");
    setSecurity(null);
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

  const scanWifi = useCallback(async () => {
    if (!device) return;
    setWifiScan("scanning");
    setWifiScanError("");
    try {
      const found = await scanWifiNetworks(device);
      if (deviceRef.current !== device) return; // left this sensor while scanning
      if (found === null) {
        setWifiScan("unsupported");
        return;
      }
      setNetworks(found);
      setWifiScan("done");
    } catch (e) {
      if (deviceRef.current !== device) return;
      setWifiScanError(e instanceof Error ? e.message : String(e));
      setWifiScan("failed");
    }
  }, [device]);

  // Scan as soon as the Wi-Fi form appears.
  useEffect(() => {
    if (showWifiForm && wifiScan === "idle") scanWifi();
  }, [showWifiForm, wifiScan, scanWifi]);

  const chooseNetwork = useCallback((n: WifiNetwork) => {
    setSsid(n.ssid);
    setSecurity(n.security);
    setPassword("");
    setShowEnterprise(n.security === "enterprise");
    setManualSsid(false);
  }, []);

  // Back to the list, e.g. to pick a different network.
  const clearNetwork = useCallback(() => {
    setSsid("");
    setSecurity(null);
    setPassword("");
    setManualSsid(false);
  }, []);

  const typeNetwork = useCallback(() => {
    setSsid("");
    setSecurity(null);
    setManualSsid(true);
  }, []);

  const send = useCallback(async () => {
    if (!device || !ssid.trim()) return;
    setError("");
    setSending(true);
    try {
      await sendApiUrl(device, apiUrl);
      const open = security === "open";
      await sendWifiCredentials(
        device,
        typing ? ssid.trim() : ssid,
        open ? "" : password,
        open ? "" : username.trim(),
      );
      setSubmitted(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }, [device, ssid, security, typing, password, username, apiUrl]);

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

  const networkChosen = typing ? !!ssid.trim() : !!ssid;
  const needsPassword = security !== "open";
  const needsUsername = security === "enterprise";
  const canSend =
    networkChosen &&
    (!needsUsername || !!username.trim()) &&
    !!normalizeApiUrl(apiUrl) &&
    !sending;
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

            {showWifiForm && (
              <View style={s.fields}>
                <View style={s.fieldRow}>
                  <Text style={s.fieldLabel}>Wi-Fi network</Text>
                  {!typing && !ssid && (
                    <Pressable
                      onPress={scanWifi}
                      disabled={wifiScan === "scanning"}
                      hitSlop={8}
                      accessibilityLabel="Scan for Wi-Fi networks again"
                    >
                      <Text style={[s.toggle, wifiScan === "scanning" && { color: D.faint }]}>
                        {wifiScan === "scanning" ? "Scanning..." : "Refresh"}
                      </Text>
                    </Pressable>
                  )}
                  {(typing && wifiScan !== "unsupported") || (!typing && !!ssid) ? (
                    <Pressable onPress={clearNetwork} hitSlop={8}>
                      <Text style={s.toggle}>{typing ? "Show networks" : "Change"}</Text>
                    </Pressable>
                  ) : null}
                </View>

                {typing ? (
                  <>
                    <TextInput
                      style={s.input}
                      value={ssid}
                      onChangeText={setSsid}
                      placeholder="Network name"
                      placeholderTextColor={D.faint}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoFocus={manualSsid}
                    />
                    <Text style={s.hint}>Sensors only work on 2.4 GHz Wi-Fi.</Text>
                  </>
                ) : ssid ? (
                  <View style={[s.networkRow, s.networkSelected]}>
                    <SignalIcon rssi={networks.find((n) => n.ssid === ssid)?.rssi ?? -50} />
                    <Text style={s.networkName} numberOfLines={1}>
                      {ssid}
                    </Text>
                    {security !== "open" && (
                      <Ionicons name="lock-closed" size={14} color={D.faint} />
                    )}
                  </View>
                ) : (
                  <View style={s.networkList}>
                    {wifiScan === "scanning" && networks.length === 0 ? (
                      <View style={s.networkRow}>
                        <ActivityIndicator color={D.primary} />
                        <Text style={s.networkHint}>Looking for networks...</Text>
                      </View>
                    ) : wifiScan === "failed" ? (
                      <View style={s.networkRow}>
                        <Text style={[s.networkHint, { color: D.redText }]}>{wifiScanError}</Text>
                      </View>
                    ) : networks.length === 0 && wifiScan === "done" ? (
                      <View style={s.networkRow}>
                        <Text style={s.networkHint}>
                          No networks found. Move the sensor closer to your router and refresh.
                        </Text>
                      </View>
                    ) : (
                      networks.map((n) => (
                        <Pressable
                          key={n.ssid}
                          onPress={() => chooseNetwork(n)}
                          style={({ pressed }) => [s.networkRow, pressed && { opacity: 0.7 }]}
                          accessibilityRole="button"
                          accessibilityLabel={`${n.ssid}, ${n.security === "open" ? "open" : "secured"} network`}
                        >
                          <SignalIcon rssi={n.rssi} />
                          <Text style={s.networkName} numberOfLines={1}>
                            {n.ssid}
                          </Text>
                          {n.security !== "open" && (
                            <Ionicons name="lock-closed" size={14} color={D.faint} />
                          )}
                        </Pressable>
                      ))
                    )}
                    <Pressable
                      onPress={typeNetwork}
                      style={({ pressed }) => [s.networkRow, s.networkLast, pressed && { opacity: 0.7 }]}
                      accessibilityRole="button"
                    >
                      <Ionicons name="add" size={18} color={D.sub} />
                      <Text style={[s.networkName, { color: D.sub }]}>Other network...</Text>
                    </Pressable>
                  </View>
                )}
                {!typing && !ssid && (
                  <Text style={s.hint}>Only 2.4 GHz networks the sensor can reach are listed.</Text>
                )}

                {(typing || (!!ssid && needsPassword)) && (
                  <>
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
                      autoFocus={!typing && !needsUsername}
                    />

                    {typing && (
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
                    )}

                    {(typing ? showEnterprise : needsUsername) && (
                      <>
                        <Text style={s.fieldLabel}>Username</Text>
                        <TextInput
                          style={s.input}
                          value={username}
                          onChangeText={setUsername}
                          placeholder={typing ? "Leave blank for home Wi-Fi" : "School or work username"}
                          placeholderTextColor={D.faint}
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </>
                    )}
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

  networkList: {
    backgroundColor: D.raised,
    borderWidth: 1.5,
    borderColor: D.line,
    borderRadius: R.tile,
    overflow: "hidden",
  },
  networkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: D.line,
  },
  networkLast: { borderBottomWidth: 0 },
  networkSelected: {
    backgroundColor: D.raised,
    borderWidth: 1.5,
    borderColor: D.primary,
    borderRadius: R.tile,
  },
  networkName: { flex: 1, fontFamily: F.m, fontSize: 17, color: D.ink },
  networkHint: { flex: 1, fontFamily: F.r, fontSize: 15, lineHeight: 21, color: D.sub },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 2, width: 18, height: 14 },
  bar: { width: 4, borderRadius: 1 },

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

// Wi-Fi signal strength as three bars, lit from the left.
function SignalIcon({ rssi }: { rssi: number }) {
  const lit = signalBars(rssi);
  return (
    <View style={s.bars} accessibilityLabel={`Signal ${lit} of 3`}>
      {[1, 2, 3].map((i) => (
        <View
          key={i}
          style={[s.bar, { height: 4 + i * 3.3, backgroundColor: i <= lit ? D.ink : D.track }]}
        />
      ))}
    </View>
  );
}
