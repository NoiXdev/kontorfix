import { NO_SPACE_FREED_YET } from '@/pages/admin/retention/policies';
import { describe, expect, it } from 'vitest';
import {
    APPLY_LABEL,
    applyDialog,
    ASSIGN_LABEL,
    DECISION_COLUMNS,
    decisionBadge,
    DRY_RUN_TABLE_LABEL,
    DRY_RUN_TITLE,
    dryRunLine,
    formatPushedAt,
    INLINE_RULES_NOTE,
    inlineToggleLabel,
    INSTANCE_DEFAULT_CHOICE,
    INSTANCE_DEFAULT_OPTION,
    NO_POLICY_RESOLVED,
    NO_TAGS,
    POLICY_LABEL,
    policyChoices,
    policyFromChoice,
    PREVIEW_LOADING,
    PREVIEW_TABLE_LABEL,
    PREVIEW_TITLE,
    REMOVE_FAILED,
    REMOVE_INLINE_LABEL,
    removeInlineDialog,
    SAVE_FAILED,
    SAVE_INLINE_LABEL,
    tagCount,
    tierLabel,
} from './dockerRetention';

describe('the resolved policy', () => {
    it('names each tier in the words the card had', () => {
        expect(tierLabel('inline')).toBe('eigene Regeln, nur dieses Repository');
        expect(tierLabel('package')).toBe('diesem Repository zugewiesen');
        expect(tierLabel('instance')).toBe('geerbt von der Instanz-Vorgabe');
    });

    it('keeps the sentence for no policy', () => {
        expect(NO_POLICY_RESOLVED).toBe(
            'Keine Richtlinie aufgelöst — es wird nichts entfernt. Alle Tags bleiben, bis eine Richtlinie zugewiesen oder eine Instanz-Vorgabe gesetzt wird.',
        );
    });
});

describe('the policy select', () => {
    it('offers the instance default first, under a value of its own', () => {
        expect(INSTANCE_DEFAULT_OPTION).toBe('Instanz-Vorgabe (keine eigene Richtlinie)');
        expect(policyChoices([{ id: 'p1', name: 'Knapp' }])).toEqual([
            { value: INSTANCE_DEFAULT_CHOICE, label: INSTANCE_DEFAULT_OPTION },
            { value: 'p1', label: 'Knapp' },
        ]);
        expect(INSTANCE_DEFAULT_CHOICE).not.toBe('');
    });

    it('sends null for the instance default and the id otherwise', () => {
        expect(policyFromChoice(INSTANCE_DEFAULT_CHOICE)).toBeNull();
        expect(policyFromChoice('')).toBeNull();
        expect(policyFromChoice('p1')).toBe('p1');
    });
});

describe('the own rules', () => {
    it('keeps the note, the toggle words and the failure texts', () => {
        expect(INLINE_RULES_NOTE).toBe('Eigene Regeln gelten nur für dieses Repository und gehen jeder Richtlinie vor.');
        expect(inlineToggleLabel(true, true)).toBe('Eigene Regeln ausblenden');
        expect(inlineToggleLabel(true, false)).toBe('Eigene Regeln ausblenden');
        expect(inlineToggleLabel(false, true)).toBe('Eigene Regeln bearbeiten');
        expect(inlineToggleLabel(false, false)).toBe('Eigene Regeln anlegen');
        expect(SAVE_FAILED).toBe('Speichern fehlgeschlagen.');
        expect(REMOVE_FAILED).toBe('Entfernen fehlgeschlagen.');
        expect(PREVIEW_TITLE).toBe('Vorschau (ungespeichert)');
    });

    it('asks before removing them, naming the repository', () => {
        expect(removeInlineDialog('acme/webapp')).toEqual({
            title: 'Eigene Regeln entfernen?',
            subject: 'acme/webapp',
            description: 'Danach gilt wieder die zugewiesene Richtlinie oder die Instanz-Vorgabe.',
            confirmLabel: 'Entfernen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('the dry run', () => {
    it('counts tags in the singular and the plural', () => {
        expect(tagCount(0)).toBe('0 Tags');
        expect(tagCount(1)).toBe('1 Tag');
        expect(tagCount(4)).toBe('4 Tags');
    });

    it('says what the next run would remove and keep', () => {
        expect(dryRunLine(4, 8)).toBe('4 Tags würden entfernt, 8 bleiben.');
        expect(dryRunLine(1, 1)).toBe('1 Tag würde entfernt, 1 bleibt.');
        expect(dryRunLine(0, 3)).toBe('0 Tags würden entfernt, 3 bleiben.');
    });

    it('draws each decision as a badge of its state', () => {
        expect(decisionBadge(true)).toEqual({ label: 'bleibt', tone: 'success' });
        expect(decisionBadge(false)).toEqual({ label: 'wird entfernt', tone: 'danger' });
        expect(DECISION_COLUMNS).toEqual(['Tag', 'Gepusht', 'Entscheidung', 'Begründung']);
    });
});

describe('the apply confirmation', () => {
    it('says Aufbewahrung, the count and that space is freed later', () => {
        expect(applyDialog('acme/webapp', 4)).toEqual({
            title: 'Aufbewahrung auf „acme/webapp“ anwenden?',
            description: '4 Tags werden entfernt. Beim Anwenden wird neu ausgewertet.',
            warning: NO_SPACE_FREED_YET,
            confirmLabel: 'Anwenden',
            cancelLabel: 'Abbrechen',
        });
    });

    it('uses the singular for one tag', () => {
        expect(applyDialog('acme/webapp', 1).description).toBe('1 Tag wird entfernt. Beim Anwenden wird neu ausgewertet.');
    });
});

describe('the moved labels', () => {
    it('keeps the policy, own-rules, preview and dry-run words', () => {
        expect(POLICY_LABEL).toBe('Richtlinie');
        expect(ASSIGN_LABEL).toBe('Zuweisen');
        expect(SAVE_INLINE_LABEL).toBe('Eigene Regeln speichern');
        expect(REMOVE_INLINE_LABEL).toBe('Eigene Regeln entfernen …');
        expect(PREVIEW_LOADING).toBe('läuft …');
        expect(DRY_RUN_TITLE).toBe('Nächster Lauf');
        expect(APPLY_LABEL).toBe('Jetzt anwenden …');
        expect(NO_TAGS).toBe('Dieses Repository hat keine Tags.');
    });

    it('names the two decision tables', () => {
        expect(PREVIEW_TABLE_LABEL).toBe('Vorschau der Entscheidungen');
        expect(DRY_RUN_TABLE_LABEL).toBe('Entscheidungen des nächsten Laufs');
    });
});

describe('the pushed column', () => {
    it('shows the server time as a German day and the time to the minute', () => {
        expect(formatPushedAt('2026-12-14 12:32:23')).toBe('14.12.2026, 12:32');
    });

    it('keeps the wall-clock time of an ISO stamp, so no timezone shifts it', () => {
        expect(formatPushedAt('2026-01-02T00:05:59')).toBe('02.01.2026, 00:05');
    });

    it('shows a day alone when there is no time', () => {
        expect(formatPushedAt('2026-12-14')).toBe('14.12.2026');
    });

    it('draws an em dash when the tag has no push time', () => {
        expect(formatPushedAt(null)).toBe('—');
    });
});
