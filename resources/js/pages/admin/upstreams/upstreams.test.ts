import { describe, expect, it } from 'vitest';
import { DELETE_UPSTREAM_FAILED, deleteUpstreamDialog, INDEX_COPY } from './upstreams';

const CONSEQUENCE = 'Die Registry fragt diesen Upstream danach nicht mehr. Ein gespeicherter Token geht mit.';

describe('deleteUpstreamDialog', () => {
    it('names the upstream by its URL and says where it belongs', () => {
        expect(deleteUpstreamDialog('https://npm.intern.example.test/pfad', 'npm', 'Interne Pakete')).toEqual({
            title: 'Upstream wirklich löschen?',
            subject: 'https://npm.intern.example.test/pfad',
            description: `npm · Registry Interne Pakete ${CONSEQUENCE}`,
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('leaves the registry out when the upstream has none', () => {
        const words = deleteUpstreamDialog('https://repo.packagist.org', 'composer', null);

        expect(words.description).toBe(`composer ${CONSEQUENCE}`);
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
