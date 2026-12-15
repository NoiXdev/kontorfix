import { NO_SPACE_FREED_YET } from '@/pages/admin/retention/policies';
import { describe, expect, it } from 'vitest';
import {
    applyDialog,
    DECISION_COLUMNS,
    decisionBadge,
    dryRunLine,
    INLINE_RULES_NOTE,
    inlineToggleLabel,
    INSTANCE_DEFAULT_CHOICE,
    INSTANCE_DEFAULT_OPTION,
    NO_POLICY_RESOLVED,
    policyChoices,
    policyFromChoice,
    PREVIEW_TITLE,
    REMOVE_FAILED,
    removeInlineDialog,
    SAVE_FAILED,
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
