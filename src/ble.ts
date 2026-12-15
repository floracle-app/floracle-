// Bluetooth (BLE) pairing with the Floracle sensor boards.
// The UUIDs and the protocol must match vessel-sensor-pairing.ino and
// zone-sensor-pairing.ino in the arduino-sketches repo.
import { Buffer } from "buffer";
import { PermissionsAndroid, Platform } from "react-native";
import type { BleManager } from "react-native-ble-plx";
import { normalizeApiUrl } from "./config";

// Mock devices for UI work without hardware. Always on for web, where
// react-native-ble-plx does not run. Set to true on a phone to skip real boards.
export const USE_MOCK_BLE = Platform.OS === "web";

export const SERVICE_UUID = "6f1a0001-5d0c-4c1e-9a52-3c6f1b7a0001";
const SSID_UUID = "6f1a0002-5d0c-4c1e-9a52-3c6f1b7a0001";
const PASS_UUID = "6f1a0003-5d0c-4c1e-9a52-3c6f1b7a0001";
const COMMAND_UUID = "6f1a0004-5d0c-4c1e-9a52-3c6f1b7a0001";
const STATUS_UUID = "6f1a0005-5d0c-4c1e-9a52-3c6f1b7a0001";
const USER_UUID = "6f1a0006-5d0c-4c1e-9a52-3c6f1b7a0001";
const DEVICE_ID_UUID = "6f1a0007-5d0c-4c1e-9a52-3c6f1b7a0001";
const DEVICE_TYPE_UUID = "6f1a0008-5d0c-4c1e-9a52-3c6f1b7a0001";
const API_URL_UUID = "6f1a0009-5d0c-4c1e-9a52-3c6f1b7a0001";
const INTERVAL_UUID = "6f1a000a-5d0c-4c1e-9a52-3c6f1b7a0001";
const READINGS_UUID = "6f1a000d-5d0c-4c1e-9a52-3c6f1b7a0001";
const CALIBRATION_UUID ="6f1a000b-5d0c-4c1e-9a52-3c6f1b7a0001";
const RAW_SOIL_UUID = "6f1a000c-5d0c-4c1e-9a52-3c6f1b7a0001";
const NETWORKS_UUID = "6f1a000e-5d0c-4c1e-9a52-3c6f1b7a0001";

const CMD_CONNECT = 1;
const CMD_DISCONNECT = 2;
const CMD_FORGET = 3;
const CMD_SCAN = 4;

export type SensorKind = "vessel" | "zone";

// How often a sensor sends a reading. The board accepts this range (in seconds) and ignores
// anything else. The backend marks a sensor offline after 6 hours, so the maximum stays far below.
export const MIN_INTERVAL_S = 5;
export const MAX_INTERVAL_S = 3600;
export const INTERVAL_OPTIONS = [5, 30, 60, 300, 900, 3600];

