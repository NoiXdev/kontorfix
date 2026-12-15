import { describe, expect, it } from 'vitest';
import { DELETE_REFUSED, deleteRegistryDialog, INDEX_COPY, registryCountLabel } from './registries';

const DESCRIPTION =
    'Mit ihr gehen die Paket-Zuweisungen (die Pakete selbst bleiben), ihre Domains, Upstreams und alle Tokens, die nur für diese Registry gelten. Clients, die sie nutzen, erhalten danach einen 404.';

describe('deleteRegistryDialog', () => {
    it('names the registry and what goes with it, and warns it cannot be undone', () => {
        const words = deleteRegistryDialog('Kunden-Releases', '/r/acme/releases', 0);

        expect(words.title).toBe('Registry wirklich löschen?');
        expect(words.subject).toBe('Kunden-Releases · /r/acme/releases');
        expect(words.description).toBe(DESCRIPTION);
        expect(words.warning).toBe('Das lässt sich nicht rückgängig machen.');
        expect(words.blocked).toBe(false);
    });

    it('refuses up front while operator-provided packages are assigned, in the plural', () => {
        const words = deleteRegistryDialog('Kunden-Releases', '/r/acme/releases', 2);

        expect(words.blocked).toBe(true);
        expect(words.description).toBe(DESCRIPTION);
        expect(words.warning).toBe(
            'Diese Registry führt 2 vom Betreiber bereitgestellte Pakete. Über deren Zuweisung entscheidet der Betreiber, daher kann sie nicht gelöscht werden.',
        );
    });

    it('uses the singular for one locked package', () => {
        const words = deleteRegistryDialog('Basis', '/r/acme/basis', 1);

        expect(words.blocked).toBe(true);
        expect(words.warning).toBe(
            'Diese Registry führt 1 vom Betreiber bereitgestelltes Paket. Über deren Zuweisung entscheidet der Betreiber, daher kann sie nicht gelöscht werden.',
        );
    });
});

describe('registryCountLabel', () => {
    it('counts the registries while nothing is filtered out', () => {
        expect(registryCountLabel(9, 9)).toBe('9 Registries');
        expect(registryCountLabel(1, 1)).toBe('1 Registry');
        expect(registryCountLabel(0, 0)).toBe('0 Registries');
    });

    it('reads "x von y" while a filter hides some', () => {
        expect(registryCountLabel(3, 9)).toBe('3 von 9');
    });
});

describe('INDEX_COPY', () => {
    it('puts the URL form into the lead', () => {
        expect(INDEX_COPY.lead('/r/<organisation>/<slug>')).toBe('Jede Registry hat einen eigenen /r/<organisation>/<slug>-Endpunkt.');
    });

    it('says Registry everywhere, never Gruppe (V34)', () => {
        expect(INDEX_COPY.title).toBe('Registries');
        expect(INDEX_COPY.create).toBe('Neue Registry');
        expect(INDEX_COPY.empty).toBe('Noch keine Registries angelegt.');
        expect(INDEX_COPY.filteredEmpty).toBe('Keine Treffer für diese Filter.');
        expect(JSON.stringify(INDEX_COPY) + INDEX_COPY.lead('x') + DELETE_REFUSED).not.toMatch(/Gruppe/);
        expect(JSON.stringify(deleteRegistryDialog('a', '/r/a/b', 2))).not.toMatch(/Gruppe/);
    });
});
