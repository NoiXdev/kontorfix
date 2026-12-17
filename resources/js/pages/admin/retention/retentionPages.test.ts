import { describe, expect, it } from 'vitest';
import { DELETE_POLICY_FAILED, DELETE_POLICY_REFUSED, deletePolicyDialog, RETENTION_INDEX_COPY } from './retentionPages';

describe('deletePolicyDialog', () => {
    it('names the policy and says what happens to the packages that use it', () => {
        expect(deletePolicyDialog('Nur Releases')).toEqual({
            title: 'Richtlinie löschen?',
            subject: 'Nur Releases',
            description: 'Pakete, die sie nutzen, behalten danach alle Tags.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('DELETE_POLICY_REFUSED', () => {
    it('is the sentence the server answers a delete of the instance default with', () => {
        expect(DELETE_POLICY_REFUSED).toBe(
            'Diese Richtlinie ist die Instanz-Vorgabe. Bitte zuerst die Vorgabe in den Systemeinstellungen entfernen.',
        );
    });
});

describe('DELETE_POLICY_FAILED', () => {
    it('has a sentence for any other failed delete', () => {
        expect(DELETE_POLICY_FAILED).toBe('Die Richtlinie konnte nicht gelöscht werden.');
    });
});

describe('RETENTION_INDEX_COPY', () => {
    it('keeps the words the page had before', () => {
        expect(RETENTION_INDEX_COPY.title).toBe('Aufbewahrungsrichtlinien');
        expect(RETENTION_INDEX_COPY.add).toBe('Neue Richtlinie');
        expect(RETENTION_INDEX_COPY.columns).toEqual({ name: 'Name', rules: 'Regeln', repositories: 'Repositories' });
        expect(RETENTION_INDEX_COPY.instanceDefault).toBe('Instanz-Vorgabe');
        expect(RETENTION_INDEX_COPY.published).toBe('Veröffentlicht');
        expect(RETENTION_INDEX_COPY.readOnly).toBe('nur lesend');
        expect(RETENTION_INDEX_COPY.deleteBlocked).toBe('Instanz-Vorgabe — zuerst in den Systemeinstellungen entfernen.');
        expect(RETENTION_INDEX_COPY.deleteUnavailable).toBe('Löschen nicht möglich');
        expect(RETENTION_INDEX_COPY.dryRunLabel('Standard')).toBe('Probelauf für Standard');
        expect(RETENTION_INDEX_COPY.editLabel('Standard')).toBe('Standard bearbeiten');
        expect(RETENTION_INDEX_COPY.deleteLabel('Standard')).toBe('Standard löschen');
    });
});
