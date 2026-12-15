import { describe, expect, it } from 'vitest';
import {
    FINDINGS_COLUMNS,
    FINDINGS_TABLE_LABEL,
    findingsHiddenNote,
    findingsToggleLabel,
    hiddenFindings,
    NO_FIX_AVAILABLE,
    SCAN_BLOCKED,
    SCAN_CLEAN,
    SCAN_NOT_CHECKED,
    scanGraceNote,
    scanStaleNote,
} from './scanFindings';

describe('scan findings copy', () => {
    it('says an unchecked image is unchecked, never clean', () => {
        expect(SCAN_NOT_CHECKED).toBe('Noch nicht geprüft');
        expect(SCAN_CLEAN).toBe('Keine bekannten Schwachstellen');
    });

    it('states a blocked image and the day a grace period ends', () => {
        expect(SCAN_BLOCKED).toBe('Dieses Image wird von dieser Registry nicht mehr ausgeliefert.');
        expect(scanGraceNote('2026-12-20')).toBe('Ab 20.12.2026 wird dieses Image nicht mehr ausgeliefert.');
    });

    it('names a stale verdict, with the error only when there is one', () => {
        expect(scanStaleNote('vor 3 Tagen', null)).toBe('Letzte erfolgreiche Prüfung: vor 3 Tagen — seither ist keine Prüfung mehr gelungen.');
        expect(scanStaleNote('vor 3 Tagen', 'Zeitüberschreitung')).toBe(
            'Letzte erfolgreiche Prüfung: vor 3 Tagen — seither ist keine Prüfung mehr gelungen: Zeitüberschreitung.',
        );
    });

    it('labels the toggle with the verdict total, the noun agreeing', () => {
        expect(findingsToggleLabel(false, 11)).toBe('11 Funde anzeigen');
        expect(findingsToggleLabel(false, 1)).toBe('1 Fund anzeigen');
        expect(findingsToggleLabel(true, 11)).toBe('Funde ausblenden');
        expect(findingsToggleLabel(true, 1)).toBe('Fund ausblenden');
    });

    it('counts what a capped list leaves out, never below zero', () => {
        expect(hiddenFindings(40, 25)).toBe(15);
        expect(hiddenFindings(3, 3)).toBe(0);
        expect(hiddenFindings(undefined, 3)).toBe(0);
        expect(findingsHiddenNote(15)).toBe('… und 15 weitere.');
    });

    it('heads the table in the established order', () => {
        expect(FINDINGS_COLUMNS).toEqual(['Schweregrad', 'Kennung', 'Paket', 'Installiert', 'Behoben in', 'Bekannt seit']);
        expect(NO_FIX_AVAILABLE).toBe('kein Fix verfügbar');
        expect(FINDINGS_TABLE_LABEL).toBe('Funde');
    });
});
