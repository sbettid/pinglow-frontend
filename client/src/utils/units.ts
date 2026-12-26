export type Unit = '°C' | '%' | 'ms' | 's' | 'B' | 'RPM' | '';

export function metricUnit(metric: string | null | undefined): Unit {
    const m = (metric ?? '').toLowerCase();
    if (/temp|celsius/.test(m)) return '°C';
    if (/percent|pct|usage|util/.test(m)) return '%';
    if (/rpm/.test(m)) return 'RPM';
    if (/(^|_)ms$|latency|response_time/.test(m)) return 'ms';
    if (/bytes|(^|_)b$|memory|mem_/.test(m)) return 'B';
    if (/seconds|(^|_)s$|uptime|duration/.test(m)) return 's';
    return '';
}

function number(v: number): string {
    const a = Math.abs(v);
    return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2);
}

export function formatMetric(value: number | null | undefined, metric?: string | null): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '—';
    const unit = metricUnit(metric);
    if (unit === 'B') {
        const units = ['B', 'KB', 'MB', 'GB', 'TB'];
        let v = value, i = 0;
        while (Math.abs(v) >= 1024 && i < units.length - 1) { v /= 1024; i++; }
        return `${number(v)} ${units[i]}`;
    }
    if (unit === '°C') return `${Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(1)} °C`;
    if (unit === '%') return `${value.toFixed(value >= 99.95 ? 0 : 1)}%`;
    if (unit === 'RPM') return `${value.toFixed(0)} RPM`;
    return unit ? `${number(value)} ${unit}` : number(value);
}
