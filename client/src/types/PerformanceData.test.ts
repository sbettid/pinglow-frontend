import { describe, expect, it } from 'vitest';
import { mapPerformanceData } from './PerformanceData';

describe('mapPerformanceData', () => {
    it('groups timestamped values by metric, sorted by name, with distinct colors', () => {
        const datasets = mapPerformanceData({
            '2026-01-01T00:00:00.000Z': {
                latency: 12,
                availability: 99,
            },
            '2026-01-01T00:01:00.000Z': {
                latency: 18,
            },
        });

        expect(datasets).toHaveLength(2);
        expect(datasets[1]).toMatchObject({
            label: 'latency',
            data: [
                { x: Date.parse('2026-01-01T00:00:00.000Z'), y: 12 },
                { x: Date.parse('2026-01-01T00:01:00.000Z'), y: 18 },
            ],
            borderColor: '#14a37f',
            backgroundColor: 'transparent',
            tension: 0,
        });
        expect(datasets[0]).toMatchObject({
            label: 'availability',
            data: [{ x: Date.parse('2026-01-01T00:00:00.000Z'), y: 99 }],
            borderColor: '#3b6cff',
        });
    });

    it('returns no datasets for empty input and resets colors on each call', () => {
        expect(mapPerformanceData({})).toEqual([]);

        const first = mapPerformanceData({ '2026-01-01T00:00:00.000Z': { latency: 12 } });
        const second = mapPerformanceData({ '2026-01-01T00:00:00.000Z': { latency: 13 } });

        expect(first[0]?.borderColor).toBe('#3b6cff');
        expect(second[0]?.borderColor).toBe('#3b6cff');
    });

    it('keeps colors stable whatever order the API returns metrics in', () => {
        const a = mapPerformanceData({ '2026-01-01T00:00:00.000Z': { rtt_ms: 15, loss_pct: 0 } });
        const b = mapPerformanceData({ '2026-01-01T00:00:00.000Z': { loss_pct: 0, rtt_ms: 15 } });
        expect(a.map(d => [d.label, d.borderColor])).toEqual(b.map(d => [d.label, d.borderColor]));
    });

    it('flags _warn/_crit metrics as thresholds without taking a palette color', () => {
        const datasets = mapPerformanceData({ '2026-01-01T00:00:00.000Z': { temp: 46, temp_warn: 70, temp_crit: 80 } });
        expect(datasets.map(d => [d.label, d.threshold, d.borderColor])).toEqual([
            ['temp', undefined, '#3b6cff'],
            ['temp_crit', 'crit', ''],
            ['temp_warn', 'warn', ''],
        ]);
    });
});
