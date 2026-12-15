/**
 * The wording and small decisions of the portal's token form and the registry page's tabs.
 *
 * Extracted for the reason `portalSetup.ts` gives: there is no component runner on this
 * frontend, so a sentence or a rule left inside a `.vue` file is one nothing verifies.
 */
import { revokeConfirmation } from './portalSetup';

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

export type TokenAbilityChoice = 'read' | 'publish';

export function abilityChoices(mayPublish: boolean): { value: TokenAbilityChoice; label: string }[] {
    const choices: { value: TokenAbilityChoice; label: string }[] = [{ value: 'read', label: 'Lesen' }];

    if (mayPublish) {
        choices.push({ value: 'publish', label: 'Veröffentlichen' });
    }

    return choices;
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
