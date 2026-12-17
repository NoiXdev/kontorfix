/**
 * The words of the upstreams index, its form and its delete dialog. No brix import here: the page hands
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

/** The count above the table: all of them, or how many of them match the filters. */
export function upstreamCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Upstream' : `${total} Upstreams`;
}

/**
 * The delete question (V45): the URL is the subject, type and registry say where it belongs. The
 * description does not break lines, so the location ends with its own full stop.
 */
export function deleteUpstreamDialog(
    url: string,
    typeLabel: string,
    registry: string | null,
): { title: string; subject: string; description: string; confirmLabel: string; cancelLabel: string } {
    const where = registry === null ? typeLabel : `${typeLabel} · Registry ${registry}`;

    return {
        title: 'Upstream wirklich löschen?',
        subject: url,
        description: `${where}. Die Registry fragt diesen Upstream danach nicht mehr. Ein gespeicherter Token geht mit.`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails an upstream's delete. */
export const DELETE_UPSTREAM_FAILED = 'Der Upstream konnte nicht gelöscht werden.';

/** The add and edit form (V46). */
export const FORM_COPY = {
    createTitle: 'Upstream hinzufügen',
    editTitle: 'Upstream bearbeiten',
    registry: 'Registry',
    type: 'Typ',
    url: 'URL',
    policy: 'Policy',
    authToken: 'Auth-Token',
    priority: 'Priorität',
    allowlist: 'Allowlist (ein Paket pro Zeile)',
    urlPlaceholder: 'https://repo.packagist.org',
    authTokenPlaceholder: 'für private Upstreams',
    authTokenKeepPlaceholder: 'Leer lassen, um den bestehenden Token zu behalten',
    registryPlaceholder: 'Bitte wählen',
    removeToken: 'Gespeicherten Token entfernen',
    enabled: 'Aktiv',
    enabledHint: 'Ein inaktiver Upstream wird nicht gefragt. Die Einstellungen bleiben erhalten.',
    strictHint: 'Strict holt nur Pakete aus der Allowlist.',
    registryFixed: 'lässt sich nachträglich nicht ändern',
    create: 'Anlegen',
    save: 'Speichern',
    cancel: 'Abbrechen',
    back: 'Zurück zur Liste',
    more: 'Mehr',
    less: 'Weniger',
} as const;

/** The URL field's help, split after its first sentence: `first` shows, `rest` opens with "Mehr". */
export const URL_HELP = {
    first: 'Zugangsdaten gehören in das Token-Feld, nicht in die URL.',
    rest: 'Eine URL der Form https://user:passwort@host/… funktioniert zwar, wird aber niemandem mehr angezeigt — auch nicht hier im Formular, nicht einmal für den Admin, der sie eingetragen hat. Unverändert lassen behält die gespeicherten Zugangsdaten; wer die URL bearbeitet, muss sie vollständig neu eingeben, inklusive Zugangsdaten. Da niemand sie im Nachhinein auslesen kann: Ist das Passwort nicht anderweitig bekannt, lässt sich nur Pfad oder Host ändern, indem der Upstream gelöscht und neu angelegt wird.',
} as const;
