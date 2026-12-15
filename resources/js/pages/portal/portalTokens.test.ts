import { describe, expect, it } from 'vitest';
import {
    abilityChoices,
    abilityLabel,
    expiresAtFor,
    fixedAbilityNote,
    newTokenCallout,
    REGISTRY_TABS,
    registryTabFromQuery,
    registryTableEmpty,
    registryTabQuery,
    REVOKE_DIALOG_LABELS,
    revokeDialog,
    TOKEN_EXPIRY_CHOICES,
    tokenCountLabel,
    withExpiry,
    withRegistryTab,
} from './portalTokens';

describe('TOKEN_EXPIRY_CHOICES', () => {
    it('offers never, 30, 90 and 365 days in that order', () => {
        expect(TOKEN_EXPIRY_CHOICES).toEqual([
            { value: 'never', label: 'Nie' },
            { value: '30', label: '30 Tage' },
            { value: '90', label: '90 Tage' },
            { value: '365', label: '365 Tage' },
        ]);
    });
});

describe('expiresAtFor', () => {
    it('is null for never', () => {
        expect(expiresAtFor('never', new Date(2026, 11, 15))).toBeNull();
    });

    it('adds the days to today', () => {
        expect(expiresAtFor('30', new Date(2026, 11, 15))).toBe('2027-01-14');
    });

    it('crosses a month end', () => {
        expect(expiresAtFor('30', new Date(2026, 0, 15))).toBe('2026-02-14');
        expect(expiresAtFor('30', new Date(2026, 0, 31))).toBe('2026-03-02');
    });

    it('crosses a leap day', () => {
        expect(expiresAtFor('365', new Date(2027, 11, 15))).toBe('2028-12-14');
        expect(expiresAtFor('90', new Date(2028, 0, 1))).toBe('2028-03-31');
    });

    it('pads month and day', () => {
        expect(expiresAtFor('90', new Date(2026, 5, 1))).toBe('2026-08-30');
    });

    it('does not depend on the time of day', () => {
        expect(expiresAtFor('30', new Date(2026, 11, 15, 23, 59, 59))).toBe('2027-01-14');
    });
});

describe('withExpiry', () => {
    const today = new Date(2026, 11, 15);

    it('leaves the payload without an expires_at key for never', () => {
        const data = { name: 'ci', ability: 'read' };
        const sent = withExpiry(data, 'never', today);

        expect(sent).not.toHaveProperty('expires_at');
        expect(sent).toEqual({ name: 'ci', ability: 'read' });
        expect(JSON.stringify(sent)).toBe('{"name":"ci","ability":"read"}');
    });

    it('adds the dated expires_at for a chosen expiry', () => {
        expect(withExpiry({ name: 'ci', ability: 'read' }, '30', today)).toEqual({
            name: 'ci',
            ability: 'read',
            expires_at: '2027-01-14',
        });
    });
});

describe('abilityLabel', () => {
    it('names each ability as the picker does', () => {
        expect(abilityLabel('read')).toBe('Lesen');
        expect(abilityLabel('publish')).toBe('Veröffentlichen');
    });
});

describe('abilityChoices', () => {
    it('offers reading and publishing to someone who may publish', () => {
        expect(abilityChoices(true)).toEqual([
            { value: 'read', label: 'Lesen' },
            { value: 'publish', label: 'Veröffentlichen' },
        ]);
    });

    it('offers only reading otherwise', () => {
        expect(abilityChoices(false)).toEqual([{ value: 'read', label: 'Lesen' }]);
    });
});

describe('fixedAbilityNote', () => {
    it('says the right is reading when nothing else is possible', () => {
        expect(fixedAbilityNote(false)).toBe('Recht: Lesen');
    });

    it('is null when there is a choice', () => {
        expect(fixedAbilityNote(true)).toBeNull();
    });
});

describe('revokeDialog', () => {
    it('names the token and says what revoking does', () => {
        expect(revokeDialog('CI')).toEqual({
            title: 'Token wirklich widerrufen?',
            subject: 'CI',
            description: 'Er funktioniert danach sofort nicht mehr. Builds, die ihn nutzen, schlagen fehl.',
        });
    });
});

describe('registry tabs', () => {
    it('lists the three tabs', () => {
        expect(REGISTRY_TABS).toEqual(['einrichtung', 'pakete', 'tokens']);
    });

    it('reads a known tab from the query', () => {
        expect(registryTabFromQuery('?tab=pakete')).toBe('pakete');
        expect(registryTabFromQuery('tab=tokens')).toBe('tokens');
        expect(registryTabFromQuery('?x=1&tab=tokens')).toBe('tokens');
    });

    it('defaults to einrichtung for anything unknown', () => {
        expect(registryTabFromQuery('?tab=foo')).toBe('einrichtung');
        expect(registryTabFromQuery('')).toBe('einrichtung');
        expect(registryTabFromQuery('?tab=')).toBe('einrichtung');
    });

    it('writes no query for the default tab', () => {
        expect(registryTabQuery('einrichtung')).toBe('');
        expect(registryTabQuery('pakete')).toBe('?tab=pakete');
        expect(registryTabQuery('tokens')).toBe('?tab=tokens');
    });
});

describe('withRegistryTab', () => {
    it('adds the tab and keeps the other keys', () => {
        expect(withRegistryTab('?pkg_q=x', 'tokens')).toBe('?pkg_q=x&tab=tokens');
    });

    it('drops the tab for the default and leaves a clean URL', () => {
        expect(withRegistryTab('?tab=tokens', 'einrichtung')).toBe('');
        expect(withRegistryTab('?tab=tokens&tok_q=a', 'einrichtung')).toBe('?tok_q=a');
    });

    it('replaces a tab already there', () => {
        expect(withRegistryTab('?tab=pakete', 'tokens')).toBe('?tab=tokens');
    });
});

describe('registry page copy', () => {
    it('words the revoke answers', () => {
        expect(REVOKE_DIALOG_LABELS).toEqual({ confirm: 'Widerrufen', cancel: 'Abbrechen' });
    });

    it('words the new-token callout', () => {
        expect(newTokenCallout()).toEqual({
            title: 'Neuer Token erstellt',
            note: 'Dieser Token wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.',
            dismiss: 'Schließen',
            copyLabel: 'Token kopieren',
        });
    });

    it('tells a filtered table from an empty one', () => {
        expect(registryTableEmpty('pakete', true)).toBe('Keine Treffer für diese Filter.');
        expect(registryTableEmpty('pakete', false)).toBe('Noch keine Pakete in dieser Registry.');
        expect(registryTableEmpty('tokens', false)).toBe('Noch keine Tokens erstellt.');
    });

    it('names the organization-wide tokens on the Setup page', () => {
        expect(registryTableEmpty('org-tokens', true)).toBe('Keine Treffer für diese Filter.');
        expect(registryTableEmpty('org-tokens', false)).toBe('Noch keine organisationsweiten Tokens erstellt.');
    });
});

describe('tokenCountLabel', () => {
    it('counts plainly when unfiltered', () => {
        expect(tokenCountLabel(1, 1, false)).toBe('1 Token');
        expect(tokenCountLabel(3, 3, false)).toBe('3 Tokens');
        expect(tokenCountLabel(0, 0, false)).toBe('0 Tokens');
    });

    it('gives the pair when filtered', () => {
        expect(tokenCountLabel(1, 3, true)).toBe('1 von 3');
    });
});
