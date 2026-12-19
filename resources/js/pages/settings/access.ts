/**
 * Zugriffstokens and API-Keys: the words and the small decisions the two pages make.
 *
 * No `route()` call here, so the node test environment can reach this module. brix-vue is
 * imported as a type only.
 */
import { FILTER_ALL } from '@/composables/useTableState';
import { formatDay } from '@/lib/dates';
import { abilityLabel } from '@/pages/portal/portalTokens';

/** The expiry copy for a credential without an end date. */
export const UNLIMITED = 'unbegrenzt';

export type TokenAbility = 'read' | 'publish';
export type KeyPermission = 'read' | 'write';
export type ApiKeyStatus = 'active' | 'expired' | 'revoked';

export type TokenRow = {
    id: string;
    name: string;
    ability: TokenAbility;
    group: string | null;
    organization: string | null;
    status: 'active' | 'expired';
    last_used_at: string | null;
    last_used_at_iso: string | null;
    expires_at: string | null;
};

export type TokenGroup = { id: string; name: string; organization: string; may_publish: boolean };

export type TokenHome = { name: string; may_publish: boolean };

export type ApiKeyRow = {
    id: string;
    name: string;
    permission: KeyPermission;
    last_used_at: string | null;
    last_used_at_iso: string | null;
    expires_at: string | null;
    revoked: boolean;
    revoked_at: string | null;
    revoked_at_iso: string | null;
    status: ApiKeyStatus;
};

const REVOKE_LABEL = 'Widerrufen';
const NO_EXPIRY_HINT = 'Frühestens morgen. Leer lassen: läuft nicht ab.';

/** Mockup copy, plus plan copy where marked. */
export const TOKENS_COPY = {
    title: 'Zugriffstokens',
    card: 'Zugriffstokens',
    lead: 'Persönliche Tokens zum Laden und Veröffentlichen von Paketen, für alle Registries Ihrer Organisation oder für eine einzelne.',
    create: 'Token erstellen',
    search: 'Name suchen …',
    searchLabel: 'Nach Name suchen',
    filterLabel: 'Tokens filtern',
    reset: 'Zurücksetzen',
    count: (n: number) => `${n} ${n === 1 ? 'Token' : 'Tokens'}`,
    countFiltered: (shown: number, total: number) => `${shown} von ${total}`,
    columns: { name: 'Name', scope: 'Geltungsbereich', right: 'Recht', expires: 'Gültig bis', lastUsed: 'Zuletzt genutzt' },
    lastUsedNever: 'nie',
    expired: 'abgelaufen',
    unlimited: UNLIMITED,
    filters: { right: 'Recht', all: 'Alle' },
    empty: 'Noch keine Tokens erstellt.',
    emptyHint: 'Mit einem Token laden Composer und npm Pakete aus Ihren Registries.',
    noMatch: 'Keine Treffer für diese Filter.',
    noHome: {
        title: 'Kein Token möglich',
        body: 'Tokens gehören zu einer Organisation, und Ihr Konto ist keiner zugeordnet. Wenden Sie sich an die Administration Ihrer Organisation.',
    },
    reveal: {
        title: 'Neuer Token erstellt',
        label: 'Token',
        hint: 'Dieser Token wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.',
        dismiss: 'Schließen',
    },
    dialog: {
        title: 'Token erstellen',
        description: 'Der Token wird nach dem Erstellen einmal angezeigt.',
        name: 'Name',
        namePlaceholder: 'ci-token',
        scope: 'Geltungsbereich',
        right: 'Recht',
        expires: 'Gültig bis',
        cancel: 'Abbrechen',
        submit: 'Token erstellen',
    },
    revokeLabel: (name: string) => `Token „${name}“ widerrufen`,
    revokeFailed: 'Der Token konnte nicht widerrufen werden. Bitte versuchen Sie es erneut.',
    createFailed: 'Der Token konnte nicht erstellt werden.',
};

export const API_KEYS_COPY = {
    title: 'API-Keys',
    card: 'API-Keys',
    lead: 'Persönliche API-Keys für die REST-API, zum Lesen oder Schreiben.',
    create: 'API-Key erstellen',
    search: 'Name suchen …',
    searchLabel: 'Nach Name suchen',
    filterLabel: 'API-Keys filtern',
    reset: 'Zurücksetzen',
    count: (n: number) => `${n} ${n === 1 ? 'API-Key' : 'API-Keys'}`,
    countFiltered: (shown: number, total: number) => `${shown} von ${total}`,
    columns: { name: 'Name', permission: 'Berechtigung', lastUsed: 'Zuletzt genutzt', expires: 'Ablauf' },
    lastUsedNever: 'nie',
    expired: 'abgelaufen',
    revoked: 'widerrufen',
    unlimited: UNLIMITED,
    filters: {
        status: 'Status',
        permission: 'Berechtigung',
        all: 'Alle',
        statusOptions: [
            { value: FILTER_ALL, label: 'Alle' },
            { value: 'active', label: 'Aktiv' },
            { value: 'expired', label: 'Abgelaufen' },
            { value: 'revoked', label: 'Widerrufen' },
        ] as { value: string; label: string }[],
    },
    empty: 'Noch keine API-Keys erstellt.',
    emptyHint: 'Mit einem API-Key greifen Skripte und Programme auf die REST-API zu.',
    noMatch: 'Keine Treffer für diese Filter.',
    reveal: {
        title: 'Neuer API-Key erstellt',
        label: 'API-Key',
        hint: 'Dieser API-Key wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.',
        dismiss: 'Schließen',
    },
    dialog: {
        title: 'API-Key erstellen',
        description: 'Der Key wird nach dem Erstellen einmal angezeigt.',
        name: 'Name',
        namePlaceholder: 'deploy',
        permission: 'Berechtigung',
        expires: 'Ablauf',
        cancel: 'Abbrechen',
        submit: 'API-Key erstellen',
    },
    permissionChoices: [
        { value: 'read', label: 'Lesen' },
        { value: 'write', label: 'Schreiben' },
    ] as { value: KeyPermission; label: string }[],
    revokeLabel: (name: string) => `API-Key „${name}“ widerrufen`,
    revokeFailed: 'Der API-Key konnte nicht widerrufen werden. Bitte versuchen Sie es erneut.',
    createFailed: 'Der API-Key konnte nicht erstellt werden.',
};

