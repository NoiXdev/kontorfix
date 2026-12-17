/**
 * The words and small rules of the admin token pages. No brix import here: the pages hand these
 * to brix components, and the sentences stay testable on their own. Every visible word says
 * "Registry", never "Gruppe" (V34); routes and props keep their group names. The token table,
 * the expiry choices and the one-time callout come from the portal and registry modules instead
 * of being copied.
 */
import { FILTER_ALL } from '@/composables/useTableState';
import { formatDay } from '@/lib/dates';
import { abilityLabel, REVOKE_DIALOG_LABELS, revokeDialog, type TokenAbilityChoice } from '@/pages/portal/portalTokens';
import { TOKEN_COPY } from '../groups/registryPage';

export const INDEX_COPY = {
    title: 'Tokens',
    add: 'Token erstellen',
    columns: {
        name: 'Name',
        organization: 'Organisation',
        group: 'Registry',
        ability: 'Recht',
        last_used_at: 'Zuletzt genutzt',
        expires_at: 'Läuft ab',
    },
    organizationFilter: 'Organisation',
    groupFilter: 'Registry',
    abilityFilter: 'Recht',
    statusFilter: 'Status',
    all: 'Alle',
    filterLabel: 'Tokens filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name suchen',
    reset: 'Zurücksetzen',
    empty: 'Noch keine Tokens erstellt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    // "plan copy": tokens exist, but none is active (the default status).
    emptyActive: 'Keine aktiven Tokens.',
    never: 'nie',
    allGroups: 'Alle Registries',
} as const;

/**
 * The empty sentence of the token list. The status filter always has a value, so "filtered" alone
 * cannot tell the default „Aktiv“ with only revoked tokens from a list that never had one.
 */
export function tokenEmptyText(hasTokens: boolean, filtered: boolean): string {
    if (!hasTokens) {
        return INDEX_COPY.empty;
    }
    return filtered ? INDEX_COPY.filteredEmpty : INDEX_COPY.emptyActive;
}

export type TokenStatus = 'active' | 'expired' | 'revoked';

export const TOKEN_STATUS_OPTIONS: { value: TokenStatus; label: string }[] = [
    { value: 'active', label: 'Aktiv' },
    { value: 'expired', label: 'Abgelaufen' },
    { value: 'revoked', label: 'Widerrufen' },
];

/** The status the list starts at (V68). The server applies it too, so the URL stays clean. */
export const TOKEN_STATUS_DEFAULT: TokenStatus = 'active';

/** The status select's choices: „Alle“ (`FILTER_ALL`) and the three states. */
export function tokenStatusChoices(): { value: string; label: string }[] {
    return [{ value: FILTER_ALL, label: INDEX_COPY.all }, ...TOKEN_STATUS_OPTIONS];
}

/** The Status filter's `match`: „Alle“ keeps every row, a state keeps the rows the server marked so. */
export function tokenStatusMatches(row: { status: TokenStatus }, value: string): boolean {
    return value === FILTER_ALL || row.status === value;
}

export const TOKEN_BADGES = {
    personal: 'Persönlich',
    scanner: 'Scanner',
    scannerNote: 'automatisch angelegt',
    expired: 'abgelaufen',
    revoked: 'widerrufen',
} as const;

/** `2026-12-10` → `am 10.12.2026`. */
export function revokedOn(day: string): string {
    return `am ${formatDay(day)}`;
}

export function revokeTokenLabel(name: string): string {
    return `Token ${name} widerrufen`;
}

/**
 * The revoke question (V57). The token is the subject. Organization, registry and right are the
 * description's first sentence, because the dialog has no slot for a secondary line.
 */
export function revokeTokenDialog(row: { name: string; organization: string | null; group: string | null; ability: TokenAbilityChoice }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    const words = revokeDialog(row.name);

    return {
        title: words.title,
        subject: words.subject,
        description: `${row.organization ?? '—'} · ${row.group ?? INDEX_COPY.allGroups} · ${abilityLabel(row.ability)}. ${words.description} Der Token bleibt als „widerrufen“ in der Liste.`,
        confirmLabel: REVOKE_DIALOG_LABELS.confirm,
        cancelLabel: REVOKE_DIALOG_LABELS.cancel,
    };
}

export const REVOKE_TOKEN_FAILED = TOKEN_COPY.revokeFailed;
export const REVOKE_TOKEN_FORBIDDEN = 'Der Token konnte nicht widerrufen werden. Er gehört zu einer Organisation, die Sie nicht verwalten.';

/** The registries of one organization as select options, or all of them without an organization. */
export function groupOptionsFor(
    groups: { id: string; name: string; organization_id: string }[],
    organizationId: string | null,
): { value: string; label: string }[] {
    return groups.filter((g) => organizationId === null || g.organization_id === organizationId).map((g) => ({ value: g.id, label: g.name }));
}

export const FORM_COPY = {
    title: 'Token erstellen',
    crumbIndex: 'Tokens',
    crumbCreate: 'Erstellen',
    name: 'Name',
    organization: 'Organisation',
    group: 'Registry',
    ability: 'Recht',
    expires: 'Läuft ab',
    expiresHint: 'Nie · 30 Tage · 90 Tage · 365 Tage, wie auf der Registry-Seite.',
    namePlaceholder: 'kadenz-ci',
    choose: 'Bitte wählen',
    allGroups: 'Alle Registries',
    cancel: 'Abbrechen',
    create: 'Erstellen',
} as const;

/** The hint under the registry field, once an organization is chosen. */
export function groupHint(organization: string | null): string | null {
    return organization === null ? null : `Nur Registries von ${organization}. Ein Wechsel der Organisation setzt die Registry zurück.`;
}
