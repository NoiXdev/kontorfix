/**
 * The words of the upstreams index and its delete dialog. No brix import here: the page hands
 * these to brix components, and the sentences stay testable on their own. Every visible word
 * says "Registry", never "Gruppe" (V34); routes and props keep their group names.
 */

export const INDEX_COPY = {
    title: 'Upstreams',
    lead: 'Woher eine Registry Pakete holt, die sie selbst nicht hat.',
    add: 'Upstream hinzufügen',
    columns: {
        group: 'Registry',
        type: 'Typ',
        url: 'URL',
        policy: 'Policy',
        priority: 'Priorität',
        enabled: 'Aktiv',
        has_auth: 'Auth',
    },
    filterLabel: 'Upstreams filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach URL suchen',
    groupFilter: 'Registry',
    typeFilter: 'Typ',
    policyFilter: 'Policy',
    activeFilter: 'Aktiv',
    allTypes: 'Alle Typen',
    allPolicies: 'Alle Policies',
    allActive: 'Alle',
    reset: 'Zurücksetzen',
    yes: 'Ja',
    no: 'Nein',
    token: 'Token',
    empty: 'Noch keine Upstreams angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    editLabel: 'Upstream bearbeiten',
    deleteLabel: 'Upstream löschen',
} as const;

/** The delete question (V45): the URL is the subject, type and registry say where it belongs. */
export function deleteUpstreamDialog(
    url: string,
    typeLabel: string,
    registry: string | null,
): { title: string; subject: string; description: string; confirmLabel: string; cancelLabel: string } {
    const where = registry === null ? typeLabel : `${typeLabel} · Registry ${registry}`;

    return {
        title: 'Upstream wirklich löschen?',
        subject: url,
        description: `${where} Die Registry fragt diesen Upstream danach nicht mehr. Ein gespeicherter Token geht mit.`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails an upstream's delete. */
export const DELETE_UPSTREAM_FAILED = 'Der Upstream konnte nicht gelöscht werden.';
