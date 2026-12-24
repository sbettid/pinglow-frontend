import { afterEach, describe, expect, it } from 'vitest';
import { isLlama, llamaMode, statusMeta } from './status';

describe('llama mode', () => {
    afterEach(() => { llamaMode.value = false; });

    it('matches lama, llama and the emoji', () => {
        expect(['lama', 'LLAMA', ' llama ', '🦙'].every(isLlama)).toBe(true);
        expect(isLlama('lam')).toBe(false);
        expect(isLlama('alpaca')).toBe(false);
    });

    it('renames statuses while active', () => {
        expect(statusMeta('Critical').label).toBe('Critical');
        expect(statusMeta('Stale')).toMatchObject({ label: 'Stale', tone: 'stale' });
        llamaMode.value = true;
        expect(statusMeta('Critical').label).toBe('Spitting');
        expect(statusMeta('Ok').label).toBe('Grazing');
    });
});
