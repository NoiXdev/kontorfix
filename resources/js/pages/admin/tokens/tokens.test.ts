import { FILTER_ALL } from '@/composables/useTableState';
import { describe, expect, it } from 'vitest';
import {
    FORM_COPY,
    groupHint,
    groupOptionsFor,
    INDEX_COPY,
    REVOKE_TOKEN_FAILED,
    REVOKE_TOKEN_FORBIDDEN,
    revokedOn,
    revokeTokenDialog,
    revokeTokenLabel,
    TOKEN_BADGES,
    TOKEN_STATUS_DEFAULT,
    TOKEN_STATUS_OPTIONS,
    tokenEmptyText,
    tokenStatusChoices,
    tokenStatusMatches,
} from './tokens';

describe('revokeTokenDialog', () => {
    it('names the token and says where it belongs', () => {
        expect(revokeTokenDialog({ name: 'release-publisher', organization: 'Acme GmbH', group: 'Interne Pakete', ability: 'publish' })).toEqual({
            title: 'Token wirklich widerrufen?',
            subject: 'release-publisher',
            description:
                'Acme GmbH · Interne Pakete · Veröffentlichen. Er funktioniert danach sofort nicht mehr. Builds, die ihn nutzen, schlagen fehl. Der Token bleibt als „widerrufen“ in der Liste.',
            confirmLabel: 'Widerrufen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says „Alle Registries“ when the token has no registry', () => {
        const words = revokeTokenDialog({ name: 'kadenz-ci', organization: 'Kadenz Medien', group: null, ability: 'read' });

        expect(words.description.startsWith('Kadenz Medien · Alle Registries · Lesen. ')).toBe(true);
    });

    it('uses a dash for a token without an organization', () => {
        expect(revokeTokenDialog({ name: 'x', organization: null, group: null, ability: 'read' }).description.startsWith('— · ')).toBe(true);
    });
});

describe('revoke copy', () => {
    it('labels the icon button with the token', () => {
        expect(revokeTokenLabel('kadenz-ci')).toBe('Token kadenz-ci widerrufen');
    });

    it('has the failure sentences', () => {
        expect(REVOKE_TOKEN_FAILED).toBe('Der Token konnte nicht widerrufen werden.');
        expect(REVOKE_TOKEN_FORBIDDEN).toBe('Der Token konnte nicht widerrufen werden. Er gehört zu einer Organisation, die Sie nicht verwalten.');
    });
});

describe('groupOptionsFor', () => {
    const groups = [
        { id: 'g1', name: 'Interne Pakete', organization_id: 'o1' },
        { id: 'g2', name: 'Kunden-Releases', organization_id: 'o2' },
    ];

    it('keeps only the registries of the organization', () => {
        expect(groupOptionsFor(groups, 'o1')).toEqual([{ value: 'g1', label: 'Interne Pakete' }]);
    });

    it('offers every registry without an organization', () => {
        expect(groupOptionsFor(groups, null)).toEqual([
            { value: 'g1', label: 'Interne Pakete' },
            { value: 'g2', label: 'Kunden-Releases' },
        ]);
    });
});

describe('groupHint', () => {
    it('is null without an organization', () => {
        expect(groupHint(null)).toBeNull();
    });

    it('names the organization', () => {
        expect(groupHint('Acme GmbH')).toBe('Nur Registries von Acme GmbH. Ein Wechsel der Organisation setzt die Registry zurück.');
    });
});

describe('revokedOn', () => {
    it('words the day in German format', () => {
        expect(revokedOn('2026-12-10')).toBe('am 10.12.2026');
    });
});

describe('status', () => {
    it('lists the three states', () => {
        expect(TOKEN_STATUS_OPTIONS).toEqual([
            { value: 'active', label: 'Aktiv' },
            { value: 'expired', label: 'Abgelaufen' },
            { value: 'revoked', label: 'Widerrufen' },
        ]);
    });

    it('starts at active (V68)', () => {
        expect(TOKEN_STATUS_DEFAULT).toBe('active');
    });

    it('puts „Alle“ first, with the value the table state knows', () => {
        expect(tokenStatusChoices()[0]).toEqual({ value: FILTER_ALL, label: 'Alle' });
        expect(tokenStatusChoices()).toHaveLength(4);
    });

    it('matches every row for „all“ and the row`s own status otherwise', () => {
        expect(tokenStatusMatches({ status: 'revoked' }, FILTER_ALL)).toBe(true);
        expect(tokenStatusMatches({ status: 'revoked' }, 'revoked')).toBe(true);
        expect(tokenStatusMatches({ status: 'expired' }, 'active')).toBe(false);
    });
});

describe('copy', () => {
    it('words the badges', () => {
        expect(TOKEN_BADGES).toEqual({
            personal: 'Persönlich',
            scanner: 'Scanner',
            scannerNote: 'automatisch angelegt',
            expired: 'abgelaufen',
            revoked: 'widerrufen',
        });
    });

    it('says Registry wherever the page said Gruppe (V34)', () => {
        expect(INDEX_COPY.columns.group).toBe('Registry');
        expect(INDEX_COPY.groupFilter).toBe('Registry');
        expect(INDEX_COPY.allGroups).toBe('Alle Registries');
        expect(FORM_COPY.group).toBe('Registry');
        expect(FORM_COPY.allGroups).toBe('Alle Registries');
    });

    it('words the index', () => {
        expect(INDEX_COPY).toMatchObject({
            title: 'Tokens',
            add: 'Token erstellen',
            filterLabel: 'Tokens filtern',
            searchPlaceholder: 'Suchen…',
            searchLabel: 'Nach Name suchen',
            all: 'Alle',
            reset: 'Zurücksetzen',
            empty: 'Noch keine Tokens erstellt.',
            filteredEmpty: 'Keine Treffer für diese Filter.',
            never: 'nie',
        });
        expect(INDEX_COPY.columns).toEqual({
            name: 'Name',
            organization: 'Organisation',
            group: 'Registry',
            ability: 'Recht',
            last_used_at: 'Zuletzt genutzt',
            expires_at: 'Läuft ab',
        });
    });

    it('words the form', () => {
        expect(FORM_COPY).toMatchObject({
            title: 'Token erstellen',
            crumbIndex: 'Tokens',
            crumbCreate: 'Erstellen',
            name: 'Name',
            organization: 'Organisation',
            ability: 'Recht',
            expires: 'Läuft ab',
            expiresHint: 'Nie · 30 Tage · 90 Tage · 365 Tage, wie auf der Registry-Seite.',
            namePlaceholder: 'kadenz-ci',
            choose: 'Bitte wählen',
            cancel: 'Abbrechen',
            create: 'Erstellen',
        });
    });
});

describe('tokenEmptyText', () => {
    it('says no tokens exist only when none exist', () => {
        expect(tokenEmptyText(false, false)).toBe('Noch keine Tokens erstellt.');
        expect(tokenEmptyText(false, true)).toBe('Noch keine Tokens erstellt.');
    });

    it('tells the default status from a narrowed list', () => {
        expect(tokenEmptyText(true, false)).toBe('Keine aktiven Tokens.');
        expect(tokenEmptyText(true, true)).toBe('Keine Treffer für diese Filter.');
    });
});
