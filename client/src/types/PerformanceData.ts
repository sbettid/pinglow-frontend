import type { Point } from 'chart.js';

export interface PerformanceData {
    [timestamp: string]: {
        [metricName: string]: number
    }
}

interface PerformanceDataset {
    label: string;
    data: Point[];
    borderColor: string;
    backgroundColor: string;
    tension: number;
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

    return Object.entries(metricsMap).map(([label, data]) => ({
        label,
        data,
        borderColor: getNextDistinctColor(),
        backgroundColor: 'transparent',
        tension: 0,
    }));
}
