import type { Point } from 'chart.js';

export interface PerformanceData {
    [timestamp: string]: {
        [metricName: string]: number
    }
}

export type Threshold = 'warn' | 'crit';

interface PerformanceDataset {
    label: string;
    data: Point[];
    borderColor: string;
    backgroundColor: string;
    tension: number;
    threshold?: Threshold;
}

// Checks report thresholds as extra metrics, e.g. temp=46,temp_warn=70,temp_crit=80.
export function thresholdOf(metric: string): Threshold | undefined {
    const m = /_(warn|crit)$/.exec(metric);
    return m ? (m[1] as Threshold) : undefined;
}

const DISTINCT_COLORS = [
    '#3b6cff',
    '#14a37f',
    '#e08a1e',
    '#d63b6a',
    '#8a63d2',
    '#1d9bb8',
    '#c25b2a',
    '#5d7a99',
];

let colorIndex = 0;

function getNextDistinctColor(): string {
    const color = DISTINCT_COLORS[colorIndex % DISTINCT_COLORS.length];
    colorIndex++;
    return color;
}

// Reset color index for each new chart
export function resetColorIndex(): void {
    colorIndex = 0;
}

export function mapPerformanceData(apiData: Record<string, Record<string, number>>): PerformanceDataset[] {
    resetColorIndex();
    const metricsMap: Record<string, Point[]> = {};

    for (const [timestamp, metrics] of Object.entries(apiData)) {
        for (const [metricName, value] of Object.entries(metrics)) {
            if (!metricsMap[metricName]) {
                metricsMap[metricName] = [];
            }
            metricsMap[metricName].push({ x: new Date(timestamp).getTime(), y: value } as Point);
        }
    }

    // Sorted: the API's key order changes between results, and colors must not.
    return Object.entries(metricsMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([label, data]) => {
            const threshold = thresholdOf(label);
            return {
                label,
                data,
                borderColor: threshold ? '' : getNextDistinctColor(),
                backgroundColor: 'transparent',
                tension: 0,
                ...(threshold && { threshold }),
            };
        });
}
