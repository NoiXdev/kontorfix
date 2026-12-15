/** `2026-12-31` → `31.12.2026`. String surgery, so no timezone can shift the day. */
export function formatDay(day: string): string {
    const parts = day.slice(0, 10).split('-');

    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : day;
}

/** Like `formatDay`, with an em dash where there is no day. */
export function formatDayOrDash(day: string | null): string {
    return day === null ? '—' : formatDay(day);
}
