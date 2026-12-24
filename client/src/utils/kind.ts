export type CheckKind = 'http' | 'ping' | 'disk' | 'memory' | 'load' | 'script' | 'passive' | 'unknown';

export interface KindMeta {
    kind: CheckKind;
    label: string;
    icon: string;
}

const META: Record<CheckKind, KindMeta> = {
    http: { kind: 'http', label: 'HTTP', icon: 'mdi-web' },
    ping: { kind: 'ping', label: 'Ping', icon: 'mdi-lan-connect' },
    disk: { kind: 'disk', label: 'Disk', icon: 'mdi-harddisk' },
    memory: { kind: 'memory', label: 'Memory', icon: 'mdi-memory' },
    load: { kind: 'load', label: 'Load', icon: 'mdi-speedometer' },
    script: { kind: 'script', label: 'Script', icon: 'mdi-language-python' },
    passive: { kind: 'passive', label: 'Passive', icon: 'mdi-tray-arrow-down' },
    unknown: { kind: 'unknown', label: 'Check', icon: 'mdi-pulse' },
};

const OUTPUT_PREFIXES: [RegExp, CheckKind][] = [
    [/^(HTTP |Invalid HTTP|Could not resolve HTTP)/, 'http'],
    [/^Ping /, 'ping'],
    [/^Disk /, 'disk'],
    [/^Memory: /, 'memory'],
    [/^Load average /, 'load'],
];

const NOT_RUN_YET = 'Check still needs to be executed';

// The API does not expose the check type yet: use `kind` when present, else infer it
// from the passive flag and the fixed output prefixes of the built-in collectors.
export function checkKind(check: { kind?: string | null; passive?: boolean; output?: string | null }): KindMeta {
    if (check.kind && check.kind in META) return META[check.kind as CheckKind];
    if (check.passive) return META.passive;
    const output = check.output ?? '';
    if (!output || output === NOT_RUN_YET) return META.unknown;
    for (const [pattern, kind] of OUTPUT_PREFIXES) {
        if (pattern.test(output)) return META[kind];
    }
    return META.script;
}