/** The select value for „Alle Registries“. */
export const GLOBAL_SCOPE = '';

export type ScopeOption = { value: string; label: string; group?: string; mayPublish: boolean };

/** „Alle Registries von {home}“ first when there is a home, then each group under its organization. */
export function scopeOptions(home: TokenHome | null, groups: TokenGroup[]): ScopeOption[] {
    const options: ScopeOption[] = [];

    if (home) {
        options.push({ value: GLOBAL_SCOPE, label: `Alle Registries von ${home.name}`, mayPublish: home.may_publish });
    }

    for (const g of groups) {
        options.push({ value: g.id, label: g.name, group: g.organization, mayPublish: g.may_publish });
    }

    return options;
}

/** The scope column: `{org} · {group}`, „Alle Registries von {org}“, or the group alone. */
export function tokenScopeLabel(row: { organization: string | null; group: string | null }): string {
    if (row.group !== null) {
        return row.organization !== null ? `${row.organization} · ${row.group}` : row.group;
    }

    return row.organization !== null ? `Alle Registries von ${row.organization}` : '';
}

/** Both choices, always: „Veröffentlichen“ is disabled rather than dropped where the user may not publish. */
export function tokenAbilityChoices(mayPublish: boolean): { value: TokenAbility; label: string; disabled?: boolean }[] {
    return [
        { value: 'read', label: abilityLabel('read') },
        { value: 'publish', label: abilityLabel('publish'), ...(mayPublish ? {} : { disabled: true }) },
    ];
}

export function abilityHint(mayPublish: boolean, organization: string): string {
    return mayPublish
        ? 'Veröffentlichen schreibt neue Paketversionen in die Registry.'
        : `Veröffentlichen dürfen in ${organization} nur Admins und Maintainer.`;
}

/** Switching the scope never leaves a right selected that the new scope forbids. */
export function abilityAfterScopeChange(current: TokenAbility, mayPublish: boolean): TokenAbility {
    return current === 'publish' && !mayPublish ? 'read' : current;
}

/** Plan copy for the non-zero default lifetime. */
export function tokenExpiryHint(ttlDays: number): string {
    return ttlDays > 0 ? `Frühestens morgen. Leer lassen: läuft nach ${ttlDays} Tagen ab.` : NO_EXPIRY_HINT;
}

function isoDay(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `today` plus `days` calendar days as `YYYY-MM-DD`, on the local calendar. */
export function addDays(today: Date, days: number): string {
    return isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));
}

export function tomorrow(today: Date): string {
    return addDays(today, 1);
}

/**
 * The key form's date field. A ceiling (`maxExpiresOn`, the server's last allowed day) makes the
 * field required, bounds the calendar and pre-fills it; the client does no ceiling arithmetic.
 */
export function keyExpiry(
    maxTtlDays: number,
    maxExpiresOn: string | null,
    today: Date,
): { required: boolean; min: string; max: string; preset: string; hint: string } {
    const min = tomorrow(today);

    if (maxExpiresOn === null) {
        return { required: false, min, max: '', preset: '', hint: NO_EXPIRY_HINT };
    }

    return {
        required: true,
        min,
        max: maxExpiresOn,
        preset: maxExpiresOn,
        hint: `Pflichtfeld. Höchstens ${maxTtlDays} Tage, also bis spätestens ${formatDay(maxExpiresOn)}. Das ist die Höchstdauer dieser Instanz.`,
    };
}

/** The expiry column: a day or „unbegrenzt“, with the „abgelaufen“ badge on an expired row. */
export function expiryCell(row: { expires_at: string | null; status: string }): { badge: 'expired' | null; text: string } {
    return {
        badge: row.status === 'expired' ? 'expired' : null,
        text: row.expires_at === null ? UNLIMITED : formatDay(row.expires_at),
    };
}

/** Shown „Alle“ by default so a key revoked a moment ago stays visible. */
export const API_KEY_STATUS_DEFAULT = FILTER_ALL;

export function apiKeyStatusMatches(row: { status: ApiKeyStatus }, value: string): boolean {
    return value === FILTER_ALL || row.status === value;
}

export type RevokeWords = { title: string; subject: string; detail: string; body: string; confirmLabel: string };

export function revokeTokenWords(row: { name: string; organization: string | null; group: string | null; ability: TokenAbility }): RevokeWords {
    return {
        title: 'Token widerrufen?',
        subject: row.name,
        detail: `${tokenScopeLabel(row)} · ${abilityLabel(row.ability)}`,
        body: 'Werkzeuge, die diesen Token nutzen, werden danach abgewiesen. Das lässt sich nicht rückgängig machen.',
        confirmLabel: REVOKE_LABEL,
    };
}

export function revokeKeyWords(row: { name: string; permission: KeyPermission }): RevokeWords {
    return {
        title: 'API-Key widerrufen?',
        subject: row.name,
        detail: API_KEYS_COPY.permissionChoices.find((c) => c.value === row.permission)?.label ?? row.permission,
        body: 'Programme, die diesen Key nutzen, werden danach abgewiesen. Der Key bleibt als widerrufen in der Liste.',
        confirmLabel: REVOKE_LABEL,
    };
}
