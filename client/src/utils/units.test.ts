import { describe, expect, it } from 'vitest';
import { formatMetric, metricUnit } from './units';

describe('units', () => {
    it('guesses units from metric names', () => {
        expect(metricUnit('temp')).toBe('°C');
        expect(metricUnit('cpu_percent')).toBe('%');
        expect(metricUnit('latency')).toBe('ms');
        expect(metricUnit('load1')).toBe('');
    });

    it('formats values with the unit', () => {
        expect(formatMetric(37, 'temp')).toBe('37.0 °C');
        expect(formatMetric(1536 * 1024 * 1024, 'memory_used_bytes')).toBe('1.50 GB');
        expect(formatMetric(0.4213, 'load1')).toBe('0.42');
        expect(formatMetric(null, 'temp')).toBe('—');
    });

    it('formats fan speeds in RPM', () => {
        expect(metricUnit('fan_rpm')).toBe('RPM');
        expect(formatMetric(2683.4, 'fan_rpm')).toBe('2683 RPM');
        expect(formatMetric(7.62, 'cpu_pct_warn')).toBe('7.6%');
    });
});
