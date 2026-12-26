import { ref } from 'vue';

export type StatusKey = 'Critical' | 'CheckError' | 'Warning' | 'Stale' | 'Pending' | 'Ok';

export interface StatusMeta {
    key: StatusKey;
    label: string;
    tone: 'critical' | 'error' | 'warning' | 'stale' | 'pending' | 'ok';
    rank: number;
}

const META: Record<StatusKey, StatusMeta> = {
    Critical: { key: 'Critical', label: 'Critical', tone: 'critical', rank: 0 },
    CheckError: { key: 'CheckError', label: 'Error', tone: 'error', rank: 1 },
    Warning: { key: 'Warning', label: 'Warning', tone: 'warning', rank: 2 },
    Stale: { key: 'Stale', label: 'Stale', tone: 'stale', rank: 3 },
    Pending: { key: 'Pending', label: 'Pending', tone: 'pending', rank: 4 },
    Ok: { key: 'Ok', label: 'OK', tone: 'ok', rank: 5 },
};

const LLAMA_LABELS: Record<StatusKey, string> = {
    Critical: 'Spitting', CheckError: 'Lost in the Andes', Warning: 'Side-eyeing', Stale: 'Napping', Pending: 'Still chewing…', Ok: 'Grazing',
};

export const llamaMode = ref(false);

export function isLlama(query: string): boolean {
    return /^(l{1,2}ama|🦙)$/iu.test(query.trim());
}

export const STATUS_ORDER: StatusKey[] = ['Critical', 'CheckError', 'Warning', 'Stale', 'Pending', 'Ok'];

export function statusMeta(status: string | null | undefined): StatusMeta {
    const meta = META[status as StatusKey] ?? META.CheckError;
    return llamaMode.value ? { ...meta, label: LLAMA_LABELS[meta.key] } : meta;
}

export function compareByStatus(left: { status: string; check_name: string }, right: { status: string; check_name: string }): number {
    return statusMeta(left.status).rank - statusMeta(right.status).rank
        || left.check_name.localeCompare(right.check_name);
}
