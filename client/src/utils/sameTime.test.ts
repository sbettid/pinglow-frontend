import { describe, expect, it } from 'vitest';
import { indexesAt } from './sameTime';

const rtt = { data: [{ x: 1000, y: 15.2 }, { x: 2000, y: 15.1 }] };
const loss = { data: [{ x: 3000, y: 0 }, { x: 4000, y: 0 }] };

describe('indexesAt', () => {
    it('matches by timestamp, not by position', () => {
        expect(indexesAt([rtt, loss], 1000)).toEqual([{ datasetIndex: 0, index: 0 }]);
        expect(indexesAt([rtt, loss], 3000)).toEqual([{ datasetIndex: 1, index: 0 }]);
    });

    it('returns every metric of a result sharing the timestamp', () => {
        const temp = { data: [{ x: 1000, y: 40 }, { x: 2000, y: 41 }] };
        expect(indexesAt([rtt, temp], 2000)).toEqual([{ datasetIndex: 0, index: 1 }, { datasetIndex: 1, index: 1 }]);
    });

    it('skips hidden datasets', () => {
        const temp = { data: [{ x: 1000, y: 40 }] };
        expect(indexesAt([rtt, temp], 1000, i => i === 0)).toEqual([{ datasetIndex: 1, index: 0 }]);
    });
});
