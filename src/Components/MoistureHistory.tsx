import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { fetchHistory } from "../services/history";
import { fetchWaterings, markWatered } from "../services/waterings";
import type { HistoryReading } from "../services/history";
import { D, F, R, SHADOW } from "./dashTheme";

type Point = { t: number; v: number }; // t = time in ms, v = moisture %

const RANGES = [
  { days: 1, label: "24h" },
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
];

const MAX_POINTS = 200; // readings are averaged into at most this many points
const WATER_JUMP = 10; // a rise of this many percentage points counts as watering
const LOOKBACK_MS = 2 * 60 * 60 * 1000;
const MIN_GAP_MS = 6 * 60 * 60 * 1000; // two waterings are at least this far apart

const HEIGHT = 160;
const PAD = { l: 36, r: 10, t: 10, b: 24 };

function parseTime(s: string): number {
  // Java sends up to 9 fractional digits; JavaScript only reads 3.
  return new Date(s.replace(/(\.\d{3})\d+/, "$1")).getTime();
}

function toPoints(readings: HistoryReading[]): Point[] {
  const out: Point[] = [];
  for (const r of readings) {
    const t = parseTime(r.timestamp);
    if (r.moisturePercent == null || Number.isNaN(t)) continue;
    out.push({ t, v: r.moisturePercent });
  }
  return out.sort((a, b) => a.t - b.t);
}

// Averages neighbouring readings so a month of data still draws quickly.
function bucket(points: Point[], max: number): Point[] {
  if (points.length <= max) return points;
  const size = Math.ceil(points.length / max);
  const out: Point[] = [];
  for (let i = 0; i < points.length; i += size) {
    const group = points.slice(i, i + size);
    out.push({
      t: group.reduce((a, p) => a + p.t, 0) / group.length,
      v: group.reduce((a, p) => a + p.v, 0) / group.length,
    });
  }
  return out;
}

// A watering shows up as soil moisture jumping up. There is no watering log, so we infer it.
function findWaterings(pts: Point[]): Point[] {
  const out: Point[] = [];
  let lastT = -Infinity;
  for (let i = 1; i < pts.length; i++) {
    let low = pts[i].v;
    for (let j = i - 1; j >= 0; j--) {
      if (j !== i - 1 && pts[i].t - pts[j].t > LOOKBACK_MS) break;
      low = Math.min(low, pts[j].v);
    }
    if (pts[i].v - low >= WATER_JUMP && pts[i].t - lastT >= MIN_GAP_MS) {
      out.push(pts[i]);
      lastT = pts[i].t;
    }
  }
  return out;
}

const fmtDay = (t: number) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fmtHour = (t: number) =>
  new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

const fmtFull = (t: number) =>
  new Date(t).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

type Props = {
  vesselId: string; // the backend id (serverId)
  idealMin?: number; // optional ideal moisture range, drawn as a green band
  idealMax?: number;
  onWatered?: () => void; // notifies sibling cards (e.g. NEXT WATERING) when a watering is logged
};

