import { describe, expect, it } from 'vitest';
import { deleteLabel, deleteSourceDialog, editLabel, sourceCountLabel, tokenPlaceholder, typeLockedReason } from './mirrorSources';

describe('typeLockedReason', () => {
    it('is null while no package uses the source', () => {
        expect(typeLockedReason(0)).toBeNull();
    });

    it('says the server sentence in the singular', () => {
        expect(typeLockedReason(1)).toBe('Der Typ kann nicht geändert werden, solange 1 Paket diese Quelle nutzt.');
    });

    it('says the server sentence in the plural', () => {
        expect(typeLockedReason(14)).toBe('Der Typ kann nicht geändert werden, solange 14 Pakete diese Quelle nutzen.');
    });
});

describe('deleteSourceDialog', () => {
    const base = { name: 'npm intern', url: 'https://npm.acme.example/registry/' };

    it('names the source, its URL and that no package is affected', () => {
        expect(deleteSourceDialog({ ...base, packagesCount: 0 })).toEqual({
            title: 'Mirror-Quelle wirklich löschen?',
            subject: 'npm intern',
            description: 'https://npm.acme.example/registry/. Kein Paket nutzt diese Quelle.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says the singular consequence', () => {
        expect(deleteSourceDialog({ ...base, packagesCount: 1 }).description).toBe(
            'https://npm.acme.example/registry/. 1 Paket verliert seine Quelle und schlägt bei der nächsten Synchronisierung fehl, bis es eine neue Quelle erhält.',
        );
    });

    it('says the plural consequence', () => {
        expect(deleteSourceDialog({ ...base, packagesCount: 14 }).description).toBe(
            'https://npm.acme.example/registry/. 14 Pakete verlieren ihre Quelle und schlagen bei der nächsten Synchronisierung fehl, bis sie eine neue Quelle erhalten.',
        );
    });
});

describe('tokenPlaceholder', () => {
    it('says no authentication on create', () => {
        expect(tokenPlaceholder('create', false)).toBe('leer = keine Authentifizierung');
    });

    it('says a token is stored on edit', () => {
        expect(tokenPlaceholder('edit', true)).toBe('Ein Token ist gespeichert.');
    });

    it('says no token is stored on edit', () => {
        expect(tokenPlaceholder('edit', false)).toBe('Kein Token gespeichert.');
    });
});

describe('sourceCountLabel', () => {
    it('counts all of them with a plural', () => {
        expect(sourceCountLabel(4, 4)).toBe('4 Mirror-Quellen');
    });

    it('counts one in the singular', () => {
        expect(sourceCountLabel(1, 1)).toBe('1 Mirror-Quelle');
    });

    it('says how many match when filtered', () => {
        expect(sourceCountLabel(2, 4)).toBe('2 von 4');
    });
});

describe('row labels', () => {
    it('names the source in each action', () => {
        expect(editLabel('npm intern')).toBe('npm intern bearbeiten');
        expect(deleteLabel('npm intern')).toBe('npm intern löschen');
    });
});
