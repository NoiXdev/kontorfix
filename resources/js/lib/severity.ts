import type { StateTone, Tone } from '@noix-dev/brix-vue';

/**
 * The five severities, in the client's terms.
 *
 * The labels and the ORDER are restated here because a `<select>` needs them, and the order
 * is the same ladder `VulnerabilitySeverity::rank()` defines server-side. Nothing here
 * decides anything: every verdict comes from the server, and this is presentation only —
 * which is why a mismatch would be a cosmetic bug rather than a security one.
 */
export type Severity = 'unknown' | 'low' | 'medium' | 'high' | 'critical';

export const SEVERITY_OPTIONS: ReadonlyArray<{ value: Severity; label: string }> = [
    { value: 'unknown', label: 'Unbekannt' },
    { value: 'low', label: 'Niedrig' },
    { value: 'medium', label: 'Mittel' },
    { value: 'high', label: 'Hoch' },
    { value: 'critical', label: 'Kritisch' },
];

export function severityLabel(value: string | null | undefined): string {
    return SEVERITY_OPTIONS.find((option) => option.value === value)?.label ?? 'Unbekannt';
}

/**
 * How a severity badge is drawn, as the props of a brix `Badge`, so a severity looks the same on
 * every surface that renders one (the portal, the admin Docker page, the blocking preview).
 *
 * A state where brix has one, a hue where it has none:
 *
 * - `critical` is the `danger` tone with its dot, so it reads apart from `high`'s red hue in light and dark;
 * - `high` is the `red` hue: a step below critical, still red, but without the danger role;
 * - `medium` is the `warning` tone;
 * - `low` is the `blue` hue. Not the `info` tone: kontorfix binds no info role, so `info` would
 *   fall back to the primary (copper) pair and read as a brand accent;
 * - anything else, `unknown` and a value no scanner should send, is the `neutral` tone.
 *
 * Never the `orange` hue: kontorfix binds the second brand ramp to verdigris, so an "orange"
 * badge is green-blue there.
 */
export type SeverityBadge = { tone: StateTone; dot?: boolean; hue?: undefined } | { tone?: undefined; dot?: undefined; hue: Tone };

export function severityBadge(value: string | null | undefined): SeverityBadge {
    switch (value) {
        case 'critical':
            return { tone: 'danger', dot: true };
        case 'high':
            return { hue: 'red' };
        case 'medium':
            return { tone: 'warning' };
        case 'low':
            return { hue: 'blue' };
        default:
            return { tone: 'neutral' };
    }
}

/** The five severities from worst to least, the order a scan card lists its counts in. */
export const SEVERITIES_WORST_FIRST: readonly Severity[] = ['critical', 'high', 'medium', 'low', 'unknown'];

/**
 * The count chips of one verdict, worst first, with only the severities that occur:
 * `{ critical: 1, high: 0, … }` gives one chip "1 Kritisch".
 */
export function severityCounts(counts: Record<Severity, number>): { severity: Severity; label: string }[] {
    return SEVERITIES_WORST_FIRST.filter((severity) => counts[severity] > 0).map((severity) => ({
        severity,
        label: `${counts[severity]} ${severityLabel(severity)}`,
    }));
}
