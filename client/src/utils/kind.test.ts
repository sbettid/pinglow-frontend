import { describe, expect, it } from 'vitest';
import { checkKind } from './kind';

describe('checkKind', () => {
    it('infers built-in collectors from their output', () => {
        expect(checkKind({ output: 'HTTP https://x/: status 200, body checks passed' }).kind).toBe('http');
        expect(checkKind({ output: 'Ping 10.0.0.1: reachable' }).kind).toBe('ping');
        expect(checkKind({ output: 'Disk /: 40% used' }).kind).toBe('disk');
        expect(checkKind({ output: 'Memory: 40.0% used, 2.0 GiB available' }).kind).toBe('memory');
        expect(checkKind({ output: 'Load average (5 min): 0.10' }).kind).toBe('load');
    });

    it('falls back to passive, script and unknown', () => {
        expect(checkKind({ passive: true, output: 'HTTP x' }).kind).toBe('passive');
        expect(checkKind({ output: 'rome nvme0: healthy' }).kind).toBe('script');
        expect(checkKind({ output: 'Check still needs to be executed' }).kind).toBe('unknown');
        expect(checkKind({ output: '' }).kind).toBe('unknown');
    });

    it('prefers an explicit kind from the API', () => {
        expect(checkKind({ kind: 'disk', output: 'HTTP x' }).kind).toBe('disk');
    });
});
