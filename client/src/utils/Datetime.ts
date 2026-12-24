export function formatDateTime(dateTime: string): string {
    return new Date(dateTime).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
}

export function formatRelative(dateTime: string | null, now = Date.now()): string {
    if (!dateTime) return '—';
    const seconds = Math.round((now - new Date(dateTime).getTime()) / 1000);
    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ${minutes % 60}m ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

export function formatInterval(seconds: number | null | undefined): string {
    if (!seconds) return '—';
    if (seconds % 3600 === 0) return `${seconds / 3600}h`;
    if (seconds % 60 === 0) return `${seconds / 60}m`;
    return `${seconds}s`;
}

export function formatUntil(dateTime: number, now = Date.now()): string {
    const seconds = Math.round((dateTime - now) / 1000);
    if (seconds <= 0) return 'due';
    if (seconds < 60) return `in ${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `in ${minutes}m`;
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? `in ${hours}h ${minutes % 60}m` : `in ${Math.floor(hours / 24)}d`;
}

export function nextRun(check: { passive?: boolean; interval?: number | null; timestamp: string | null }): number | null {
    if (check.passive || !check.interval || !check.timestamp) return null;
    return new Date(check.timestamp).getTime() + check.interval * 1000;
}

export function formatDuration(ms: number): string {
    const seconds = Math.max(0, Math.round(ms / 1000));
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
    const days = Math.floor(hours / 24);
    return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}

export function formatClock(dateTime: number, now = Date.now()): string {
    const d = new Date(dateTime), today = new Date(now);
    const sameDay = d.toDateString() === today.toDateString();
    return new Intl.DateTimeFormat(undefined, sameDay
        ? { hour: '2-digit', minute: '2-digit' }
        : { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}
