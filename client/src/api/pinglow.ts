import axios from 'axios';
import type { Check, CheckHistoryPage, CheckWithStatus } from '@/types/Check'
import type { PerformanceData } from '@/types/PerformanceData';

const axiosInstance = axios.create({ baseURL: "/api", withCredentials: true, timeout: 20_000 });

export type SessionUser = { user: string; role: 'viewer' | 'operator' | 'admin' };

export async function getCurrentUser(): Promise<SessionUser | null> {
    try {
        return (await axiosInstance.get<SessionUser>('/auth/me')).data;
    } catch (error: any) {
        if (error.response?.status === 401) return null;
        throw error;
    }
}

export function login(): void { window.location.assign('/api/auth/login'); }

export async function logout(): Promise<void> { await axiosInstance.post('/auth/logout'); }

export async function getChecks(): Promise<Check[]> {
    const response = await axiosInstance.get<Check[]>('/checks');
    return response.data;
}

export async function getCheckStatus(check: Check): Promise<CheckWithStatus> {
    const response = await axiosInstance.get<CheckWithStatus>(`/check-status/${check.check_name}`);
    return response.data;
}

export async function getCheckHistory(
    check: CheckWithStatus,
    page = 1,
    size = 10,
    stateChanges = false
): Promise<CheckHistoryPage> {
    const response = await axiosInstance.get<CheckHistoryPage>(
        `/check-history/${encodeURIComponent(check.check_name)}`,
        { params: { page, size, state_changes: stateChanges } }
    );
    return response.data;
}

export async function getCheckPerformanceData(check: CheckWithStatus): Promise<PerformanceData> {
    const response = await axiosInstance.get<PerformanceData>(`/performance-data/${check.check_name}`);
    return response.data;
}

export async function muteNotificaton(check: CheckWithStatus, until: String | null): Promise<void> {
    let baseUrl = `/check/${check.check_name}/mute`;

    if (until !== null) {
        baseUrl += `?until=${until}`;
    }

    await axiosInstance.put<void>(baseUrl);

    return;
}

export async function unmuteNotificaton(check: CheckWithStatus): Promise<void> {
    let baseUrl = `/check/${check.check_name}/mute`;

    await axiosInstance.delete<void>(baseUrl);

    return;
}

export async function scheduleCheckNow(check: CheckWithStatus): Promise<void> {
    let baseUrl = `/check/${check.check_name}/schedule-now`;

    await axiosInstance.post<void>(baseUrl);

    return;
}

export interface CheckResultPayload {
    output: string;
    status: number;
}

export async function processCheckResult(check: CheckWithStatus, payload: CheckResultPayload): Promise<void> {
    const baseUrl = `/check/${check.check_name}/result`;
    await axiosInstance.post<void>(baseUrl, payload);
    return;
}

export type AgentStatus = {
    binding: string;
    agentId: string;
    version: string;
    container: boolean;
    targets: string[];
    lastSeen: string;
    upgradeAvailable: boolean;
};

export type AgentsResponse = {
    agents: AgentStatus[];
    currentVersion: string;
};

export async function getAgents(): Promise<AgentsResponse> {
    const response = await axiosInstance.get<AgentsResponse>('/agents');
    return response.data;
}

export async function getAgentVersions(binding: string): Promise<string[]> {
    const response = await axiosInstance.get<string[]>(
        `/agents/${encodeURIComponent(binding)}/versions`
    );
    return response.data;
}

export async function enqueueAgentUpdate(binding: string, version: string): Promise<void> {
    await axiosInstance.post(`/agents/${encodeURIComponent(binding)}/update`, { version });
}