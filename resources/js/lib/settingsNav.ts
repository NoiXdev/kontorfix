/**
 * The settings pages' navigation, decided here so it can be measured.
 *
 * One list feeds the wide column (grouped NavItems) and the narrow tab bar. The paths are literal,
 * as everywhere in `lib/`: no `route()` call, so the node test environment can reach this module.
 */

import type { BreadcrumbItem } from '@/types';

export type SettingsHref =
    | '/settings/profile'
    | '/settings/password'
    | '/settings/appearance'
    | '/settings/two-factor'
    | '/settings/passkeys'
    | '/settings/tokens'
    | '/settings/api-keys';

export type SettingsNavItem = {
    label: string;
    href: SettingsHref;
    /** Whether the page asks for the password again after a quiet quarter hour. */
    gated: boolean;
};

export const SETTINGS_NAV: { label: string; items: SettingsNavItem[] }[] = [
    {
        label: 'Konto',
        items: [
            { label: 'Profil', href: '/settings/profile', gated: false },
            { label: 'Passwort', href: '/settings/password', gated: false },
            { label: 'Erscheinungsbild', href: '/settings/appearance', gated: false },
        ],
    },
    {
        label: 'Sicherheit',
        items: [
            { label: 'Zwei-Faktor', href: '/settings/two-factor', gated: true },
            { label: 'Passkeys', href: '/settings/passkeys', gated: true },
        ],
    },
    {
        label: 'Zugänge',
        items: [
            { label: 'Zugriffstokens', href: '/settings/tokens', gated: true },
            { label: 'API-Keys', href: '/settings/api-keys', gated: true },
        ],
    },
];

export const SETTINGS_COPY = {
    heading: 'Einstellungen',
    lead: 'Profil, Anmeldung und Zugänge Ihres Kontos.',
    navLabel: 'Einstellungen',
    gatedHint: 'Fragt nach Ihrem Passwort, wenn Sie es 15 Minuten nicht eingegeben haben.',
} as const;

const ITEMS: SettingsNavItem[] = SETTINGS_NAV.flatMap((group) => group.items);

/** The entry whose path is the URL's path part exactly (a trailing slash aside), else null. */
export function currentSettingsHref(url: string): SettingsHref | null {
    const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');

    return ITEMS.find((item) => item.href === path)?.href ?? null;
}

/** The narrow layout's tabs: flat, in nav order, `value` the href. `active` is '' for no entry. */
export function settingsTabs(url: string): { items: { value: string; label: string; to: string }[]; active: string } {
    return {
        items: ITEMS.map((item) => ({ value: item.href, label: item.label, to: item.href })),
        active: currentSettingsHref(url) ?? '',
    };
}

/** Einstellungen › the page. */
export function settingsCrumbs(href: SettingsHref): BreadcrumbItem[] {
    const label = ITEMS.find((item) => item.href === href)?.label ?? '';

    return [
        { title: 'Einstellungen', href: '/settings/profile' },
        { title: label, href },
    ];
}
