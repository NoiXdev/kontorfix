import { describe, expect, it } from 'vitest';
import { PICKER_COPY, SEARCH_LIMIT, searchLimitHint, withoutPicked } from './packagePicker';

describe('searchLimitHint', () => {
    it('says nothing below the limit', () => {
        expect(searchLimitHint(0)).toBeNull();
        expect(searchLimitHint(7)).toBeNull();
    });

    it('says the list is cut off when the search returns the limit', () => {
        // The server returns at most SEARCH_LIMIT hits, so a full page may hide more.
        expect(SEARCH_LIMIT).toBe(8);
        expect(searchLimitHint(8)).toBe('Die ersten 8 Treffer. Suche genauer eingeben für weitere.');
    });

    it('says the same for a count above the limit', () => {
        expect(searchLimitHint(9)).toBe('Die ersten 8 Treffer. Suche genauer eingeben für weitere.');
    });
});

describe('withoutPicked', () => {
    const a = { id: 'a', name: 'acme/a' };
    const b = { id: 'b', name: 'acme/b' };
    const c = { id: 'c', name: 'acme/c' };

    it('drops the results already picked, keeping the order of the rest', () => {
        expect(withoutPicked([a, b, c], [b])).toEqual([a, c]);
    });

    it('keeps every result when nothing is picked', () => {
        expect(withoutPicked([a, b], [])).toEqual([a, b]);
    });

    it('matches by id, not by object identity', () => {
        expect(withoutPicked([a, b], [{ ...a }])).toEqual([b]);
    });
});

describe('PICKER_COPY', () => {
    it('keeps the sentences of the picker unchanged', () => {
        expect(PICKER_COPY.searchFailed).toBe('Suche fehlgeschlagen — bitte erneut versuchen.');
        expect(PICKER_COPY.noHits).toBe('Keine Treffer im Pool.');
        expect(PICKER_COPY.createFailed).toBe('Anlegen fehlgeschlagen — bitte erneut versuchen.');
        expect(PICKER_COPY.nothingPicked).toBe('Noch keine Pakete zugewiesen.');
        expect(PICKER_COPY.noTags).toBe('Keine Tags gefunden — nach dem Anlegen wird trotzdem synchronisiert.');
    });

    it('names the remove button after the package', () => {
        expect(PICKER_COPY.remove('acme/kern')).toBe('acme/kern entfernen');
    });

    it('labels the name field after the probe by whether a name was found', () => {
        expect(PICKER_COPY.probedNameLabel(true)).toBe('Name (gefunden)');
        expect(PICKER_COPY.probedNameLabel(false)).toBe('Name (nicht gefunden — bitte angeben)');
    });

    it('lists at most eight versions', () => {
        expect(PICKER_COPY.versions(['1.0.0', '1.1.0'])).toBe('2 Version(en): 1.0.0, 1.1.0');
        const many = Array.from({ length: 9 }, (_, i) => `1.${i}.0`);
        expect(PICKER_COPY.versions(many)).toBe('9 Version(en): 1.0.0, 1.1.0, 1.2.0, 1.3.0, 1.4.0, 1.5.0, 1.6.0, 1.7.0 …');
    });

    it('gives each publish-based type its name placeholder and upload command', () => {
        expect(PICKER_COPY.publishNamePlaceholder('npm')).toBe('@scope/name');
        expect(PICKER_COPY.publishNamePlaceholder('docker')).toBe('meinapp');
        expect(PICKER_COPY.publishNamePlaceholder('python')).toBe('projektname');
        expect(PICKER_COPY.publishCommand('npm')).toBe('npm publish');
        expect(PICKER_COPY.publishCommand('docker')).toBe('docker push');
        expect(PICKER_COPY.publishCommand('python')).toBe('twine upload');
    });
});
