import { thresholdOf } from '@/types/PerformanceData';
import { statusMeta } from './status';

export const BARS = 60;
const SPARK_POINTS = 120;
const MAX_HISTORY = 10_000;

export const RANGES = [
    { label: '1h', ms: 3600e3 },
    { label: '6h', ms: 6 * 3600e3 },
    { label: '24h', ms: 24 * 3600e3 },
    { label: '7d', ms: 7 * 24 * 3600e3 },
] as const;
export type RangeLabel = typeof RANGES[number]['label'];

export interface Trend {
    timestamp: string | null;
    range: RangeLabel;
    bars: (string | null)[];
    spark: number[] | null;
    metric: string | null;
    last: number | null;
    sparkTimes: number[] | null;
    availability: number | null;
    ok: number;
    total: number;
    counts: Record<string, number>;
    end: number;
    resultTimes: number[];
}

export function rangeMs(label: RangeLabel): number {
    return RANGES.find(r => r.label === label)!.ms;
}

// Enough results to cover the range at the check's interval.
export function historySize(rangeMsValue: number, intervalSeconds: number | null | undefined): number {
    const perRange = Math.ceil(rangeMsValue / ((intervalSeconds || 60) * 1000));
    return Math.min(MAX_HISTORY, perRange + 5);
}

// BARS equal time slots over the range, oldest first; each holds its worst result.
// A result also covers the slots until the next expected run, so a range finer than the interval has no holes.
export function barsFromHistory(history: { status: string; timestamp: string }[], rangeMsValue: number, now = Date.now(), intervalSeconds?: number | null): (string | null)[] {
    const since = now - rangeMsValue;
    const slot = rangeMsValue / BARS;
    const reach = (intervalSeconds || 0) * 1500;
    const bars: (string | null)[] = Array(BARS).fill(null);
    const results = history.map(e => ({ t: Date.parse(e.timestamp), status: e.status })).filter(e => e.t <= now).sort((a, b) => a.t - b.t);
    let j = 0;
    let previous: { t: number; status: string } | null = null;
    for (let i = 0; i < BARS; i++) {
        const from = since + i * slot, to = from + slot;
        while (j < results.length && results[j]!.t < from) previous = results[j++]!;
        let worst: string | null = null;
        while (j < results.length && results[j]!.t < to) {
            const r = results[j++]!;
            if (worst === null || statusMeta(r.status).rank < statusMeta(worst).rank) worst = r.status;
            previous = r;
        }
        if (worst === null && previous && from - previous.t < reach) worst = previous.status;
        bars[i] = worst;
    }
    return bars;
}

// OK results within the range; availability is null without results.
export function okCounts(history: { status: string; timestamp: string }[], rangeMsValue: number, now = Date.now()) {
    const since = now - rangeMsValue;
    const inRange = history.filter(e => { const t = Date.parse(e.timestamp); return t >= since && t <= now; });
    const ok = inRange.filter(e => e.status === 'Ok').length;
    return { ok, total: inRange.length, availability: inRange.length ? ok / inRange.length : null };
}

export function statusCounts(history: { status: string; timestamp: string }[], rangeMsValue: number, now = Date.now()): Record<string, number> {
    const since = now - rangeMsValue;
    const counts: Record<string, number> = {};
    for (const e of history) {
        const t = Date.parse(e.timestamp);
        if (t >= since && t <= now) counts[e.status] = (counts[e.status] ?? 0) + 1;
    }
    return counts;
}

export function availability(history: { status: string; timestamp: string }[], rangeMsValue: number, now = Date.now()): number | null {
    return okCounts(history, rangeMsValue, now).availability;
}

export function formatAvailability(a: number | null | undefined): string {
    if (a === null || a === undefined) return '—';
    return a === 1 ? '100%' : `${(Math.floor(a * 1000) / 10).toFixed(1)}%`;
}

// First metric over the range, averaged into at most SPARK_POINTS buckets.
export function sparkFromPerf(perf: Record<string, Record<string, number>>, rangeMsValue: number, now = Date.now()) {
    const since = now - rangeMsValue;
    const points = Object.entries(perf)
        .map(([ts, values]) => ({ t: Date.parse(ts), values }))
        .filter(p => p.t >= since)
        .sort((a, b) => a.t - b.t);
    // Newest result decides (a check may change what it reports) once it can draw a line; sorted because the
    // API's key order isn't stable. Until then (e.g. right after a rename) the metric with most points.
    const count = (m: string) => points.filter(p => m in p.values).length;
    const names = [...new Set(points.flatMap(p => Object.keys(p.values)))].filter(k => !thresholdOf(k)).sort();
    const newest = Object.keys(points[points.length - 1]?.values ?? {}).filter(k => !thresholdOf(k)).sort()[0];
    const metric = newest && count(newest) >= 2 ? newest : names.sort((a, b) => count(b) - count(a))[0] ?? newest;
    if (!metric) return { spark: null, sparkTimes: null, metric: null, last: null };

    const series = points.flatMap(p => (metric in p.values ? [{ t: p.t, v: p.values[metric]! }] : []));
    if (series.length < 2) return { spark: null, sparkTimes: null, metric, last: series[0]?.v ?? null };

    const t0 = series[0]!.t, span = series[series.length - 1]!.t - t0 || 1;
    const buckets: { t: number; v: number }[][] = Array.from({ length: Math.min(SPARK_POINTS, series.length) }, () => []);
    for (const p of series) {
        buckets[Math.min(buckets.length - 1, Math.floor(((p.t - t0) / span) * buckets.length))]!.push(p);
    }
    const filled = buckets.filter(b => b.length);
    const spark = filled.map(b => b.reduce((a, c) => a + c.v, 0) / b.length);
    const sparkTimes = filled.map(b => b.reduce((a, c) => a + c.t, 0) / b.length);
    return { spark, sparkTimes, metric, last: series[series.length - 1]!.v };
}
