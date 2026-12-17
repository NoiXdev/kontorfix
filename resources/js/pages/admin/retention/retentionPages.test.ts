import { describe, expect, it } from 'vitest';
import { NO_SPACE_FREED_YET } from './policies';
import {
    APPLY_FAILED,
    APPLY_RETRY_LABELS,
    applyPolicyDialog,
    DELETE_POLICY_FAILED,
    DELETE_POLICY_REFUSED,
    deletePolicyDialog,
    DRY_RUN_TILES,
    NO_GOVERNED,
    NO_TAGS_ROW,
    pickerBoundHint,
    POLICY_FORM_COPY,
    reportLine,
    repositoryCount,
    RETENTION_INDEX_COPY,
    truncationNotice,
} from './retentionPages';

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

describe('POLICY_FORM_COPY', () => {
    it('keeps the words the policy form had before', () => {
        expect(POLICY_FORM_COPY.createTitle).toBe('Neue Richtlinie');
        expect(POLICY_FORM_COPY.editTitle).toBe('Richtlinie bearbeiten');
        expect(POLICY_FORM_COPY.headTitle('Nur Releases')).toBe('Richtlinie: Nur Releases');
        expect(POLICY_FORM_COPY.crumbCreate).toBe('Neu');
        expect(POLICY_FORM_COPY.crumbEdit).toBe('Bearbeiten');
        expect(POLICY_FORM_COPY.lead).toBe(
            'Eine Richtlinie entscheidet, welche Tags erhalten bleiben. Alles, was keine Regel behält, wird beim nächsten Lauf entfernt.',
        );
        expect(POLICY_FORM_COPY.name).toBe('Name');
        expect(POLICY_FORM_COPY.namePlaceholder).toBe('z. B. Standard, Nur Releases');
        expect(POLICY_FORM_COPY.publish).toBe('Für alle Organisationen veröffentlichen');
        expect(POLICY_FORM_COPY.publishHint).toBe(
            'Veröffentlichte Richtlinien kann jede Organisation ihren eigenen Repositories zuweisen — nur lesend, bearbeiten kann sie ' +
                'weiterhin ausschließlich der Betreiber.',
        );
        expect(POLICY_FORM_COPY.save).toBe('Speichern');
        expect(POLICY_FORM_COPY.cancel).toBe('Abbrechen');
    });

    it('keeps the words of the preview', () => {
        expect(POLICY_FORM_COPY.preview).toBe('Probelauf');
        expect(POLICY_FORM_COPY.repository).toBe('Repository');
        expect(POLICY_FORM_COPY.pickPlaceholder).toBe('Bitte wählen');
        expect(POLICY_FORM_COPY.runPreview).toBe('Probelauf starten');
        expect(POLICY_FORM_COPY.running).toBe('Läuft …');
        expect(POLICY_FORM_COPY.pickRepository).toBe('Repository wählen, um zu sehen, welche Tags entfernt würden.');
        expect(POLICY_FORM_COPY.previewFailed).toBe('Der Probelauf ist fehlgeschlagen.');
    });
});

describe('pickerBoundHint', () => {
    it('says nothing below the cap', () => {
        expect(pickerBoundHint(0)).toBeNull();
        expect(pickerBoundHint(199)).toBeNull();
    });

    it('states the cap once the list may be cut', () => {
        expect(pickerBoundHint(200)).toBe('Die ersten 200 Docker-Repositories, nach Name.');
        expect(pickerBoundHint(201)).toBe('Die ersten 200 Docker-Repositories, nach Name.');
    });
});

describe('repositoryCount', () => {
    it.each([
        [0, '0 Repositories'],
        [1, '1 Repository'],
        [2, '2 Repositories'],
    ])('%i', (n, text) => expect(repositoryCount(n)).toBe(text));
});

describe('DRY_RUN_TILES', () => {
    it('names the three tiles', () => {
        expect(DRY_RUN_TILES).toEqual({ removed: 'Würden entfernt', kept: 'Bleiben erhalten', evaluated: 'Ausgewertet' });
    });
});

describe('truncationNotice', () => {
    it('uses the singular for one', () => {
        expect(truncationNotice(1)).toBe(
            '1 weiteres Repository fällt ebenfalls unter diese Richtlinie, wurde hier aber nicht ausgewertet. Der echte Lauf erfasst alle.',
        );
    });

    it.each([2, 14])('uses the plural for %i', (n) => {
        expect(truncationNotice(n)).toBe(
            `${n} weitere Repositories fallen ebenfalls unter diese Richtlinie, wurden hier aber nicht ausgewertet. Der echte Lauf erfasst alle.`,
        );
    });
});

describe('reportLine', () => {
    it.each([
        [0, 0, '0 entfernt · 0 bleiben'],
        [3, 1, '3 entfernt · 1 bleibt'],
        [1, 2, '1 entfernt · 2 bleiben'],
    ])('%i removed, %i kept', (removed, kept, text) => expect(reportLine(removed, kept)).toBe(text));
});

describe('applyPolicyDialog', () => {
    const tail = 'Beim Anwenden wird neu ausgewertet — pusht jemand zwischenzeitlich, zählt der Stand von jetzt.';

    it('names the policy and carries the fixed labels and warning', () => {
        expect(applyPolicyDialog('Standard', 2, 0)).toMatchObject({
            title: 'Richtlinie „Standard“ anwenden?',
            warning: NO_SPACE_FREED_YET,
            confirmLabel: 'Anwenden',
            cancelLabel: 'Abbrechen',
        });
    });

    it.each([
        [0, '0 Tags werden entfernt.'],
        [1, '1 Tag wird entfernt.'],
        [2, '2 Tags werden entfernt.'],
    ])('says it exactly when nothing is cut (%i removed)', (removed, head) => {
        expect(applyPolicyDialog('x', removed, 0).description).toBe(`${head} ${tail}`);
    });

    it.each([
        [1, 1, 'Mindestens 1 Tag wird entfernt — 1 Repository ist darin noch nicht gezählt.'],
        [2, 14, 'Mindestens 2 Tags werden entfernt — 14 Repositories sind darin noch nicht gezählt.'],
        [0, 14, 'Mindestens 0 Tags werden entfernt — 14 Repositories sind darin noch nicht gezählt.'],
    ])('says „mindestens“ when cut (%i removed, %i cut)', (removed, truncated, head) => {
        expect(applyPolicyDialog('x', removed, truncated).description).toBe(`${head} ${tail}`);
    });
});

describe('dry-run sentences', () => {
    it('keeps the failure and empty words', () => {
        expect(APPLY_FAILED).toBe(
            'Das Anwenden ist fehlgeschlagen. Es wurde nichts oder nur ein Teil entfernt; der Probelauf zeigt den aktuellen Stand.',
        );
        expect(NO_GOVERNED).toBe('Kein Repository fällt unter diese Richtlinie.');
        expect(NO_TAGS_ROW).toBe('Keine Tags.');
    });
});

describe('APPLY_RETRY_LABELS', () => {
    it('names the retry and the close of a failed apply', () => {
        expect(APPLY_RETRY_LABELS).toEqual({ confirm: 'Erneut versuchen', cancel: 'Schließen' });
    });
});