export default function MoistureHistory({ vesselId, idealMin, idealMax, onWatered }: Props) {
  const [days, setDays] = useState(7);
  const [readings, setReadings] = useState<HistoryReading[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0); // bump to retry
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState<number | null>(null); // index of the touched point
  const [real, setReal] = useState<number[]>([]); // times of waterings people logged
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSel(null);
    // A problem here must not break the graph, so it just shows no logged waterings.
    fetchWaterings(vesselId, days)
      .then((w) => {
        if (!cancelled)
          setReal(w.map((e) => parseTime(e.wateredAt)).filter((t) => !Number.isNaN(t)));
      })
      .catch(() => {
        if (!cancelled) setReal([]);
      });
    fetchHistory(vesselId, days)
      .then((r) => {
        if (!cancelled) setReadings(r);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Could not load the history");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [vesselId, days, tick]);

  const data = useMemo(() => {
    const raw = toPoints(readings ?? []);
    if (raw.length === 0 && real.length === 0) return null;
    const pts = bucket(raw, MAX_POINTS);
    let lo = raw.length ? raw[0].v : (idealMin ?? 0);
    let hi = raw.length ? raw[0].v : (idealMax ?? 100);
    for (const p of raw) {
      if (p.v < lo) lo = p.v;
      if (p.v > hi) hi = p.v;
    }
    return {
      pts,
      waterings: findWaterings(pts).filter(
        (w) => !real.some((r) => Math.abs(r - w.t) <= 12 * 60 * 60 * 1000),
      ),
      lo,
      hi,
      now: raw.length ? raw[raw.length - 1].v : null,
      first: raw.length ? Math.min(raw[0].t, ...real) : Math.min(Date.now() - days * 86400000, ...real),
      last: raw.length ? Math.max(raw[raw.length - 1].t, ...real) : Math.max(Date.now(), ...real),
      lastReading: raw.length ? raw[raw.length - 1].t : null,
    };
  }, [readings, real, days, idealMin, idealMax]);

  const logWatering = async () => {
    setSaving(true);
    setMsg(null);
    try {
      await markWatered(vesselId);
      setMsg("Watering logged.");
      setTick((n) => n + 1); // reload the graph and the logged waterings
      onWatered?.();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not log the watering.");
    } finally {
      setSaving(false);
    }
  };

  const picked = sel != null && data ? data.pts[sel] : undefined;

  // Selects the reading nearest to where the finger is.
  const pick = (e: GestureResponderEvent) => {
    if (!data || data.pts.length === 0 || width <= 0) return;
    const plotW = width - PAD.l - PAD.r;
    const span = data.last - data.first;
    if (span <= 0 || plotW <= 0) {
      setSel(0);
      return;
    }
    const target = data.first + ((e.nativeEvent.locationX - PAD.l) / plotW) * span;
    let best = 0;
    for (let i = 1; i < data.pts.length; i++) {
      if (Math.abs(data.pts[i].t - target) < Math.abs(data.pts[best].t - target)) best = i;
    }
    setSel(best);
  };

  const chart = () => {
    if (!data || width <= 0) return null;
    const { pts, waterings, first, last } = data;

    // y axis: whole tens that fit the data (and the ideal band), at least 20 points tall
    let lo = Math.min(data.lo, idealMin ?? data.lo);
    let hi = Math.max(data.hi, idealMax ?? data.hi);
    lo = Math.max(0, Math.floor((lo - 5) / 10) * 10);
    hi = Math.min(100, Math.ceil((hi + 5) / 10) * 10);
    if (hi - lo < 20) {
      hi = Math.min(100, lo + 20);
      lo = Math.max(0, hi - 20);
    }

    const plotW = width - PAD.l - PAD.r;
    const plotH = HEIGHT - PAD.t - PAD.b;
    const span = last - first;
    const x = (t: number) =>
      span > 0 ? PAD.l + ((t - first) / span) * plotW : PAD.l + plotW / 2;
    const y = (v: number) => PAD.t + ((hi - v) / (hi - lo)) * plotH;

    const line = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`)
      .join(" ");
    const base = PAD.t + plotH;
    const area = pts.length === 0 ? "" : `${line} L${x(pts[pts.length - 1].t).toFixed(1)} ${base} L${x(pts[0].t).toFixed(1)} ${base} Z`;

    const yTicks = [lo, Math.round((lo + hi) / 2), hi];
    const xTicks =
      span > 0 ? [0, 1 / 3, 2 / 3, 1].map((f) => first + f * span) : [first];
    const label = days <= 1 ? fmtHour : fmtDay;

    return (
      <Svg width={width} height={HEIGHT}>
        {idealMin != null && idealMax != null ? (
          <Rect
            x={PAD.l}
            y={y(Math.min(idealMax, hi))}
            width={plotW}
            height={Math.max(0, y(Math.max(idealMin, lo)) - y(Math.min(idealMax, hi)))}
            fill={D.green}
            opacity={0.14}
          />
        ) : null}

        {yTicks.map((v) => (
          <Line
            key={`g${v}`}
            x1={PAD.l}
            x2={PAD.l + plotW}
            y1={y(v)}
            y2={y(v)}
            stroke={D.faint}
            strokeWidth={0.5}
            opacity={0.6}
          />
        ))}
        {yTicks.map((v) => (
          <SvgText
            key={`y${v}`}
            x={PAD.l - 6}
            y={y(v) + 3.5}
            fontSize={10}
            fontFamily={F.r}
            fill={D.sub}
            textAnchor="end"
          >
            {`${v}%`}
          </SvgText>
        ))}
        {xTicks.map((t, i) => (
          <SvgText
            key={`x${i}`}
            x={x(t)}
            y={HEIGHT - 6}
            fontSize={10}
            fontFamily={F.r}
            fill={D.sub}
            textAnchor={
              xTicks.length === 1 ? "middle" : i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"
            }
          >
            {label(t)}
          </SvgText>
        ))}

        {real.map((r) => (
          <Line
            key={`r${r}`}
            x1={x(r)}
            x2={x(r)}
            y1={PAD.t}
            y2={base}
            stroke={D.green}
            strokeWidth={1.5}
            opacity={0.9}
          />
        ))}
        {real.map((r) => (
          <Circle
            key={`rc${r}`}
            cx={x(r)}
            cy={base}
            r={4}
            fill={D.green}
            stroke={D.card}
            strokeWidth={1.5}
          />
        ))}

        {waterings.map((w) => (
          <Line
            key={`w${w.t}`}
            x1={x(w.t)}
            x2={x(w.t)}
            y1={PAD.t}
            y2={base}
            stroke={D.water}
            strokeWidth={1}
            strokeDasharray="3 4"
            opacity={0.55}
          />
        ))}

        {pts.length > 1 ? (
          <>
            <Path d={area} fill={D.water} opacity={0.12} />
            <Path
              d={line}
              fill="none"
              stroke={D.water}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        ) : null}

        {waterings.map((w) => (
          <Circle
            key={`d${w.t}`}
            cx={x(w.t)}
            cy={y(w.v)}
            r={3.5}
            fill={D.water}
            stroke={D.card}
            strokeWidth={1.5}
          />
        ))}
        {pts.length === 1 ? (
          <Circle cx={x(pts[0].t)} cy={y(pts[0].v)} r={4} fill={D.water} />
        ) : null}
        {sel != null && pts[sel] ? (
          <>
            <Line
              x1={x(pts[sel].t)}
              x2={x(pts[sel].t)}
              y1={PAD.t}
              y2={base}
              stroke={D.ink}
              strokeWidth={1}
              opacity={0.5}
            />
            <Circle
              cx={x(pts[sel].t)}
              cy={y(pts[sel].v)}
              r={5}
              fill={D.ink}
              stroke={D.water}
              strokeWidth={2}
            />
          </>
        ) : null}
      </Svg>
    );
  };

  const rangeText = data
    ? fmtDay(data.first) === fmtDay(data.last)
      ? fmtDay(data.first)
      : `${fmtDay(data.first)} – ${fmtDay(data.last)}`
    : "";

  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.headLeft}>
          <Ionicons name="analytics-outline" size={15} color={D.water} />
          <Text style={s.label} numberOfLines={1}>
            MOISTURE HISTORY
          </Text>
        </View>
        <View style={s.ranges}>
          {RANGES.map((r) => {
            const active = r.days === days;
            return (
              <Pressable
                key={r.days}
                onPress={() => setDays(r.days)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Show the last ${r.label}`}
                style={[s.range, active && s.rangeActive]}
              >
                <Text style={[s.rangeText, active && s.rangeTextActive]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading && !data ? (
        <ActivityIndicator style={{ marginVertical: 40 }} color={D.sub} />
      ) : error ? (
        <View style={s.center}>
          <Text style={s.sub}>{error}</Text>
          <Pressable
            onPress={() => setTick((n) => n + 1)}
            accessibilityRole="button"
            style={s.retry}
          >
            <Text style={s.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : !data ? (
        <Text style={[s.sub, { marginVertical: 28, textAlign: "center" }]}>
          No sensor readings yet. The graph fills in once this plant's sensor sends data.
        </Text>
      ) : (
        <>
          <View style={s.readRow}>
            {picked ? (
              <>
                <Text style={s.readText}>{`${Math.round(picked.v)}% · ${fmtFull(picked.t)}`}</Text>
                <Pressable
                  onPress={() => setSel(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear selection"
                >
                  <Text style={s.clear}>Clear</Text>
                </Pressable>
              </>
            ) : (
              <Text style={s.range2} numberOfLines={1}>
                {rangeText}
                {data.lastReading != null && data.lastReading < Date.now() - days * 86400000 ? " · older readings, none in this range" : ""}
              </Text>
            )}
          </View>
          <View
            style={{ opacity: loading ? 0.5 : 1 }}
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onResponderGrant={pick}
            onResponderMove={pick}
          >
            {chart()}
          </View>

          <View style={s.stats}>
            <Stat label="Now" value={data.now != null ? `${Math.round(data.now)}%` : "—"} />
            <Stat label="Lowest" value={data.pts.length ? `${Math.round(data.lo)}%` : "—"} />
            <Stat label="Highest" value={data.pts.length ? `${Math.round(data.hi)}%` : "—"} />
            <Stat label="Watered" value={`${data.waterings.length + real.length}×`} />
          </View>

          {data.pts.length === 0 ? (
            <Text style={s.note}>No sensor readings yet. The moisture line starts once this plant's sensor sends data.</Text>
          ) : null}

          {real.length > 0 ? (
            <Text style={s.note}>Solid green lines are waterings you logged.</Text>
          ) : null}

          {data.waterings.length > 0 || (idealMin != null && idealMax != null) ? (
            <Text style={s.note}>
              {data.waterings.length > 0
                ? "Dashed lines mark when moisture jumped, which is likely a watering."
                : ""}
              {data.waterings.length > 0 && idealMin != null && idealMax != null ? " " : ""}
              {idealMin != null && idealMax != null
                ? "The green band is this plant's ideal range."
                : ""}
            </Text>
          ) : null}
        </>
      )}

      <Pressable
        onPress={logWatering}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel="Mark this plant as watered"
        style={({ pressed }) => [s.waterBtn, (pressed || saving) && { opacity: 0.7 }]}
      >
        {saving ? (
          <ActivityIndicator size="small" color={D.onPrimary} />
        ) : (
          <Ionicons name="water" size={16} color={D.onPrimary} />
        )}
        <Text style={s.waterBtnText}>{saving ? "Saving…" : "Mark as watered"}</Text>
      </Pressable>
      {msg ? <Text style={[s.note, { textAlign: "center" }]}>{msg}</Text> : null}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    backgroundColor: D.card,
    borderRadius: R.card,
    ...SHADOW,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 28,
    gap: 8,
  },
  headLeft: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  label: { fontFamily: F.s, fontSize: 11, letterSpacing: 0.9, color: D.sub },
  ranges: { flexDirection: "row", gap: 4 },
  range: {
    minWidth: 40,
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  rangeActive: { backgroundColor: D.primary },
  rangeText: { fontFamily: F.s, fontSize: 12.5, color: D.sub },
  rangeTextActive: { color: D.onPrimary },
  range2: { fontFamily: F.r, fontSize: 13, color: D.sub, flexShrink: 1 },
  readRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 22,
    marginTop: 8,
    marginBottom: 6,
  },
  readText: { fontFamily: F.s, fontSize: 13, color: D.ink },
  clear: { fontFamily: F.s, fontSize: 12.5, color: D.primary },
  waterBtn: {
    marginTop: 14,
    minHeight: 44,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  waterBtnText: { fontFamily: F.d, fontSize: 14, color: D.onPrimary },
  sub: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.sub },
  center: { alignItems: "center", paddingVertical: 24, gap: 12 },
  retry: {
    minHeight: 40,
    paddingHorizontal: 20,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: { fontFamily: F.d, fontSize: 14, color: D.onPrimary },
  stats: { flexDirection: "row", marginTop: 12 },
  stat: { flex: 1 },
  statValue: { fontFamily: F.d, fontSize: 18, color: D.ink },
  statLabel: { fontFamily: F.r, fontSize: 12, color: D.sub, marginTop: 2 },
  note: { fontFamily: F.r, fontSize: 12, lineHeight: 17, color: D.sub, marginTop: 12 },
});
