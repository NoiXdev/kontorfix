import { formatDay } from '@/lib/dates';
import { NO_SPACE_FREED_YET } from '@/pages/admin/retention/policies';

/**
 * The words of the Docker repository's Aufbewahrung tab (V29, V31). The sentences the page had
 * before the rebuild are kept as they were; the dry-run line, the dialogs and the decision badge
 * follow the mockup.
 */

/** Where the resolved rule set comes from: `RetentionResolution`'s tier. */
export type RetentionTier = 'inline' | 'package' | 'instance';

export function tierLabel(tier: RetentionTier): string {
    if (tier === 'inline') {
        return 'eigene Regeln, nur dieses Repository';
    }

    return tier === 'package' ? 'diesem Repository zugewiesen' : 'geerbt von der Instanz-Vorgabe';
}

export const NO_POLICY_RESOLVED =
    'Keine Richtlinie aufgelöst — es wird nichts entfernt. Alle Tags bleiben, bis eine Richtlinie zugewiesen oder eine ' +
    'Instanz-Vorgabe gesetzt wird.';

/** The policy select's first option: the repository names no policy of its own. */
export const INSTANCE_DEFAULT_OPTION = 'Instanz-Vorgabe (keine eigene Richtlinie)';

/**
 * The select's value for {@link INSTANCE_DEFAULT_OPTION}. The select engine reserves `''` for
 * "nothing chosen" and draws no option for it, so this choice needs a value of its own to stay
 * choosable after a policy was picked. Policy ids are UUIDs, so it never collides with one;
 * {@link policyFromChoice} maps it back to the `null` the server expects.
 */
export const INSTANCE_DEFAULT_CHOICE = 'instance';

export function policyChoices(policies: readonly { id: string; name: string }[]): { value: string; label: string }[] {
    return [{ value: INSTANCE_DEFAULT_CHOICE, label: INSTANCE_DEFAULT_OPTION }, ...policies.map((p) => ({ value: p.id, label: p.name }))];
}

export function policyFromChoice(choice: string): string | null {
    return choice === INSTANCE_DEFAULT_CHOICE || choice === '' ? null : choice;
}

export const POLICY_LABEL = 'Richtlinie';
export const ASSIGN_LABEL = 'Zuweisen';

export const INLINE_RULES_NOTE = 'Eigene Regeln gelten nur für dieses Repository und gehen jeder Richtlinie vor.';

export function inlineToggleLabel(open: boolean, hasInline: boolean): string {
    if (open) {
        return 'Eigene Regeln ausblenden';
    }

    return hasInline ? 'Eigene Regeln bearbeiten' : 'Eigene Regeln anlegen';
}

export const SAVE_INLINE_LABEL = 'Eigene Regeln speichern';
export const REMOVE_INLINE_LABEL = 'Eigene Regeln entfernen …';

/** What a refused save or removal says when the server sends no sentence of its own. */
export const SAVE_FAILED = 'Speichern fehlgeschlagen.';
export const REMOVE_FAILED = 'Entfernen fehlgeschlagen.';

export const PREVIEW_TITLE = 'Vorschau (ungespeichert)';
export const PREVIEW_LOADING = 'läuft …';

export const DRY_RUN_TITLE = 'Nächster Lauf';
export const APPLY_LABEL = 'Jetzt anwenden …';

/** The decision tables' column heads. */
export const DECISION_COLUMNS = ['Tag', 'Gepusht', 'Entscheidung', 'Begründung'] as const;
export const PREVIEW_TABLE_LABEL = 'Vorschau der Entscheidungen';
export const DRY_RUN_TABLE_LABEL = 'Entscheidungen des nächsten Laufs';
export const NO_TAGS = 'Dieses Repository hat keine Tags.';

/**
 * The „Gepusht“ cell: the server's `2026-12-14 12:32:23` as `14.12.2026, 12:32`. Tags are often
 * pushed on the same day, so the time stays. String surgery like {@link formatDay}, so no timezone
 * can shift the stamp; an em dash where there is none.
 */
export function formatPushedAt(pushedAt: string | null): string {
    if (pushedAt === null) {
        return '—';
    }

    const time = /[ T](\d{2}:\d{2})/.exec(pushedAt)?.[1];

    return time === undefined ? formatDay(pushedAt) : `${formatDay(pushedAt)}, ${time}`;
}

export function tagCount(n: number): string {
    return n === 1 ? '1 Tag' : `${n} Tags`;
}

/** The saved dry run, under „Nächster Lauf“. */
export function dryRunLine(removed: number, kept: number): string {
    return `${tagCount(removed)} ${removed === 1 ? 'würde' : 'würden'} entfernt, ${kept} ${kept === 1 ? 'bleibt' : 'bleiben'}.`;
}

export interface RetentionDialogWords {
    title: string;
    subject?: string;
    description: string;
    warning?: string;
    confirmLabel: string;
    cancelLabel: string;
}

export function applyDialog(name: string, removed: number): RetentionDialogWords {
    return {
        title: `Aufbewahrung auf „${name}“ anwenden?`,
        description: `${tagCount(removed)} ${removed === 1 ? 'wird' : 'werden'} entfernt. Beim Anwenden wird neu ausgewertet.`,
        warning: NO_SPACE_FREED_YET,
        confirmLabel: 'Anwenden',
        cancelLabel: 'Abbrechen',
    };
}

export function removeInlineDialog(name: string): RetentionDialogWords {
    return {
        title: 'Eigene Regeln entfernen?',
        subject: name,
        description: 'Danach gilt wieder die zugewiesene Richtlinie oder die Instanz-Vorgabe.',
        confirmLabel: 'Entfernen',
        cancelLabel: 'Abbrechen',
    };
}

/** A tag's decision, as the props of a brix `Badge`. */
export function decisionBadge(keep: boolean): { label: 'bleibt' | 'wird entfernt'; tone: 'success' | 'danger' } {
    return keep ? { label: 'bleibt', tone: 'success' } : { label: 'wird entfernt', tone: 'danger' };
}