// 5 -> "5 sec", 60 -> "1 min", 300 -> "5 min", 3600 -> "1 hour"
export function formatInterval(seconds: number): string {
  if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600} hour`;
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
  return `${seconds} sec`;
}

// Raw soil sensor readings (12-bit) the board treats as 0% and 100% moisture. The board
// rejects a calibration unless dry is above wet by at least MIN_CALIBRATION_SPAN.
export type Calibration = { dry: number; wet: number };
export const MAX_RAW = 4095;
export const MIN_CALIBRATION_SPAN = 200;

// A board seen while scanning. The kind comes from the advertised name.
export type FoundDevice = {
  id: string;
  name: string;
  kind: SensorKind;
  rssi: number | null;
};

export type BleDevice = { id: string; name: string | null };

// What a connected board reports about itself.
export type DeviceInfo = {
  sensorId: string; // MAC address, the same value the board sends as "sensorId" in readings
  kind: SensorKind;
};

export type Subscription = { remove: () => void };

// A Wi-Fi network the board can see. Boards only see 2.4 GHz networks.
export type WifiSecurity = "open" | "password" | "enterprise";
export type WifiNetwork = { ssid: string; rssi: number; security: WifiSecurity };

// Signal strength as 1 to 3 bars.
export function signalBars(rssi: number): 1 | 2 | 3 {
  if (rssi >= -60) return 3;
  if (rssi >= -72) return 2;
  return 1;
}

const NAME_PREFIX: Record<SensorKind, string> = {
  vessel: "Floracle-Vessel-",
  zone: "Floracle-Zone-",
};

function kindFromName(name: string | null | undefined): SensorKind | null {
  if (!name) return null;
  if (name.startsWith(NAME_PREFIX.vessel)) return "vessel";
  if (name.startsWith(NAME_PREFIX.zone)) return "zone";
  return null;
}

// Permissions

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return true; // iOS asks when Bluetooth is first used
  const p = PermissionsAndroid.PERMISSIONS;
  const wanted =
    Number(Platform.Version) >= 31
      ? [p.BLUETOOTH_SCAN, p.BLUETOOTH_CONNECT, p.ACCESS_FINE_LOCATION]
      : [p.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(wanted);
  return Object.values(result).every(
    (r) => r === PermissionsAndroid.RESULTS.GRANTED,
  );
}

// Mock implementation

const MOCK_DEVICES: FoundDevice[] = [
  { id: "mock-vessel", name: "Floracle-Vessel-13AC", kind: "vessel", rssi: -52 },
  { id: "mock-zone", name: "Floracle-Zone-7F20", kind: "zone", rssi: -64 },
];
const MOCK_INFO: Record<string, DeviceInfo> = {
  "mock-vessel": { sensorId: "AA:BB:CC:00:13:AC", kind: "vessel" },
  "mock-zone": { sensorId: "AA:BB:CC:00:7F:20", kind: "zone" },
};
let mockTimers: ReturnType<typeof setTimeout>[] = [];
const mockIntervals = new Map<string, number>();
const mockCalibrations = new Map<string, Calibration>();
const mockReadingsEnabled = new Map<string, boolean>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function mockStartScan(onDevices: (d: FoundDevice[]) => void): void {
  mockStopScan();
  MOCK_DEVICES.forEach((_, i) => {
    mockTimers.push(
      setTimeout(() => onDevices(MOCK_DEVICES.slice(0, i + 1)), 1200 * (i + 1)),
    );
  });
}

function mockStopScan(): void {
  mockTimers.forEach(clearTimeout);
  mockTimers = [];
}

function mockWatchStatus(
  onStatus: (status: string) => void,
): Subscription {
  onStatus("idle");
  const timers = [
    setTimeout(() => onStatus("connecting"), 800),
    setTimeout(() => onStatus("connected 192.168.1.42"), 3000),
  ];
  return { remove: () => timers.forEach(clearTimeout) };
}

const MOCK_NETWORKS: WifiNetwork[] = [
  { ssid: "Greenhouse", rssi: -48, security: "password" },
  { ssid: "Floracle Guest", rssi: -63, security: "open" },
  { ssid: "Campus-Secure", rssi: -70, security: "enterprise" },
  { ssid: "Neighbour 2.4G", rssi: -81, security: "password" },
];

// A raw reading that drifts around 2500, so the calibration screen can be tried without hardware.
function mockWatchRawSoil(onRaw: (raw: number) => void): Subscription {
  const timer = setInterval(() => onRaw(Math.round(2500 + (Math.random() - 0.5) * 20)), 500);
  return { remove: () => clearInterval(timer) };
}

// Real implementation (react-native-ble-plx)

let manager: BleManager | null = null;
function getManager(): BleManager {
  if (!manager) {
    const { BleManager: Manager } = require("react-native-ble-plx");
    manager = new Manager() as BleManager;
  }
  return manager;
}

const encode = (s: string) => Buffer.from(s, "utf8").toString("base64");
const decode = (b64: string | null) =>
  b64 ? Buffer.from(b64, "base64").toString("utf8") : "";
const command = (n: number) => Buffer.from([n]).toString("base64");

function stateMessage(state: string): string {
  switch (state) {
    case "PoweredOff":
      return "Bluetooth is turned off. Turn it on and try again.";
    case "Unauthorized":
      return "Bluetooth permission is denied. Allow it in Settings.";
    case "Unsupported":
      return "This device does not support Bluetooth LE.";
    default:
      return "Bluetooth is not ready. Try again.";
  }
}

// Scanning right after the manager is created fails on iOS, so wait until Bluetooth is on.
function whenPoweredOn(timeoutMs = 6000): Promise<void> {
  const mgr = getManager();
  return new Promise((resolve, reject) => {
    let last = "Unknown";
    let sub: Subscription | undefined;
    const timer = setTimeout(() => {
      sub?.remove();
      reject(new Error(stateMessage(last)));
    }, timeoutMs);
    sub = mgr.onStateChange((state) => {
      last = state;
      if (state === "PoweredOn") {
        clearTimeout(timer);
        sub?.remove();
        resolve();
      }
    }, true);
  });
}

// Bumped by stopScan() so a scan that is still waiting for Bluetooth can tell it was cancelled.
let scanToken = 0;

function realStartScan(
  onDevices: (d: FoundDevice[]) => void,
  onError: (message: string) => void,
): void {
  const token = ++scanToken;
  const found = new Map<string, FoundDevice>();
  whenPoweredOn()
    .then(() => {
      if (token !== scanToken) return;
      getManager().startDeviceScan(
        [SERVICE_UUID],
        { allowDuplicates: false },
        (error, device) => {
          if (error) {
            onError(error.message);
            return;
          }
          const name = device?.localName ?? device?.name;
          const kind = kindFromName(name);
          if (!device || !name || !kind) return; // not one of ours (or old firmware)
          found.set(device.id, { id: device.id, name, kind, rssi: device.rssi });
          onDevices([...found.values()].sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999)));
        },
      );
    })
    .catch((e) => {
      if (token === scanToken) onError(e.message);
    });
}

function realStopScan(): void {
  scanToken++;
  getManager().stopDeviceScan();
}

const read = async (device: BleDevice, uuid: string) =>
  decode(
    (await getManager().readCharacteristicForDevice(device.id, SERVICE_UUID, uuid)).value,
  );

const write = (device: BleDevice, uuid: string, b64: string) =>
  getManager().writeCharacteristicWithResponseForDevice(device.id, SERVICE_UUID, uuid, b64);

// Public API (switches on USE_MOCK_BLE)

// Lists nearby boards as they are found. Call stopScan() when done.
export function startScan(
  onDevices: (devices: FoundDevice[]) => void,
  onError: (message: string) => void,
): void {
  USE_MOCK_BLE ? mockStartScan(onDevices) : realStartScan(onDevices, onError);
}

export function stopScan(): void {
  USE_MOCK_BLE ? mockStopScan() : realStopScan();
}

export async function connect(found: { id: string; name: string | null }): Promise<BleDevice> {
  if (USE_MOCK_BLE) {
    await wait(500);
    return { id: found.id, name: found.name };
  }
  // The default 23-byte MTU is too small for a long Wi-Fi name, password or backend URL.
  const raw = await getManager().connectToDevice(found.id, {
    requestMTU: 185,
    timeout: 10000,
  });
  await raw.discoverAllServicesAndCharacteristics();
  return { id: raw.id, name: raw.name };
}

export async function disconnect(device: BleDevice): Promise<void> {
  if (USE_MOCK_BLE) return;
  await getManager().cancelDeviceConnection(device.id).catch(() => {});
}

// Reads the board's sensor ID and type. Throws if the firmware is too old to report them.
export async function readDeviceInfo(device: BleDevice): Promise<DeviceInfo> {
  if (USE_MOCK_BLE) {
    await wait(300);
    return MOCK_INFO[device.id];
  }
  let sensorId: string;
  let kind: string;
  try {
    sensorId = (await read(device, DEVICE_ID_UUID)).toUpperCase();
    kind = await read(device, DEVICE_TYPE_UUID);
  } catch {
    throw new Error("This sensor did not report its ID. Update its firmware.");
  }
  if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(sensorId) || (kind !== "vessel" && kind !== "zone")) {
    throw new Error("This sensor reported an unexpected ID. Update its firmware.");
  }
  return { sensorId, kind };
}

// Calls onStatus with "idle", "connecting", "connected <ip>" or "failed: ...".
export function watchStatus(
  device: BleDevice,
  onStatus: (status: string) => void,
): Subscription {
  if (USE_MOCK_BLE) return mockWatchStatus(onStatus);
  const mgr = getManager();
  read(device, STATUS_UUID)
    .then(onStatus)
    .catch(() => {});
  const sub = mgr.monitorCharacteristicForDevice(
    device.id,
    SERVICE_UUID,
    STATUS_UUID,
    (error, c) => {
      if (!error && c) onStatus(decode(c.value));
    },
  );
  return { remove: () => sub.remove() };
}

// Sends the backend base URL and confirms the board kept it. Returns the URL the board
// is using. Throws if the URL is invalid or the board did not accept it.
export async function sendApiUrl(device: BleDevice, url: string): Promise<string> {
  const normalized = normalizeApiUrl(url);
  if (!normalized) throw new Error("Enter a URL that starts with http:// or https://");
  if (USE_MOCK_BLE) {
    await wait(300);
    return normalized;
  }
  await write(device, API_URL_UUID, encode(normalized));
  const accepted = await read(device, API_URL_UUID);
  if (accepted !== normalized) {
    throw new Error("The sensor did not accept the backend URL. Try again.");
  }
  return accepted;
}

// Sends the Wi-Fi settings and tells the board to connect. Watch progress with watchStatus().
export async function sendWifiCredentials(
  device: BleDevice,
  ssid: string,
  password: string,
  username = "",
): Promise<void> {
  if (USE_MOCK_BLE) {
    await wait(400);
    return;
  }
  await write(device, SSID_UUID, encode(ssid));
  // Always written so a username from an earlier attempt is cleared.
  await write(device, USER_UUID, encode(username));
  await write(device, PASS_UUID, encode(password));
  await write(device, COMMAND_UUID, command(CMD_CONNECT));
}

export async function sendDisconnectWifi(device: BleDevice): Promise<void> {
  if (USE_MOCK_BLE) return;
  await write(device, COMMAND_UUID, command(CMD_DISCONNECT));
}

// Erases the board's saved Wi-Fi settings and backend URL so it can be paired again.
export async function forgetDevice(device: BleDevice): Promise<void> {
  if (USE_MOCK_BLE) return;
  await write(device, COMMAND_UUID, command(CMD_FORGET));
}

// How many seconds the board waits between readings. Returns null when the board's firmware
// has no such setting, so the app can hide the control instead of failing.
export async function readSendInterval(device: BleDevice): Promise<number | null> {
  if (USE_MOCK_BLE) {
    await wait(200);
    return mockIntervals.get(device.id) ?? MIN_INTERVAL_S;
  }
  try {
    const seconds = parseInt(await read(device, INTERVAL_UUID), 10);
    return Number.isFinite(seconds) ? seconds : null;
  } catch {
    return null;
  }
}

// Changes how often the board sends readings and confirms it kept the value. Returns the
// interval the board is using. Throws if the value is out of range or the board did not accept it.
export async function setSendInterval(device: BleDevice, seconds: number): Promise<number> {
  if (!Number.isInteger(seconds) || seconds < MIN_INTERVAL_S || seconds > MAX_INTERVAL_S) {
    throw new Error(`Choose between ${formatInterval(MIN_INTERVAL_S)} and ${formatInterval(MAX_INTERVAL_S)}.`);
  }
  if (USE_MOCK_BLE) {
    await wait(300);
    mockIntervals.set(device.id, seconds);
    return seconds;
  }
  await write(device, INTERVAL_UUID, encode(String(seconds)));
  const accepted = parseInt(await read(device, INTERVAL_UUID), 10);
  if (accepted !== seconds) {
    throw new Error("The sensor did not accept that interval. Try again.");
  }
  return accepted;
}

// Whether the board is sending readings. Returns null when the board's firmware has no such
// setting, so the app can hide the control instead of failing.
export async function readReadingsEnabled(device: BleDevice): Promise<boolean | null> {
  if (USE_MOCK_BLE) {
    await wait(200);
    return mockReadingsEnabled.get(device.id) ?? true;
  }
  try {
    const value = await read(device, READINGS_UUID);
    return value === "1" ? true : value === "0" ? false : null;
  } catch {
    return null;
  }
}

// Pauses or resumes the board's readings and confirms it kept the setting. The board saves it,
// so it stays paused after a restart. Returns what the board is doing.
export async function setReadingsEnabled(device: BleDevice, enabled: boolean): Promise<boolean> {
  if (USE_MOCK_BLE) {
    await wait(300);
    mockReadingsEnabled.set(device.id, enabled);
    return enabled;
  }
  await write(device, READINGS_UUID, encode(enabled ? "1" : "0"));
  const accepted = (await read(device, READINGS_UUID)) === "1";
  if (accepted !== enabled) {
    throw new Error("The sensor did not accept that setting. Try again.");
  }
  return accepted;
}

function parseCalibration(text: string): Calibration | null {
  const [dry, wet] = text.split(",").map((n) => parseInt(n, 10));
  return Number.isFinite(dry) && Number.isFinite(wet) ? { dry, wet } : null;
}

// The dry and wet readings a soil sensor uses to turn its raw reading into a percentage.
// Returns null when the board's firmware has no such setting, so the app can hide the control.
export async function readCalibration(device: BleDevice): Promise<Calibration | null> {
  if (USE_MOCK_BLE) {
    await wait(200);
    return mockCalibrations.get(device.id) ?? { dry: 2650, wet: 925 };
  }
  try {
    return parseCalibration(await read(device, CALIBRATION_UUID));
  } catch {
    return null;
  }
}

// Saves a calibration on the board and confirms it kept the values. Returns what the board
// is using. Throws if the values are out of range or the board did not accept them.
export async function setCalibration(device: BleDevice, c: Calibration): Promise<Calibration> {
  const valid =
    Number.isInteger(c.dry) &&
    Number.isInteger(c.wet) &&
    c.wet >= 0 &&
    c.dry <= MAX_RAW &&
    c.dry - c.wet >= MIN_CALIBRATION_SPAN;
  if (!valid) {
    throw new Error("The dry reading must be clearly higher than the wet reading. Try the steps again.");
  }
  if (USE_MOCK_BLE) {
    await wait(300);
    mockCalibrations.set(device.id, c);
    return c;
  }
  await write(device, CALIBRATION_UUID, encode(`${c.dry},${c.wet}`));
  const accepted = parseCalibration(await read(device, CALIBRATION_UUID));
  if (!accepted || accepted.dry !== c.dry || accepted.wet !== c.wet) {
    throw new Error("The sensor did not accept the calibration. Try again.");
  }
  return accepted;
}

// Calls onRaw with the soil sensor's raw reading about twice a second.
export function watchRawSoil(device: BleDevice, onRaw: (raw: number) => void): Subscription {
  if (USE_MOCK_BLE) return mockWatchRawSoil(onRaw);
  const emit = (text: string) => {
    const raw = parseInt(text, 10);
    if (Number.isFinite(raw)) onRaw(raw);
  };
  read(device, RAW_SOIL_UUID)
    .then(emit)
    .catch(() => {});
  const sub = getManager().monitorCharacteristicForDevice(
    device.id,
    SERVICE_UUID,
    RAW_SOIL_UUID,
    (error, c) => {
      if (!error && c) emit(decode(c.value));
    },
  );
  return { remove: () => sub.remove() };
}


const SECURITY_CODES: Record<string, WifiSecurity> = { o: "open", p: "password", e: "enterprise" };

// Parses the NETWORKS characteristic: a state line, then "<rssi>,<o|p|e>,<name>" per network.
// The name is last and may itself contain commas.
function parseNetworks(text: string): { state: string; networks: WifiNetwork[] } {
  const [state = "", ...lines] = text.split("\n");
  const networks: WifiNetwork[] = [];
  for (const line of lines) {
    const first = line.indexOf(",");
    const second = line.indexOf(",", first + 1);
    if (first < 0 || second < 0) continue;
    const rssi = parseInt(line.slice(0, first), 10);
    const security = SECURITY_CODES[line.slice(first + 1, second)];
    const ssid = line.slice(second + 1);
    if (Number.isFinite(rssi) && security && ssid) networks.push({ ssid, rssi, security });
  }
  return { state: state.trim(), networks };
}

// Asks the board to scan for Wi-Fi and returns what it found, strongest first. Returns null when
// the board's firmware cannot scan, so the app can fall back to typing the network name.
// Throws if the scan fails or takes too long.
export async function scanWifiNetworks(
  device: BleDevice,
  timeoutMs = 20000,
): Promise<WifiNetwork[] | null> {
  if (USE_MOCK_BLE) {
    await wait(1500);
    return MOCK_NETWORKS;
  }
  try {
    await read(device, NETWORKS_UUID);
  } catch {
    return null; // older firmware without the NETWORKS characteristic
  }
  await write(device, COMMAND_UUID, command(CMD_SCAN));
  const deadline = Date.now() + timeoutMs;
  // The board marks the list "scanning" before it handles the next request, so a stale list is never read.
  while (Date.now() < deadline) {
    await wait(700);
    const { state, networks } = parseNetworks(await read(device, NETWORKS_UUID));
    if (state === "done") return networks;
    if (state !== "scanning") {
      throw new Error("The sensor could not scan for Wi-Fi. Try again.");
    }
  }
  throw new Error("The Wi-Fi scan took too long. Try again.");
}

// Finds the board with this sensor ID, connects to it, and checks its ID. The board advertises
// as "Floracle-Vessel-XXXX" or "Floracle-Zone-XXXX", where XXXX is the last 4 hex digits of its
// ID, so a sensor the app already knows can be reached without the user picking it from a list.
// Set cancel.current to true to abandon the attempt, for example when leaving the screen.
export async function connectToSensor(
  sensorId: string,
  kind: SensorKind,
  cancel?: { current: boolean },
  timeoutMs = 15000,
): Promise<BleDevice> {
  const wanted = NAME_PREFIX[kind] + sensorId.replace(/:/g, "").slice(-4).toUpperCase();
  const found = await new Promise<FoundDevice>((resolve, reject) => {
    const timer = setTimeout(() => {
      stopScan();
      reject(new Error("Could not find this sensor. Make sure it is powered on and near your phone."));
    }, timeoutMs);
    startScan(
      (devices) => {
        const hit = devices.find((d) => d.name === wanted);
        if (!hit) return;
        clearTimeout(timer);
        stopScan();
        resolve(hit);
      },
      (message) => {
        clearTimeout(timer);
        stopScan();
        reject(new Error(message));
      },
    );
  });
  if (cancel?.current) throw new Error("Cancelled");
  const device = await connect(found);
  try {
    if (cancel?.current) throw new Error("Cancelled");
    const info = await readDeviceInfo(device);
    if (info.sensorId !== sensorId.toUpperCase()) {
      throw new Error("Found a different sensor with a similar name. Move the other one away and try again.");
    }
  } catch (e) {
    await disconnect(device);
    throw e;
  }
  return device;
}
