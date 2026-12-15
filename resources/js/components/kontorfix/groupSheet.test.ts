import { describe, expect, it } from 'vitest';
import { SHEET_COPY, slugFromName } from './groupSheet';

describe('slugFromName', () => {
    it('lowercases and joins words with a dash', () => {
        expect(slugFromName('Kadenz GmbH')).toBe('kadenz-gmbh');
    });

    it('drops non-ascii letters and trims the dashes at both ends', () => {
        expect(slugFromName('  Ä--b ')).toBe('b');
    });

    it('collapses a run of other characters into one dash', () => {
        expect(slugFromName('a / b__c')).toBe('a-b-c');
    });

    it('gives an empty slug for a name without ascii letters or digits', () => {
        expect(slugFromName('ÄÖÜ')).toBe('');
        expect(slugFromName('')).toBe('');
    });
});

describe('SHEET_COPY', () => {
    it('names the sheet a registry, never a group', () => {
        expect(SHEET_COPY.title).toBe('Neue Registry');
        expect(JSON.stringify(SHEET_COPY)).not.toMatch(/Gruppe/);
    });
});
