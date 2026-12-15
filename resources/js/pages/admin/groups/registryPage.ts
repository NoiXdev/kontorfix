/**
 * The words of the registry page (`admin/groups/Show`): its head, its figures, its tabs and the
 * Bearbeiten tab. No brix import here: the page hands these to brix components, and the
 * sentences stay testable on their own. Every visible word says "Registry", never "Gruppe"
 * (V34); routes and props keep their group names.
 */
import { formatDay } from '@/lib/dates';

/** The page's tabs, in today's order. The tab is in the URL (`?tab=`, V38). */
export const REGISTRY_TABS = ['bearbeiten', 'pakete', 'domains', 'upstreams', 'tokens', 'einrichtung', 'aktivitaet'] as const;

export type RegistryTab = (typeof REGISTRY_TABS)[number];

/** The tab a missing or unknown `?tab=` lands on. */
export const DEFAULT_TAB: RegistryTab = 'bearbeiten';

/** The tab bar's accessible name. */
export const REGISTRY_TABS_LABEL = 'Bereiche dieser Registry';

export const TAB_LABELS: Record<RegistryTab, string> = {
    bearbeiten: 'Bearbeiten',
    pakete: 'Pakete',
    domains: 'Domains',
    upstreams: 'Upstreams',
    tokens: 'Tokens',
    einrichtung: 'Einrichtung',
    aktivitaet: 'Aktivität',
};

/** Each panel opens with its own h2 (V38). */
export const TAB_HEADINGS: Record<RegistryTab, string> = {
    bearbeiten: 'Registry bearbeiten',
    pakete: 'Pakete',
    domains: 'Domains',
    upstreams: 'Upstreams',
    tokens: 'Tokens',
    einrichtung: 'Einrichtung',
    aktivitaet: 'Aktivität',
};

export const HEADER_COPY = {
    public: 'Öffentlich',
    private: 'Privat',
    activity: 'Aktivität ansehen',
} as const;

/** The line under the registry's name: its address, and its customer when there is one. */
export function headerLead(urlPath: string, organization: string | null): string {
    const lead = `Erreichbar unter ${urlPath}`;

    return organization === null ? lead : `${lead} · Kunde / Org: ${organization}`;
}

/**
 * The three figures. The download counters are the packages' own, so a package that other
 * registries carry too counts its downloads there as well (V38).
 */
export const STAT_COPY = {
    downloads: 'Downloads',
    downloadsDetail: 'aller Pakete, auch über andere Registries',
    storage: 'Speicher',
    packages: 'Pakete',
} as const;

/** Whether the slug in the form is not the one the registry answers to now. */
export function slugChanged(original: string, current: string): boolean {
    return original !== current;
}

/**
 * The question before a slug change (V39): today's `window.confirm`, its first line as the title,
 * the two addresses as the subject, and its consequence paragraph unchanged.
 */
export function slugConfirmDialog(
    oldUrl: string,
    newUrl: string,
): { title: string; subject: string; description: string; confirmLabel: string; cancelLabel: string } {
    return {
        title: 'Slug der Registry ändern?',
        subject: `Bisher: ${oldUrl} → Neu: ${newUrl}`,
        description:
            'Die bisherige Adresse antwortet danach nicht mehr. Bestehende Client-Konfigurationen, ' +
            'die auf sie zeigen (composer.json, .npmrc, pip.conf, CI-Variablen), funktionieren erst ' +
            'wieder, wenn sie auf die neue Adresse umgestellt sind.',
        confirmLabel: 'Slug ändern',
        cancelLabel: 'Abbrechen',
    };
}

/** The Bearbeiten form, in today's words; the portal help says "Registry" (V34). */
export const EDIT_COPY = {
    name: 'Name',
    public: 'Öffentlich (ohne Token lesbar)',
    portal: 'Im Kundenportal als Registry anzeigen',
    portalHelp:
        'Deaktivieren, wenn die Registry nur eine Paketsammlung ist, deren Pakete anderen Registries derselben Organisation zugewiesen werden.',
    slug: 'Slug',
    /** The warning under a changed slug, split around the current address, which is set in mono. */
    slugChangedParts: [
        'Der Slug ist Teil der Registry-Adresse. Nach dem Speichern antwortet ',
        ' nicht mehr — bestehende Client-Konfigurationen müssen auf die neue Adresse umgestellt werden.',
    ] as const,
    slugUnchanged: 'Der Slug ist der Registry-Endpunkt. Eine Änderung wird vor dem Speichern noch einmal bestätigt.',
    save: 'Speichern',
} as const;

/**
 * The Tokens tab (V44): the table's words as the portal's token table has them, plus the expiry
 * column, and today's form words. The revoke dialog's words are the portal's (`portalTokens.ts`).
 */
export const TOKEN_COPY = {
    name: 'Name',
    ability: 'Recht',
    lastUsed: 'Zuletzt genutzt',
    expires: 'Läuft ab',
    empty: 'Noch keine Tokens erstellt.',
    never: 'nie',
    namePlaceholder: 'ci-token',
    create: 'Token erstellen',
    revoke: 'Token widerrufen',
    revokeFailed: 'Der Token konnte nicht widerrufen werden.',
} as const;

/** A token's expiry as the table shows it: its day, or „nie“ for a token that never expires. */
export function tokenExpiryLabel(expiresAt: string | null): string {
    return expiresAt === null ? TOKEN_COPY.never : formatDay(expiresAt);
}
