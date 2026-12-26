import type { CheckHistoryEntry } from '@/types/Check';

export interface StateEvent {
    check: string;
    time: number;
    from: string;
    to: string;
    output: string;
    until: number | null;
}

// State changes come newest first; the first recorded result is not a change.
export function eventsFromStateChanges(check: string, changes: CheckHistoryEntry[]): StateEvent[] {
    const events: StateEvent[] = [];
    for (let i = 0; i < changes.length - 1; i++) {
        const e = changes[i]!, previous = changes[i + 1]!;
        if (e.status === previous.status) continue;
        events.push({
            check,
            time: Date.parse(e.timestamp),
            from: previous.status,
            to: e.status,
            output: e.output,
            until: i > 0 ? Date.parse(changes[i - 1]!.timestamp) : null,
        });
    }
    return events;
}

// Mean time from entering a non-OK state to the next change, over closed problems.
export function meanTimeToRecover(events: StateEvent[]): number | null {
    const closed = events.filter(e => e.to !== 'Ok' && e.until !== null);
    return closed.length ? closed.reduce((a, e) => a + (e.until! - e.time), 0) / closed.length : null;
}
