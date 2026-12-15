import { describe, expect, it } from 'vitest';
import {
    canSaveLicence,
    LICENCE_EXPLANATION,
    LICENCE_FIELDS,
    LICENCE_PLACEHOLDERS,
    licencePreviewLines,
    OPEN_END_LABEL,
    pickerErrorPlacement,
} from './lizenzEditor';

describe('LICENCE_FIELDS', () => {
    it('states that the upper bound is exclusive and the lower one inclusive', () => {
        expect(LICENCE_FIELDS).toEqual({
            availableUntil: 'Verfügbar bis (leer = unbegrenzt)',
            versionMin: 'Version ab (inkl.)',
            versionMax: 'Version bis (exkl.)',
        });
    });

    it('suggests the next line as the exclusive bound, not the last patch below it', () => {
        expect(LICENCE_PLACEHOLDERS).toEqual({ versionMin: 'z. B. 1.0.0', versionMax: 'z. B. 2.0.0' });
    });

    it('names the open end the way the tables do', () => {
        expect(OPEN_END_LABEL).toBe('unbegrenzt');
    });
});

describe('LICENCE_EXPLANATION', () => {
    it('keeps the sentence that tells removing from expiring', () => {
        expect(LICENCE_EXPLANATION).toBe(
            'Die Lizenz wird über die organisationsweite Quelle ausgeliefert und ist zugleich die Obergrenze für ' +
                'jede Registry dieser Organisation. Eine Lizenz zu entfernen ist nicht dasselbe, wie sie ablaufen zu ' +
                'lassen: Entfernen hebt nur die Obergrenze auf, Ablaufen entzieht das Paket überall.',
        );
    });
});

describe('licencePreviewLines', () => {
    it('says the licence changes nothing when no registry of the organisation carries the package', () => {
        expect(licencePreviewLines({ registries: [], narrowed_count: 0, emptied_count: 0 })).toEqual({
            summary: 'Keine Registry dieser Organisation führt dieses Paket — diese Lizenz ändert an bestehenden Zuordnungen nichts.',
            danger: false,
            rows: [],
        });
    });

    it('counts the narrowed registries and names each one', () => {
        const lines = licencePreviewLines({
            registries: [
                { id: 'a', name: 'Produktion', narrowed: true, emptied: false },
                { id: 'b', name: 'Staging', narrowed: false, emptied: false },
            ],
            narrowed_count: 1,
            emptied_count: 0,
        });

        expect(lines).toEqual({
            summary: 'Wirkung auf bestehende Zuordnungen: 1 eingegrenzt, 0 ohne verbleibende Version.',
            danger: false,
            rows: ['Produktion — wird eingegrenzt', 'Staging — unverändert'],
        });
    });

    it('is a danger once a registry would serve nothing', () => {
        const lines = licencePreviewLines({
            registries: [{ id: 'a', name: 'Produktion', narrowed: false, emptied: true }],
            narrowed_count: 0,
            emptied_count: 1,
        });

        expect(lines).toEqual({
            summary: 'Wirkung auf bestehende Zuordnungen: 0 eingegrenzt, 1 ohne verbleibende Version.',
            danger: true,
            rows: ['Produktion — liefert dann nichts mehr'],
        });
    });
});

describe('canSaveLicence', () => {
    it('needs a picked target to create', () => {
        expect(canSaveLicence('create', null, false)).toBe(false);
        expect(canSaveLicence('create', 'org-1', false)).toBe(true);
    });

    it('needs no pick to edit, since the target is fixed', () => {
        expect(canSaveLicence('edit', null, false)).toBe(true);
    });

    it('is off while a save is under way', () => {
        expect(canSaveLicence('create', 'org-1', true)).toBe(false);
        expect(canSaveLicence('edit', null, true)).toBe(false);
    });
});

describe('pickerErrorPlacement', () => {
    it('puts the error under the picker where there is one, and in a callout where it is hidden', () => {
        expect(pickerErrorPlacement('create')).toBe('field');
        expect(pickerErrorPlacement('edit')).toBe('callout');
    });
});
