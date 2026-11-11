import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import {
  BleDevice,
  Calibration,
  MIN_CALIBRATION_SPAN,
  readCalibration,
  setCalibration,
  watchRawSoil,
} from "../ble";
import { D, F, R } from "./dashTheme";

// Soil moisture calibration. The sensor turns its raw reading into a percentage using a dry and
// a wet reading, and every probe differs a little. Two steps measure those on this probe: dry
// (in air), then wet (in water). Uses the connection the sensor screen already holds, because
// a board accepts only one phone at a time.

const CAPTURE_MS = 3000;
const MIN_SAMPLES = 3;
const MAX_SPREAD = 80; // readings further apart than this mean the probe was still moving

type Step = "idle" | "dry" | "wet" | "saving";

const STEPS: Record<"dry" | "wet", { title: string; body: string }> = {
  dry: {
    title: "Step 1 of 2: dry",
    body: "Wipe the probe dry and hold it in the air, away from anything. Tap Capture when the number settles.",
  },
  wet: {
    title: "Step 2 of 2: wet",
    body: "Put the probe in a glass of water up to the line on the probe, without touching the sides. Tap Capture when the number settles.",
  },
};

export default function CalibrationFlow({ device }: { device: BleDevice }) {
  const [current, setCurrent] = useState<Calibration | null | undefined>(undefined);
  const [step, setStep] = useState<Step>("idle");
  const [dry, setDry] = useState<number | null>(null);
  const [raw, setRaw] = useState<number | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const samples = useRef<number[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    readCalibration(device).then((c) => {
      if (!cancelled) setCurrent(c);
    });
    return () => {
      cancelled = true;
    };
  }, [device]);

  // The live reading is only needed while a step is on screen.
  const measuring = step === "dry" || step === "wet";
  useEffect(() => {
    if (!measuring) return;
    setRaw(null);
    const sub = watchRawSoil(device, (value) => {
      setRaw(value);
      samples.current?.push(value);
    });
    return () => sub.remove();
  }, [device, measuring]);

  // Averages a few seconds of readings. Returns null (and sets an error) if they were unsteady.
  const capture = async (): Promise<number | null> => {
    samples.current = [];
    setCapturing(true);
    setError("");
    await new Promise((r) => setTimeout(r, CAPTURE_MS));
    const taken = samples.current ?? [];
    samples.current = null;
    setCapturing(false);
    if (taken.length < MIN_SAMPLES) {
      setError("No readings came in. Check the sensor is still connected and try again.");
      return null;
    }
    if (Math.max(...taken) - Math.min(...taken) > MAX_SPREAD) {
      setError("The reading was still changing. Hold the probe still and try again.");
      return null;
    }
    return Math.round(taken.reduce((a, b) => a + b, 0) / taken.length);
  };

  const start = () => {
    setError("");
    setSaved(false);
    setDry(null);
    setStep("dry");
  };

  const cancel = () => {
    setError("");
    setStep("idle");
  };

  const onCapture = async () => {
    const value = await capture();
    if (value === null) return;
    if (step === "dry") {
      setDry(value);
      setStep("wet");
      return;
    }
    if (dry === null) return;
    if (dry - value < MIN_CALIBRATION_SPAN) {
      setError("The wet reading must be well below the dry one. Make sure the probe is in the water.");
      return;
    }
    setStep("saving");
    try {
      setCurrent(await setCalibration(device, { dry, wet: value }));
      setSaved(true);
      setStep("idle");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStep("wet");
    }
  };

  if (current === undefined) return null;
  if (current === null) {
    return (
      <View style={s.section}>
        <Text style={s.label}>Soil moisture calibration</Text>
        <Text style={s.hint}>
          This sensor's software is too old to calibrate. Update it to use this setting.
        </Text>
      </View>
    );
  }

  return (
    <View style={s.section}>
      <Text style={s.label}>Soil moisture calibration</Text>

      {step === "idle" && (
        <>
          <Text style={s.hint}>
            Dry reading {current.dry}, wet reading {current.wet}. Calibrate if the moisture
            percentage looks off, for example stuck near 0% or 100%.
          </Text>
          {saved && <Text style={s.ok}>Calibration saved on the sensor.</Text>}
          <Pressable
            onPress={start}
            accessibilityRole="button"
            style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]}
          >
            <Text style={s.btnText}>Calibrate</Text>
          </Pressable>
        </>
      )}

      {(step === "dry" || step === "wet" || step === "saving") && (
        <View style={s.card}>
          <Text style={s.cardTitle}>{STEPS[step === "dry" ? "dry" : "wet"].title}</Text>
          <Text style={s.cardSub}>{STEPS[step === "dry" ? "dry" : "wet"].body}</Text>
          <Text style={s.reading} accessibilityLabel={`Current reading ${raw ?? "not available"}`}>
            {raw ?? "..."}
          </Text>
          {dry !== null && step !== "dry" && <Text style={s.cardSub}>Dry reading saved: {dry}</Text>}
          {!!error && <Text style={s.error}>{error}</Text>}
          {capturing || step === "saving" ? (
            <ActivityIndicator color={D.primary} style={{ marginTop: 8 }} />
          ) : (
            <Pressable
              onPress={onCapture}
              disabled={raw === null}
              accessibilityRole="button"
              style={({ pressed }) => [s.btn, raw === null && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
            >
              <Text style={s.btnText}>Capture {step === "dry" ? "dry" : "wet"} reading</Text>
            </Pressable>
          )}
          {step !== "saving" && !capturing && (
            <Pressable onPress={cancel} accessibilityRole="button" style={s.link}>
              <Text style={s.linkText}>Cancel</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  section: { marginHorizontal: 20, marginTop: 28, gap: 10 },
  label: { fontFamily: F.s, fontSize: 14, color: D.sub },
  hint: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.faint },
  ok: { fontFamily: F.m, fontSize: 14, color: D.primary },
  error: { fontFamily: F.r, fontSize: 14, color: D.redText, textAlign: "center" },
  card: {
    padding: 20,
    borderRadius: R.card,
    backgroundColor: D.card,
    alignItems: "center",
    gap: 8,
  },
  cardTitle: { fontFamily: F.d, fontSize: 18, color: D.ink, textAlign: "center" },
  cardSub: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, textAlign: "center" },
  reading: { fontFamily: F.x, fontSize: 44, color: D.ink, marginVertical: 4 },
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
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontFamily: F.m, fontSize: 15, color: D.sub },
});
