/**
 * The words of the retention pages, beyond the editor and dry-run copy in `policies.ts`: the index
 * (V48) and its delete question. No brix import here: the page hands these to brix components, and
 * the sentences stay testable on their own. Tasks 6 and 7 add the form and dry-run words.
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
