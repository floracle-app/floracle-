import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  BleDevice,
  WifiNetwork,
  WifiSecurity,
  scanWifiNetworks,
  sendApiUrl,
  sendWifiCredentials,
  signalBars,
} from "../ble";
import { getApiUrl, isLocalOnlyUrl, normalizeApiUrl } from "../config";
import { D, F, R } from "./dashTheme";

// Progress of the board's Wi-Fi scan. "unsupported" means older firmware that cannot scan.
type WifiScan = "idle" | "scanning" | "done" | "failed" | "unsupported";

export type WifiForm = ReturnType<typeof useWifiForm>;

// State for giving a sensor Wi-Fi and the backend URL. Scans for networks as soon as
// `active` is true. Render the fields with <WifiFields form={...} />.
export function useWifiForm(device: BleDevice | null, active: boolean) {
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
  // The sensor the form is for now, so a scan that finishes after switching sensors is ignored.
  const deviceRef = useRef(device);
  useEffect(() => {
    deviceRef.current = device;
  }, [device]);

  const typing = manualSsid || wifiScan === "unsupported";

  // Forgets the networks and the picked network, e.g. when switching to another sensor.
  const clear = useCallback(() => {
    setNetworks([]);
    setWifiScan("idle");
    setWifiScanError("");
    setManualSsid(false);
    setSsid("");
    setSecurity(null);
  }, []);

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

  useEffect(() => {
    if (active && device && wifiScan === "idle") scanWifi();
  }, [active, device, wifiScan, scanWifi]);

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

  const needsPassword = security !== "open";
  const needsUsername = security === "enterprise";
  const ready =
    (typing ? !!ssid.trim() : !!ssid) &&
    (!needsUsername || !!username.trim()) &&
    !!normalizeApiUrl(apiUrl);

  // Sends the backend URL and Wi-Fi settings, and tells the board to connect. Throws on failure.
  const submit = useCallback(async () => {
    if (!device) return;
    await sendApiUrl(device, apiUrl);
    const open = security === "open";
    await sendWifiCredentials(
      device,
      typing ? ssid.trim() : ssid,
      open ? "" : password,
      open ? "" : username.trim(),
    );
  }, [device, apiUrl, security, typing, ssid, password, username]);

  return {
    ssid, setSsid, security, networks, wifiScan, wifiScanError, manualSsid,
    password, setPassword, showPassword, setShowPassword,
    username, setUsername, showEnterprise, setShowEnterprise,
    apiUrl, setApiUrl, typing, needsPassword, needsUsername, ready,
    clear, scanWifi, chooseNetwork, clearNetwork, typeNetwork, submit,
  };
}

