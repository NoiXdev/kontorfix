/**
 * The words of the retention pages, beyond the editor and dry-run copy in `policies.ts`: the index
 * (V48), its delete question, and the policy form around the shared rules editor (V49). No brix
 * import here: the pages hand these to brix components, and the sentences stay testable on their
 * own. The dry run (V50) and its honest apply question close the module.
 */

import { tagCount } from '../packages/dockerRetention';
import { NO_SPACE_FREED_YET } from './policies';

export const RETENTION_INDEX_COPY = {
    title: 'Aufbewahrungsrichtlinien',
    lead: 'Benannte Regelsätze, die entscheiden, welche Tags eines Image-Repositorys erhalten bleiben.',
    add: 'Neue Richtlinie',
    columns: {
        name: 'Name',
        rules: 'Regeln',
        repositories: 'Repositories',
    },
    actions: 'Aktionen',
    empty: 'Noch keine Richtlinien. Ohne Richtlinie wird nichts entfernt — jedes Repository behält alle Tags.',
    instanceDefault: 'Instanz-Vorgabe',
    published: 'Veröffentlicht',
    readOnly: 'nur lesend',
    deleteBlocked: 'Instanz-Vorgabe — zuerst in den Systemeinstellungen entfernen.',
    deleteUnavailable: 'Löschen nicht möglich',
    dryRunLabel: (name: string) => `Probelauf für ${name}`,
    editLabel: (name: string) => `${name} bearbeiten`,
    deleteLabel: (name: string) => `${name} löschen`,
} as const;

/** The delete question (V48): the policy name is the subject. */
export function deletePolicyDialog(name: string): { title: string; subject: string; description: string; confirmLabel: string; cancelLabel: string } {
    return {
        title: 'Richtlinie löschen?',
        subject: name,
        description: 'Pakete, die sie nutzen, behalten danach alle Tags.',
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The server's 409 for a delete of the instance default (RetentionPolicyController@destroy), verbatim. */
export const DELETE_POLICY_REFUSED = 'Diese Richtlinie ist die Instanz-Vorgabe. Bitte zuerst die Vorgabe in den Systemeinstellungen entfernen.';

export const DELETE_POLICY_FAILED = 'Die Richtlinie konnte nicht gelöscht werden.';

/** The policy form (V49): the words around the shared rules editor and its preview, as before. */
export const POLICY_FORM_COPY = {
    createTitle: 'Neue Richtlinie',
    editTitle: 'Richtlinie bearbeiten',
    headTitle: (name: string) => `Richtlinie: ${name}`,
    crumbCreate: 'Neu',
    crumbEdit: 'Bearbeiten',
    lead: 'Eine Richtlinie entscheidet, welche Tags erhalten bleiben. Alles, was keine Regel behält, wird beim nächsten Lauf entfernt.',
    name: 'Name',
    namePlaceholder: 'z. B. Standard, Nur Releases',
    publish: 'Für alle Organisationen veröffentlichen',
    publishHint:
        'Veröffentlichte Richtlinien kann jede Organisation ihren eigenen Repositories zuweisen — nur lesend, bearbeiten kann sie ' +
        'weiterhin ausschließlich der Betreiber.',
    save: 'Speichern',
    cancel: 'Abbrechen',
    preview: 'Probelauf',
    repository: 'Repository',
    pickPlaceholder: 'Bitte wählen',
    runPreview: 'Probelauf starten',
    running: 'Läuft …',
    pickRepository: 'Repository wählen, um zu sehen, welche Tags entfernt würden.',
    previewFailed: 'Der Probelauf ist fehlgeschlagen.',
} as const;

/** The server hands the picker at most this many Docker repositories (DRY_RUN_PACKAGE_LIMIT). */
const PICKER_BOUND = 200;

/** Under the repository picker once the list may be cut at the server's bound; null below it. */
export function pickerBoundHint(count: number): string | null {
    return count >= PICKER_BOUND ? `Die ersten ${PICKER_BOUND} Docker-Repositories, nach Name.` : null;
}

/** „1 Repository“ / „{n} Repositories“. */
export function repositoryCount(n: number): string {
    return n === 1 ? '1 Repository' : `${n} Repositories`;
}

/** The dry run's three tiles (V50). */
export const DRY_RUN_TILES = { removed: 'Würden entfernt', kept: 'Bleiben erhalten', evaluated: 'Ausgewertet' } as const;

/** A bounded report says it is bounded: silent truncation reads as full coverage. */
export function truncationNotice(n: number): string {
    const tail = 'Der echte Lauf erfasst alle.';

    return n === 1
        ? `1 weiteres Repository fällt ebenfalls unter diese Richtlinie, wurde hier aber nicht ausgewertet. ${tail}`
        : `${n} weitere Repositories fallen ebenfalls unter diese Richtlinie, wurden hier aber nicht ausgewertet. ${tail}`;
}

/** The header line of one repository's disclosure. */
export function reportLine(removed: number, kept: number): string {
    return `${removed} entfernt · ${kept} ${kept === 1 ? 'bleibt' : 'bleiben'}`;
}

/**
 * The apply question (V50). A cut report says „mindestens“ and names the repositories it has not
 * counted: the real run covers them too.
 */
export function applyPolicyDialog(
    name: string,
    removed: number,
    truncated: number,
): { title: string; description: string; warning: string; confirmLabel: string; cancelLabel: string } {
    const verb = removed === 1 ? 'wird' : 'werden';
    const tail = 'Beim Anwenden wird neu ausgewertet — pusht jemand zwischenzeitlich, zählt der Stand von jetzt.';
    const head =
        truncated > 0
            ? `Mindestens ${tagCount(removed)} ${verb} entfernt — ${repositoryCount(truncated)} ${truncated === 1 ? 'ist' : 'sind'} darin noch nicht gezählt.`
            : `${tagCount(removed)} ${verb} entfernt.`;

    return {
        title: `Richtlinie „${name}“ anwenden?`,
        description: `${head} ${tail}`,
        warning: NO_SPACE_FREED_YET,
        confirmLabel: 'Anwenden',
        cancelLabel: 'Abbrechen',
    };
}

/** A 5xx from the apply: Inertia cannot show it, so it goes into the dialog. */
export const APPLY_FAILED = 'Das Anwenden ist fehlgeschlagen. Es wurde nichts oder nur ein Teil entfernt; der Probelauf zeigt den aktuellen Stand.';

/** After a failed apply the dialog offers a retry and a close (approved mockup, V50). */
export const APPLY_RETRY_LABELS = { confirm: 'Erneut versuchen', cancel: 'Schließen' } as const;

export const NO_GOVERNED = 'Kein Repository fällt unter diese Richtlinie.';

export const NO_TAGS_ROW = 'Keine Tags.';
