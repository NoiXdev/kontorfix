/** `2026-12-31` → `31.12.2026`. String surgery, so no timezone can shift the day. */
export function formatDay(day: string): string {
    const parts = day.slice(0, 10).split('-');

    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : day;
}

/** Like `formatDay`, with an em dash where there is no day. */
export function formatDayOrDash(day: string | null): string {
    return day === null ? '—' : formatDay(day);
}

/**
 * `2026-12-17T09:14:07+00:00` → `17.12.2026, 09:14` (with `seconds`: `17.12.2026, 09:14:07`), in
 * the browser's timezone unless `timeZone` says otherwise.
 */
export function formatDateTime(iso: string, options: { seconds?: boolean; timeZone?: string } = {}): string {
    return new Intl.DateTimeFormat('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        ...(options.seconds ? { second: '2-digit' } : {}),
        hourCycle: 'h23',
        ...(options.timeZone ? { timeZone: options.timeZone } : {}),
    }).format(new Date(iso));
}
