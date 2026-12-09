import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BleDevice,
  Subscription,
  connectToSensor,
  disconnect,
  readReadingsEnabled,
  readSendInterval,
  requestPermissions,
  setReadingsEnabled,
  setSendInterval,
  stopScan,
  watchStatus,
} from "../../ble";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import BackButton from "../../Components/BackButton";
import CalibrationFlow from "../../Components/CalibrationFlow";
import IntervalPicker from "../../Components/IntervalPicker";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { WifiFields, useWifiForm } from "../../Components/WifiForm";
import { listSensors, useZones } from "../../store/garden";

type Phase = "finding" | "ready" | "error";
// Changing the sensor's Wi-Fi: closed, filling in the form, or sent and waiting for the board.
type WifiStep = "closed" | "form" | "sent";

const wifiText = (status: string) =>
  status.startsWith("connected") ? "Wi-Fi connected" : status === "idle" ? "Not connected to Wi-Fi" : status;

// One sensor. The app finds it over Bluetooth by itself. Shows its Wi-Fi status, lets the user
// move it to another network, and sets how often it sends readings.
export default function SensorDetail() {
  const { sensorId: rawId } = useLocalSearchParams<{ sensorId: string }>();
  // Colons in the ID are percent-encoded in the link; decode in case the router did not.
  const sensorId = rawId?.includes("%") ? decodeURIComponent(rawId) : rawId;
  const { top } = useSafeAreaInsets();
  const sensor = listSensors(useZones()).find((x) => x.sensorId === sensorId);
  const kind = sensor?.kind;

  const [phase, setPhase] = useState<Phase>("finding");
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("");
  const [interval, setInterval] = useState<number | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const device = useRef<BleDevice | null>(null);
  const sub = useRef<Subscription | null>(null);
  // The connected board, for rendering. `device` keeps it for cleanup and handlers.
  const [board, setBoard] = useState<BleDevice | null>(null);
  const [wifiStep, setWifiStep] = useState<WifiStep>("closed");
  const [wifiError, setWifiError] = useState("");
  const [sendingWifi, setSendingWifi] = useState(false);
  const wifi = useWifiForm(phase === "ready" ? board : null, wifiStep === "form");
  const { clear: clearWifi } = wifi;

  useEffect(() => {
    if (!sensorId || !kind) return;
    const cancel = { current: false };
    setPhase("finding");
    setError("");
    setStatus("");
    setWifiStep("closed");
    setWifiError("");
    clearWifi();
    (async () => {
      try {
        if (!(await requestPermissions())) {
          throw new Error("Bluetooth permissions denied. Allow them in Settings.");
        }
        const d = await connectToSensor(sensorId, kind, cancel);
        if (cancel.current) {
          disconnect(d);
          return;
        }
        device.current = d;
        sub.current = watchStatus(d, setStatus);
        const seconds = await readSendInterval(d);
        const on = await readReadingsEnabled(d);
        if (cancel.current) return;
        setInterval(seconds);
        setEnabled(on);
        setBoard(d);
        setPhase("ready");
      } catch (e) {
        if (cancel.current) return;
        setError(e instanceof Error ? e.message : String(e));
        setPhase("error");
      }
    })();
    return () => {
      cancel.current = true;
      stopScan();
      sub.current?.remove();
      sub.current = null;
      if (device.current) disconnect(device.current);
      device.current = null;
      setBoard(null);
    };
  }, [sensorId, kind, attempt, clearWifi]);

  const openWifi = () => {
    setWifiError("");
    setWifiStep("form");
  };

  const closeWifi = () => {
    setWifiStep("closed");
    setWifiError("");
    clearWifi();
  };

  const sendWifi = async () => {
    if (!device.current || sendingWifi) return;
    setWifiError("");
    setSendingWifi(true);
    try {
      await wifi.submit();
      // The board reports "connecting" next. Until then, the old "connected" would look like success.
      setStatus("connecting");
      setWifiStep("sent");
    } catch (e) {
      setWifiError(e instanceof Error ? e.message : String(e));
    } finally {
      setSendingWifi(false);
    }
  };

  const wifiJoined = wifiStep === "sent" && status.startsWith("connected");
  const wifiFailed = wifiStep === "sent" && status.startsWith("failed");

  const change = async (seconds: number) => {
    if (!device.current || busy) return;
    setBusy(true);
    setError("");
    try {
      setInterval(await setSendInterval(device.current, seconds));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleReadings = async (on: boolean) => {
    if (!device.current || busy) return;
    setBusy(true);
    setError("");
    try {
      setEnabled(await setReadingsEnabled(device.current, on));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatedWallpaper>
      <ScrollView
        contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.back}>
          <BackButton />
        </View>

        {!sensor ? (
          <View style={s.pad}>
            <Text style={s.title}>Sensor not found</Text>
            <Text style={s.sub}>This sensor is no longer in your garden.</Text>
          </View>
        ) : (
          <>
            <View style={s.pad}>
              <Text style={s.title} accessibilityRole="header">
                {sensor.title}
              </Text>
              <Text style={s.sub}>{sensor.subtitle}</Text>
            </View>

            {phase === "finding" && (
              <View style={s.card}>
                <ActivityIndicator size="large" color={D.primary} />
                <Text style={s.cardTitle}>Connecting to the sensor...</Text>
                <Text style={s.cardSub}>Keep your phone close to it and make sure it is powered on.</Text>
              </View>
            )}

            {phase === "error" && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Could not connect</Text>
                <Text style={s.cardSub}>{error}</Text>
                <Pressable
                  onPress={() => setAttempt((a) => a + 1)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]}
                >
                  <Text style={s.btnText}>Try again</Text>
                </Pressable>
              </View>
            )}

            {phase === "ready" && (
              <>
                <View style={s.card}>
                  <Text style={s.cardTitle}>Connected</Text>
                  <Text style={s.cardSub}>ID {sensor.sensorId}</Text>
                  {!!status && <Text style={s.cardSub}>{wifiText(status)}</Text>}
                  {wifiStep === "closed" && (
                    <Pressable
                      onPress={openWifi}
                      hitSlop={8}
                      accessibilityRole="button"
                      style={s.linkBtn}
                    >
                      <Text style={s.link}>Change Wi-Fi</Text>
                    </Pressable>
                  )}
                </View>

                {wifiStep === "form" && (
                  <View style={s.section}>
                    <WifiFields form={wifi} />
                    {!!wifiError && <Text style={s.error}>{wifiError}</Text>}
                    <Pressable
                      onPress={sendWifi}
                      disabled={!wifi.ready || sendingWifi}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        s.btn,
                        (!wifi.ready || sendingWifi) && s.btnDisabled,
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      {sendingWifi ? (
                        <ActivityIndicator color={D.onPrimary} />
                      ) : (
                        <Text style={s.btnText}>Send to sensor</Text>
                      )}
                    </Pressable>
                    <Pressable
                      onPress={closeWifi}
                      hitSlop={8}
                      accessibilityRole="button"
                      style={s.linkBtn}
                    >
                      <Text style={s.cancel}>Cancel</Text>
                    </Pressable>
                  </View>
                )}

                {wifiStep === "sent" && (
                  <View style={s.card}>
                    {wifiJoined ? (
                      <>
                        <Text style={s.cardTitle}>Wi-Fi changed</Text>
                        <Text style={s.cardSub}>The sensor is on the new network and saved it.</Text>
                        <Pressable
                          onPress={closeWifi}
                          accessibilityRole="button"
                          style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={s.btnText}>Done</Text>
                        </Pressable>
                      </>
                    ) : wifiFailed ? (
                      <>
                        <Text style={s.cardTitle}>Could not join that network</Text>
                        <Text style={s.cardSub}>
                          {status.replace(/^failed:?\s*/, "") || "The sensor could not connect."} Its
                          old Wi-Fi is still saved, and it goes back to it when restarted.
                        </Text>
                        <Pressable
                          onPress={() => setWifiStep("form")}
                          accessibilityRole="button"
                          style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]}
                        >
                          <Text style={s.btnText}>Try again</Text>
                        </Pressable>
                      </>
                    ) : (
                      <>
                        <ActivityIndicator size="large" color={D.primary} />
                        <Text style={s.cardTitle}>
                          Joining {wifi.typing ? wifi.ssid.trim() : wifi.ssid}...
                        </Text>
                        <Text style={s.cardSub}>This can take up to 20 seconds.</Text>
                      </>
                    )}
                  </View>
                )}

                <View style={s.section}>
                  <View style={s.switchRow}>
                    <Text style={[s.label, { flex: 1 }]}>Send readings</Text>
                    {enabled !== null && (
                      <Switch
                        value={enabled}
                        onValueChange={toggleReadings}
                        disabled={busy}
                        trackColor={{ true: D.primary }}
                        accessibilityLabel="Send readings"
                      />
                    )}
                  </View>
                  <Text style={s.hint}>
                    {enabled === null
                      ? "This sensor's software is too old to pause readings. Update it to use this setting."
                      : enabled
                        ? "Turn off to pause this sensor. It stays on Wi-Fi but sends nothing, so the app shows no new readings and alerts that need readings will not trigger."
                        : "Paused. This sensor is not sending readings."}
                  </Text>
                </View>

                <View style={s.section}>
                  <Text style={s.label}>Send readings every</Text>
                  {interval === null ? (
                    <Text style={s.sub}>
                      This sensor's software is too old to change this. Update it to use this setting.
                    </Text>
                  ) : (
                    <IntervalPicker value={interval} busy={busy} onChange={change} />
                  )}
                  {!!error && <Text style={s.error}>{error}</Text>}
                </View>

                {kind === "vessel" && board && <CalibrationFlow device={board} />}
              </>
            )}
          </>
        )}
      </ScrollView>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  back: { paddingHorizontal: 20 },
  pad: { paddingHorizontal: 20, marginTop: 8, gap: 4 },
  title: { fontFamily: F.x, fontSize: 32, letterSpacing: -0.4, color: D.ink },
  sub: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub },
  card: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 20,
    borderRadius: R.card,
    backgroundColor: D.card,
    alignItems: "center",
    gap: 8,
    ...SHADOW,
  },
  cardTitle: { fontFamily: F.d, fontSize: 18, color: D.ink, textAlign: "center" },
  cardSub: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, textAlign: "center" },
  btn: {
    height: 52,
    alignSelf: "stretch",
    marginTop: 8,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },
  btnDisabled: { backgroundColor: D.line },
  linkBtn: { alignSelf: "center", paddingVertical: 4 },
  link: { fontFamily: F.m, fontSize: 15, color: D.primary },
  cancel: { fontFamily: F.m, fontSize: 15, color: D.sub },
  section: { marginHorizontal: 20, marginTop: 28, gap: 10 },
  label: { fontFamily: F.s, fontSize: 14, color: D.sub },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  hint: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.faint },
  error: { fontFamily: F.r, fontSize: 14, color: D.redText },
});