// Network picker, password and username fields, and backend URL. `children` go at the end.
export function WifiFields({ form: f, children }: { form: WifiForm; children?: ReactNode }) {
  return (
    <View style={s.fields}>
      <View style={s.fieldRow}>
        <Text style={s.fieldLabel}>Wi-Fi network</Text>
        {!f.typing && !f.ssid && (
          <Pressable
            onPress={f.scanWifi}
            disabled={f.wifiScan === "scanning"}
            hitSlop={8}
            accessibilityLabel="Scan for Wi-Fi networks again"
          >
            <Text style={[s.toggle, f.wifiScan === "scanning" && { color: D.faint }]}>
              {f.wifiScan === "scanning" ? "Scanning..." : "Refresh"}
            </Text>
          </Pressable>
        )}
        {(f.typing && f.wifiScan !== "unsupported") || (!f.typing && !!f.ssid) ? (
          <Pressable onPress={f.clearNetwork} hitSlop={8}>
            <Text style={s.toggle}>{f.typing ? "Show networks" : "Change"}</Text>
          </Pressable>
        ) : null}
      </View>

      {f.typing ? (
        <>
          <TextInput
            style={s.input}
            value={f.ssid}
            onChangeText={f.setSsid}
            placeholder="Network name"
            placeholderTextColor={D.faint}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={f.manualSsid}
          />
          <Text style={s.hint}>Sensors only work on 2.4 GHz Wi-Fi.</Text>
        </>
      ) : f.ssid ? (
        <View style={[s.networkRow, s.networkSelected]}>
          <SignalIcon rssi={f.networks.find((n) => n.ssid === f.ssid)?.rssi ?? -50} />
          <Text style={s.networkName} numberOfLines={1}>
            {f.ssid}
          </Text>
          {f.security !== "open" && <Ionicons name="lock-closed" size={14} color={D.faint} />}
        </View>
      ) : (
        <View style={s.networkList}>
          {f.wifiScan === "scanning" && f.networks.length === 0 ? (
            <View style={s.networkRow}>
              <ActivityIndicator color={D.primary} />
              <Text style={s.networkHint}>Looking for networks...</Text>
            </View>
          ) : f.wifiScan === "failed" ? (
            <View style={s.networkRow}>
              <Text style={[s.networkHint, { color: D.redText }]}>{f.wifiScanError}</Text>
            </View>
          ) : f.networks.length === 0 && f.wifiScan === "done" ? (
            <View style={s.networkRow}>
              <Text style={s.networkHint}>
                No networks found. Move the sensor closer to your router and refresh.
              </Text>
            </View>
          ) : (
            f.networks.map((n) => (
              <Pressable
                key={n.ssid}
                onPress={() => f.chooseNetwork(n)}
                style={({ pressed }) => [s.networkRow, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`${n.ssid}, ${n.security === "open" ? "open" : "secured"} network`}
              >
                <SignalIcon rssi={n.rssi} />
                <Text style={s.networkName} numberOfLines={1}>
                  {n.ssid}
                </Text>
                {n.security !== "open" && <Ionicons name="lock-closed" size={14} color={D.faint} />}
              </Pressable>
            ))
          )}
          <Pressable
            onPress={f.typeNetwork}
            style={({ pressed }) => [s.networkRow, s.networkLast, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={18} color={D.sub} />
            <Text style={[s.networkName, { color: D.sub }]}>Other network...</Text>
          </Pressable>
        </View>
      )}
      {!f.typing && !f.ssid && (
        <Text style={s.hint}>Only 2.4 GHz networks the sensor can reach are listed.</Text>
      )}

      {(f.typing || (!!f.ssid && f.needsPassword)) && (
        <>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Password</Text>
            <Pressable onPress={() => f.setShowPassword((v) => !v)} hitSlop={8}>
              <Text style={s.toggle}>{f.showPassword ? "Hide" : "Show"}</Text>
            </Pressable>
          </View>
          <TextInput
            style={s.input}
            value={f.password}
            onChangeText={f.setPassword}
            placeholder="Password"
            placeholderTextColor={D.faint}
            secureTextEntry={!f.showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={!f.typing && !f.needsUsername}
          />

          {f.typing && (
            <Pressable
              onPress={() => f.setShowEnterprise((v) => !v)}
              hitSlop={8}
              style={s.linkRow}
            >
              <Ionicons
                name={f.showEnterprise ? "chevron-down" : "chevron-forward"}
                size={16}
                color={D.sub}
              />
              <Text style={s.linkLabel}>Enterprise network (school / work)</Text>
            </Pressable>
          )}

          {(f.typing ? f.showEnterprise : f.needsUsername) && (
            <>
              <Text style={s.fieldLabel}>Username</Text>
              <TextInput
                style={s.input}
                value={f.username}
                onChangeText={f.setUsername}
                placeholder={f.typing ? "Leave blank for home Wi-Fi" : "School or work username"}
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
        value={f.apiUrl}
        onChangeText={f.setApiUrl}
        placeholder="http://192.168.1.20:8080"
        placeholderTextColor={D.faint}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <Text style={s.hint}>{"Use your computer's address on this Wi-Fi, not localhost."}</Text>

      {children}
    </View>
  );
}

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

const s = StyleSheet.create({
  fields: { gap: 6 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  linkLabel: { fontFamily: F.r, fontSize: 14, color: D.sub },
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
});
