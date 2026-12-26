import { describe, expect, it } from 'vitest';
import { availability, BARS, statusCounts, barsFromHistory, historySize, sparkFromPerf } from './trend';

const now = Date.parse('2026-01-02T00:00:00Z');
const H = 3600e3;

describe('barsFromHistory', () => {
    it('puts results in time slots, oldest first, worst status per slot', () => {
        const bars = barsFromHistory([
            { status: 'Ok', timestamp: '2026-01-01T23:59:30Z' },
            { status: 'Critical', timestamp: '2026-01-01T23:59:40Z' },
            { status: 'Ok', timestamp: '2026-01-01T23:00:10Z' },
            { status: 'Ok', timestamp: '2026-01-01T12:00:00Z' },
        ], H, now);
        expect(bars).toHaveLength(BARS);
        expect(bars[BARS - 1]).toBe('Critical');
        expect(bars[0]).toBe('Ok');
        expect(bars.filter(b => b === null)).toHaveLength(BARS - 2);
    });

    it('fills slots up to the next expected run', () => {
        const history = Array.from({ length: 32 }, (_, i) => ({ status: 'Ok', timestamp: new Date(now - i * 120e3 - 1000).toISOString() }));
        expect(barsFromHistory(history, H, now, 120).every(b => b === 'Ok')).toBe(true);
        expect(barsFromHistory(history, H, now).filter(b => b === null).length).toBeGreaterThan(20);
    });
});

describe('historySize', () => {
    it('covers the range at the interval, capped', () => {
        expect(historySize(H, 120)).toBe(35);
        expect(historySize(7 * 24 * H, 10)).toBe(10_000);
    });
});

describe('sparkFromPerf', () => {
    it('keeps the range of the first metric', () => {
        const result = sparkFromPerf({
            '2026-01-01T12:00:00Z': { temp: 40 },
            '2026-01-01T18:00:00Z': { temp: 50 },
            '2025-12-30T00:00:00Z': { temp: 99 },
        }, 24 * H, now);
        expect(result.metric).toBe('temp');
        expect(result.spark).toEqual([40, 50]);
        expect(result.last).toBe(50);
    });

    it('follows the newest result when a check changes what it reports', () => {
        const result = sparkFromPerf({
            '2026-01-01T12:00:00Z': { rtt_ms: 15 },
            '2026-01-01T18:00:00Z': { rtt_ms: 16, loss_pct: 0 },
            '2026-01-01T20:00:00Z': { rtt_ms: 14, loss_pct: 20 },
        }, 24 * H, now);
        expect(result.metric).toBe('loss_pct');
        expect(result.spark).toEqual([0, 20]);
    });

    it('keeps the old metric until a renamed one can draw a line', () => {
        const result = sparkFromPerf({
            '2026-01-01T12:00:00Z': { cpu: 3 },
            '2026-01-01T18:00:00Z': { cpu: 4 },
            '2026-01-01T20:00:00Z': { cpu_pct: 5 },
        }, 24 * H, now);
        expect(result.metric).toBe('cpu');
    });

    it('never picks a threshold as the sparkline metric', () => {
        const result = sparkFromPerf({
            '2026-01-01T12:00:00Z': { temp: 40, temp_crit: 80, temp_warn: 70 },
            '2026-01-01T18:00:00Z': { temp: 50, temp_crit: 80, temp_warn: 70 },
        }, 24 * H, now);
        expect(result.metric).toBe('temp');
    });

    it('returns no sparkline without enough data', () => {
        expect(sparkFromPerf({}, H, now).spark).toBeNull();
        expect(sparkFromPerf({ '2026-01-01T23:30:00Z': { temp: 40 } }, H, now)).toMatchObject({ spark: null, last: 40 });
    });
});

describe('availability', () => {
    it('is the OK share of results in the range', () => {
        expect(availability([
            { status: 'Ok', timestamp: '2026-01-01T23:50:00Z' },
            { status: 'Critical', timestamp: '2026-01-01T23:40:00Z' },
            { status: 'Ok', timestamp: '2026-01-01T23:30:00Z' },
            { status: 'Ok', timestamp: '2026-01-01T23:20:00Z' },
            { status: 'Critical', timestamp: '2026-01-01T10:00:00Z' },
        ], H, now)).toBe(0.75);
        expect(availability([], H, now)).toBeNull();
    });
});

describe('statusCounts', () => {
    it('counts statuses within the range', () => {
        expect(statusCounts([
            { status: 'Ok', timestamp: '2026-01-01T23:50:00Z' },
            { status: 'Critical', timestamp: '2026-01-01T23:40:00Z' },
            { status: 'Ok', timestamp: '2026-01-01T23:30:00Z' },
            { status: 'Ok', timestamp: '2026-01-01T10:00:00Z' },
        ], H, now)).toEqual({ Ok: 2, Critical: 1 });
    });
});
