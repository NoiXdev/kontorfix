import { describe, expect, it } from 'vitest';
import { SETTINGS_COPY, SETTINGS_NAV, currentSettingsHref, settingsCrumbs, settingsTabs } from './settingsNav';

const items = SETTINGS_NAV.flatMap((group) => group.items);

describe('SETTINGS_NAV', () => {
    it('groups the entries as Konto, Sicherheit and Zugänge', () => {
        expect(SETTINGS_NAV.map((group) => group.label)).toEqual(['Konto', 'Sicherheit', 'Zugänge']);
    });

    it('lists the labels in nav order', () => {
        expect(items.map((item) => item.label)).toEqual([
            'Profil',
            'Passwort',
            'Erscheinungsbild',
            'Zwei-Faktor',
            'Passkeys',
            'Zugriffstokens',
            'API-Keys',
        ]);
    });

    it('gates exactly the last four', () => {
        expect(items.filter((item) => item.gated).map((item) => item.href)).toEqual([
            '/settings/two-factor',
            '/settings/passkeys',
            '/settings/tokens',
            '/settings/api-keys',
        ]);
    });

    it('carries the layout copy', () => {
        expect(SETTINGS_COPY.heading).toBe('Einstellungen');
        expect(SETTINGS_COPY.navLabel).toBe('Einstellungen');
    });
});

describe('currentSettingsHref', () => {
    it('ignores the query string', () => {
        expect(currentSettingsHref('/settings/tokens?sort=name')).toBe('/settings/tokens');
    });

    it('ignores a fragment and a trailing slash', () => {
        expect(currentSettingsHref('/settings/passkeys/')).toBe('/settings/passkeys');
        expect(currentSettingsHref('/settings/profile#x')).toBe('/settings/profile');
    });

    it('is null for the bare settings path and for other pages', () => {
        expect(currentSettingsHref('/settings')).toBeNull();
        expect(currentSettingsHref('/dashboard')).toBeNull();
        expect(currentSettingsHref('/settings/profilex')).toBeNull();
    });
});

describe('settingsTabs', () => {
    it('is flat, in nav order, with the href as value and target', () => {
        const tabs = settingsTabs('/settings/password');

        expect(tabs.items.map((item) => item.value)).toEqual(items.map((item) => item.href));
        expect(tabs.items.every((item) => item.to === item.value)).toBe(true);
    });

    it('marks the current entry active', () => {
        expect(settingsTabs('/settings/password').active).toBe('/settings/password');
    });

    it('has an empty active value where no entry is current', () => {
        expect(settingsTabs('/settings').active).toBe('');
    });
});

describe('settingsCrumbs', () => {
    it('is Einstellungen then the page', () => {
        expect(settingsCrumbs('/settings/password')).toEqual([
            { title: 'Einstellungen', href: '/settings/profile' },
            { title: 'Passwort', href: '/settings/password' },
        ]);
    });
});
