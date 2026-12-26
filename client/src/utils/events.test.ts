import { describe, expect, it } from 'vitest';
import { eventsFromStateChanges, meanTimeToRecover } from './events';

describe('eventsFromStateChanges', () => {
    it('pairs each change with the previous state and the next change', () => {
        const events = eventsFromStateChanges('web', [
            { timestamp: '2026-01-01T03:16:00Z', status: 'Ok', output: 'back' },
            { timestamp: '2026-01-01T03:12:00Z', status: 'Critical', output: 'down' },
            { timestamp: '2026-01-01T00:00:00Z', status: 'Ok', output: 'first' },
        ]);
        expect(events).toHaveLength(2);
        expect(events[0]).toMatchObject({ from: 'Critical', to: 'Ok', until: null });
        expect(events[1]).toMatchObject({ from: 'Ok', to: 'Critical', until: Date.parse('2026-01-01T03:16:00Z') });
    });
});

describe('meanTimeToRecover', () => {
    it('averages closed problems only', () => {
        expect(meanTimeToRecover([
            { check: 'a', time: 0, from: 'Ok', to: 'Critical', output: '', until: 60e3 },
            { check: 'a', time: 100e3, from: 'Ok', to: 'Warning', output: '', until: 220e3 },
            { check: 'a', time: 300e3, from: 'Ok', to: 'Critical', output: '', until: null },
            { check: 'a', time: 60e3, from: 'Critical', to: 'Ok', output: '', until: 100e3 },
        ])).toBe(90e3);
        expect(meanTimeToRecover([])).toBeNull();
    });
});
