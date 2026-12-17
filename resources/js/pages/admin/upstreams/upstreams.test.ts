import { describe, expect, it } from 'vitest';
import { DELETE_UPSTREAM_FAILED, deleteUpstreamDialog, FORM_COPY, INDEX_COPY, upstreamCountLabel } from './upstreams';

const CONSEQUENCE = 'Die Registry fragt diesen Upstream danach nicht mehr. Ein gespeicherter Token geht mit.';

describe('deleteUpstreamDialog', () => {
    it('names the upstream by its URL and says where it belongs', () => {
        expect(deleteUpstreamDialog('https://npm.intern.example.test/pfad', 'npm', 'Interne Pakete')).toEqual({
            title: 'Upstream wirklich löschen?',
            subject: 'https://npm.intern.example.test/pfad',
            description: `npm · Registry Interne Pakete. ${CONSEQUENCE}`,
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('leaves the registry out when the upstream has none', () => {
        const words = deleteUpstreamDialog('https://repo.packagist.org', 'composer', null);

        expect(words.description).toBe(`composer. ${CONSEQUENCE}`);
    });
});

describe('DELETE_UPSTREAM_FAILED', () => {
    it('has a sentence for a refused or failed delete', () => {
        expect(DELETE_UPSTREAM_FAILED).toBe('Der Upstream konnte nicht gelöscht werden.');
    });
});

describe('INDEX_COPY', () => {
    it('says Registry wherever the page said Gruppe (V34)', () => {
        expect(INDEX_COPY.columns.group).toBe('Registry');
        expect(INDEX_COPY.groupFilter).toBe('Registry');
    });
});

describe('FORM_COPY', () => {
    it('words the two titles and the field labels', () => {
        expect(FORM_COPY).toMatchObject({
            createTitle: 'Upstream hinzufügen',
            editTitle: 'Upstream bearbeiten',
            registry: 'Registry',
            type: 'Typ',
            url: 'URL',
            policy: 'Policy',
            authToken: 'Auth-Token',
            priority: 'Priorität',
            allowlist: 'Allowlist (ein Paket pro Zeile)',
        });
    });

    it('words the placeholders', () => {
        expect(FORM_COPY).toMatchObject({
            urlPlaceholder: 'https://repo.packagist.org',
            authTokenPlaceholder: 'für private Upstreams',
            authTokenKeepPlaceholder: 'Leer lassen, um den bestehenden Token zu behalten',
            registryPlaceholder: 'Bitte wählen',
        });
    });

    it('words the switches, the hints and the fixed-registry note', () => {
        expect(FORM_COPY).toMatchObject({
            removeToken: 'Gespeicherten Token entfernen',
            enabled: 'Aktiv',
            enabledHint: 'Ein inaktiver Upstream wird nicht gefragt. Die Einstellungen bleiben erhalten.',
            strictHint: 'Strict holt nur Pakete aus der Allowlist.',
            registryFixed: 'lässt sich nachträglich nicht ändern',
        });
    });

    it('words the buttons', () => {
        expect(FORM_COPY).toMatchObject({
            create: 'Anlegen',
            save: 'Speichern',
            cancel: 'Abbrechen',
            back: 'Zurück zur Liste',
            more: 'Mehr',
            less: 'Weniger',
        });
    });

    it('says Registry, never Gruppe (V34)', () => {
        expect(JSON.stringify(FORM_COPY)).not.toContain('Gruppe');
    });
});

describe('upstreamCountLabel', () => {
    it('counts the upstreams, or says how many of them match', () => {
        expect(upstreamCountLabel(3, 3)).toBe('3 Upstreams');
        expect(upstreamCountLabel(1, 1)).toBe('1 Upstream');
        expect(upstreamCountLabel(0, 0)).toBe('0 Upstreams');
        expect(upstreamCountLabel(1, 3)).toBe('1 von 3');
    });
});
