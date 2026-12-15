/**
 * The wording and small decisions of the portal's token form and the registry page's tabs.
 *
 * Extracted for the reason `portalSetup.ts` gives: there is no component runner on this
 * frontend, so a sentence or a rule left inside a `.vue` file is one nothing verifies.
 */
import { NO_FILTER_MATCH } from './portalPackages';
import { orgTokensEmptyMessage, revokeConfirmation } from './portalSetup';

export type TokenExpiryChoice = 'never' | '30' | '90' | '365';

export const TOKEN_EXPIRY_CHOICES: readonly { value: TokenExpiryChoice; label: string }[] = [
    { value: 'never', label: 'Nie' },
    { value: '30', label: '30 Tage' },
    { value: '90', label: '90 Tage' },
    { value: '365', label: '365 Tage' },
];

/**
 * The `expires_at` the form sends: null for "never" (the field is then left out), otherwise
 * the day `choice` days after `today` as `YYYY-MM-DD`.
 *
 * `today` is a parameter so the result is deterministic. The day is built from the local
 * year, month and day with `new Date(y, m, d + n)`, which normalizes month and year
 * overflow, so the time of day and the timezone offset cannot move it.
 */
export function expiresAtFor(choice: TokenExpiryChoice, today: Date): string | null {
    if (choice === 'never') {
        return null;
    }

    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + Number(choice));
    const pad = (n: number): string => String(n).padStart(2, '0');

    return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/**
 * `data` as the token form posts it: unchanged for "never", so that choice sends exactly the
 * payload it always did with no `expires_at` key at all, otherwise with `expires_at` added.
 */
export function withExpiry<T extends object>(data: T, choice: TokenExpiryChoice, today: Date): T | (T & { expires_at: string }) {
    const expiresAt = expiresAtFor(choice, today);

    return expiresAt === null ? data : { ...data, expires_at: expiresAt };
}

export type TokenAbilityChoice = 'read' | 'publish';

export function abilityChoices(mayPublish: boolean): { value: TokenAbilityChoice; label: string }[] {
    const choices: { value: TokenAbilityChoice; label: string }[] = [{ value: 'read', label: 'Lesen' }];

    if (mayPublish) {
        choices.push({ value: 'publish', label: 'Veröffentlichen' });
    }

    return choices;
}

/** A token's ability as the table names it: the label the picker offers for it. */
export function abilityLabel(ability: TokenAbilityChoice): string {
    return abilityChoices(true).find((choice) => choice.value === ability)?.label ?? ability;
}

/** Shown instead of a picker when reading is the only right the viewer may mint. */
export function fixedAbilityNote(mayPublish: boolean): string | null {
    return mayPublish ? null : 'Recht: Lesen';
}

export function revokeDialog(name: string): { title: string; subject: string; description: string } {
    return {
        title: revokeConfirmation(),
        subject: name,
        description: 'Er funktioniert danach sofort nicht mehr. Builds, die ihn nutzen, schlagen fehl.',
    };
}

/** The labels of the revoke dialog's two answers. */
export const REVOKE_DIALOG_LABELS = { confirm: 'Widerrufen', cancel: 'Abbrechen' } as const;

/** The callout that shows a freshly minted token once. */
export function newTokenCallout(): { title: string; note: string; dismiss: string; copyLabel: string } {
    return {
        title: 'Neuer Token erstellt',
        note: 'Dieser Token wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.',
        dismiss: 'Schließen',
        copyLabel: 'Token kopieren',
    };
}

/** The token table's count: the plain total, or `x von y` while a filter narrows it. */
export function tokenCountLabel(shown: number, total: number, filtered: boolean): string {
    if (filtered) {
        return `${shown} von ${total}`;
    }

    return `${total} ${total === 1 ? 'Token' : 'Tokens'}`;
}

/**
 * What a token or package table says when it has no rows: filtered away, or never filled.
 * `org-tokens` is the Setup page's table of organization-wide tokens.
 */
export function registryTableEmpty(table: 'pakete' | 'tokens' | 'org-tokens', filtered: boolean): string {
    if (filtered) {
        return NO_FILTER_MATCH;
    }

    if (table === 'org-tokens') {
        return orgTokensEmptyMessage();
    }

    return table === 'pakete' ? 'Noch keine Pakete in dieser Registry.' : 'Noch keine Tokens erstellt.';
}

export const REGISTRY_TABS = ['einrichtung', 'pakete', 'tokens'] as const;

export type RegistryTab = (typeof REGISTRY_TABS)[number];

/** The tab a `?tab=` query names; anything unknown opens the first one. */
export function registryTabFromQuery(search: string): RegistryTab {
    const tab = new URLSearchParams(search).get('tab');

    return REGISTRY_TABS.find((known) => known === tab) ?? 'einrichtung';
}

/** The query that reopens `tab`; the default tab needs none. */
export function registryTabQuery(tab: RegistryTab): string {
    return tab === 'einrichtung' ? '' : `?tab=${tab}`;
}

/**
 * `search` (a location's query string) with `tab` set to `tab`, or removed for the default tab.
 * Every other key stays, so the tables' own `pkg_*` and `tok_*` state is not lost on a switch.
 */
export function withRegistryTab(search: string, tab: RegistryTab): string {
    const params = new URLSearchParams(search);
    params.delete('tab');

    const wanted = new URLSearchParams(registryTabQuery(tab)).get('tab');
    if (wanted !== null) {
        params.set('tab', wanted);
    }

    const query = params.toString();

    return query === '' ? '' : `?${query}`;
}
