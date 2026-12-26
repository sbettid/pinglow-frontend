import { Interaction, type InteractionItem, type InteractionModeFunction, type Point } from 'chart.js'

declare module 'chart.js' {
    interface InteractionModeMap {
        sameTime: InteractionModeFunction;
    }
}

// Metrics of one result share its exact timestamp, so match on x instead of array position ('index' mode).
export function indexesAt(datasets: { data: unknown[] }[], t: number, hidden: (i: number) => boolean = () => false) {
    return datasets.flatMap((d, datasetIndex) => {
        if (hidden(datasetIndex)) return [];
        const index = (d.data as Point[]).findIndex(p => p.x === t);
        return index < 0 ? [] : [{ datasetIndex, index }];
    });
}

const sameTime: InteractionModeFunction = (chart, e, _options, useFinalPosition) => {
    const [hit] = Interaction.modes.nearest(chart, e, { axis: 'x', intersect: false }, useFinalPosition);
    if (!hit) return [];
    const t = (chart.data.datasets[hit.datasetIndex]!.data[hit.index] as Point).x;
    if (t === null) return [];
    return indexesAt(chart.data.datasets, t, i => !chart.isDatasetVisible(i)).map(
        ({ datasetIndex, index }): InteractionItem => ({ datasetIndex, index, element: chart.getDatasetMeta(datasetIndex).data[index]! }),
    );
};

Interaction.modes.sameTime = sameTime;
