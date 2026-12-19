import { FILTER_ALL } from '@/composables/useTableState';
import { describe, expect, it } from 'vitest';
import {
    abilityAfterScopeChange,
    abilityHint,
    addDays,
    API_KEY_STATUS_DEFAULT,
    API_KEYS_COPY,
    apiKeyStatusMatches,
    expiryCell,
    GLOBAL_SCOPE,
    keyExpiry,
    revokeKeyWords,
    revokeTokenWords,
    scopeOptions,
    tokenAbilityChoices,
    tokenExpiryHint,
    tokenScopeLabel,
    TOKENS_COPY,
    tomorrow,
} from './access';

const groups = [
    { id: 'g1', name: 'npm-intern', organization: 'Kontor Nord', may_publish: true },
    { id: 'g2', name: 'composer', organization: 'Hafen Süd', may_publish: false },
];

describe('scopeOptions', () => {
    it('is empty without a home organization and without groups', () => {
        expect(scopeOptions(null, [])).toEqual([]);
    });

    it('puts the home organization first, then each group under its organization', () => {
        const options = scopeOptions({ name: 'Kontor Nord', may_publish: true }, groups);

        expect(options[0]).toEqual({ value: GLOBAL_SCOPE, label: 'Alle Registries von Kontor Nord', mayPublish: true });
        expect(options.slice(1)).toEqual([
            { value: 'g1', label: 'npm-intern', group: 'Kontor Nord', mayPublish: true },
            { value: 'g2', label: 'composer', group: 'Hafen Süd', mayPublish: false },
        ]);
    });

    it('lists only the groups when there is no home', () => {
        expect(scopeOptions(null, groups)).toHaveLength(2);
    });
});

describe('tokenScopeLabel', () => {
    it('joins organization and group', () => {
        expect(tokenScopeLabel({ organization: 'Kontor Nord', group: 'php-intern' })).toBe('Kontor Nord · php-intern');
    });

    it('names all registries of the organization when there is no group', () => {
        expect(tokenScopeLabel({ organization: 'Berger IT', group: null })).toBe('Alle Registries von Berger IT');
    });

    it('is the group alone without an organization', () => {
        expect(tokenScopeLabel({ organization: null, group: 'composer' })).toBe('composer');
    });
});

describe('tokenAbilityChoices and abilityHint', () => {
    it('disables publishing instead of dropping it', () => {
        expect(tokenAbilityChoices(false)).toEqual([
            { value: 'read', label: 'Lesen' },
            { value: 'publish', label: 'Veröffentlichen', disabled: true },
        ]);
    });

    it('enables publishing when allowed', () => {
        expect(tokenAbilityChoices(true).every((c) => !c.disabled)).toBe(true);
    });

    it('gives the two hints', () => {
        expect(abilityHint(true, 'Kontor Nord')).toBe('Veröffentlichen schreibt neue Paketversionen in die Registry.');
        expect(abilityHint(false, 'Hafen Süd')).toBe('Veröffentlichen dürfen in Hafen Süd nur Admins und Maintainer.');
    });
});

describe('abilityAfterScopeChange', () => {
    it('falls back to read when publishing is not allowed', () => {
        expect(abilityAfterScopeChange('publish', false)).toBe('read');
    });

    it('keeps publish when allowed', () => {
        expect(abilityAfterScopeChange('publish', true)).toBe('publish');
    });

    it('keeps read', () => {
        expect(abilityAfterScopeChange('read', false)).toBe('read');
    });
});

describe('tokenExpiryHint', () => {
    it('says the token does not expire without a default lifetime', () => {
        expect(tokenExpiryHint(0)).toBe('Frühestens morgen. Leer lassen: läuft nicht ab.');
    });

    it('names the default lifetime', () => {
        expect(tokenExpiryHint(30)).toBe('Frühestens morgen. Leer lassen: läuft nach 30 Tagen ab.');
    });
});

describe('tomorrow and addDays', () => {
    it('rolls over the year on the local calendar', () => {
        expect(tomorrow(new Date('2026-12-31T23:30:00'))).toBe('2027-01-01');
    });

    it('knows leap days', () => {
        expect(addDays(new Date('2028-02-28T10:00:00'), 1)).toBe('2028-02-29');
    });

    it('adds several days', () => {
        expect(addDays(new Date('2026-12-19T10:00:00'), 90)).toBe('2027-03-19');
    });
});

