/** Copy and logic for the status page. Template-only strings live here, not in the page. */

export interface Check {
    key: string;
    label: string;
    ok: boolean;
    detail: string;
}

export const STATUS_COPY = {
    title: 'Status',
    lead: 'Betriebsstatus der Registry und angebundener Dienste.',
    refresh: 'Aktualisieren',
    refreshing: 'Prüft …',
    problems: 'Probleme',
    fine: 'In Ordnung',
    problem: 'Problem',
    slowHint: 'wird neu geprüft, das kann bei vielen Upstreams einige Sekunden dauern',
    queueLink: 'Fehlgeschlagene Jobs ansehen',
} as const;

/** Splits the checks into failing and passing ones, each in the order the server sent them. */
export function groupChecks(checks: Check[]): { problems: Check[]; fine: Check[] } {
    return {
        problems: checks.filter((check) => !check.ok),
        fine: checks.filter((check) => check.ok),
    };
}

function clock(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function summaryLine(checks: Check[], checkedAt: Date): string {
    const prefix = `Geprüft um ${clock(checkedAt)}`;

    if (checks.length === 0) {
        return `${prefix} · Keine Prüfungen`;
    }

    const { problems, fine } = groupChecks(checks);

    if (problems.length === 0) {
        return `${prefix} · Alles in Ordnung · ${checks.length} ${checks.length === 1 ? 'Prüfung' : 'Prüfungen'}`;
    }

    const noun = problems.length === 1 ? 'Problem' : 'Probleme';

    return `${prefix} · ${problems.length} ${noun}, ${fine.length} in Ordnung`;
}

/** The one Horizon link the page offers: on the queue row, and only while it fails. */
export function checkLink(check: Check): { href: string; text: string } | null {
    if (check.key === 'queue' && !check.ok) {
        return { href: '/horizon/failed', text: STATUS_COPY.queueLink };
    }

    return null;
}
