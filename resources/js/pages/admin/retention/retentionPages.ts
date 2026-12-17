/**
 * The words of the retention pages, beyond the editor and dry-run copy in `policies.ts`: the index
 * (V48), its delete question, and the policy form around the shared rules editor (V49). No brix
 * import here: the pages hand these to brix components, and the sentences stay testable on their
 * own. Task 7 adds the dry-run words.
 */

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