describe('keyExpiry', () => {
    const today = new Date('2026-12-19T10:00:00');

    it('pins max and preset to the ceiling the server sent', () => {
        const e = keyExpiry(90, '2027-03-19', today);

        expect(e).toMatchObject({ required: true, min: '2026-12-20', max: '2027-03-19', preset: '2027-03-19' });
        expect(e.hint).toBe('Pflichtfeld. Höchstens 90 Tage, also bis spätestens 19.03.2027. Das ist die Höchstdauer dieser Instanz.');
    });

    it('has no bounds without a ceiling', () => {
        const e = keyExpiry(0, null, today);

        expect(e).toEqual({ required: false, min: '2026-12-20', max: '', preset: '', hint: 'Frühestens morgen. Leer lassen: läuft nicht ab.' });
    });
});

describe('expiryCell', () => {
    it('is unlimited without a date', () => {
        expect(expiryCell({ expires_at: null, status: 'active' })).toEqual({ badge: null, text: 'unbegrenzt' });
    });

    it('formats a date', () => {
        expect(expiryCell({ expires_at: '2027-03-19', status: 'active' })).toEqual({ badge: null, text: '19.03.2027' });
    });

    it('badges an expired row', () => {
        expect(expiryCell({ expires_at: '2026-12-01', status: 'expired' })).toEqual({ badge: 'expired', text: '01.12.2026' });
    });

    it('does not badge a revoked row', () => {
        expect(expiryCell({ expires_at: '2027-03-19', status: 'revoked' }).badge).toBeNull();
    });
});

describe('apiKeyStatusMatches', () => {
    it('defaults to showing everything', () => {
        expect(API_KEY_STATUS_DEFAULT).toBe(FILTER_ALL);
    });

    it.each(['active', 'expired', 'revoked'] as const)('keeps every row for the all value (%s)', (status) => {
        expect(apiKeyStatusMatches({ status }, FILTER_ALL)).toBe(true);
    });

    it('matches the exact status otherwise', () => {
        expect(apiKeyStatusMatches({ status: 'revoked' }, 'revoked')).toBe(true);
        expect(apiKeyStatusMatches({ status: 'active' }, 'revoked')).toBe(false);
        expect(apiKeyStatusMatches({ status: 'expired' }, 'active')).toBe(false);
    });
});

describe('revoke words', () => {
    it('words the token question', () => {
        const w = revokeTokenWords({ name: 'release-npm', organization: 'Kontor Nord', group: 'npm-intern', ability: 'publish' });

        expect(w).toEqual({
            title: 'Token widerrufen?',
            subject: 'release-npm',
            detail: 'Kontor Nord · npm-intern · Veröffentlichen',
            body: 'Werkzeuge, die diesen Token nutzen, werden danach abgewiesen. Das lässt sich nicht rückgängig machen.',
            confirmLabel: 'Widerrufen',
        });
    });

    it('words the key question', () => {
        expect(revokeKeyWords({ name: 'deploy', permission: 'write' })).toEqual({
            title: 'API-Key widerrufen?',
            subject: 'deploy',
            detail: 'Schreiben',
            body: 'Programme, die diesen Key nutzen, werden danach abgewiesen. Der Key bleibt als widerrufen in der Liste.',
            confirmLabel: 'Widerrufen',
        });
    });
});

describe('copy', () => {
    it('carries the failure sentences', () => {
        expect(TOKENS_COPY.revokeFailed).toBe('Der Token konnte nicht widerrufen werden. Bitte versuchen Sie es erneut.');
        expect(TOKENS_COPY.createFailed).toBe('Der Token konnte nicht erstellt werden.');
        expect(API_KEYS_COPY.revokeFailed).toBe('Der API-Key konnte nicht widerrufen werden. Bitte versuchen Sie es erneut.');
        expect(API_KEYS_COPY.createFailed).toBe('Der API-Key konnte nicht erstellt werden.');
        expect(TOKENS_COPY.revokeLabel('ci')).toBe('Token „ci“ widerrufen');
        expect(API_KEYS_COPY.revokeLabel('ci')).toBe('API-Key „ci“ widerrufen');
    });
});
