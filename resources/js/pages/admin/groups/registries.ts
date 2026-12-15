/**
 * The words of the registry index and its delete dialog. No brix import here: the page hands
 * these to brix components, and the sentences stay testable on their own. Every visible word
 * says "Registry", never "Gruppe" (V34); routes and props keep their group names.
 */

export const INDEX_COPY = {
    title: 'Registries',
    /** The URL form is the backend's template with its placeholders put into words. */
    lead: (urlForm: string): string => `Jede Registry hat einen eigenen ${urlForm}-Endpunkt.`,
    create: 'Neue Registry',
    columns: {
        name: 'Name',
        url_path: 'URL',
        organization: 'Kunde / Org',
        domains: 'Domains',
        packages_count: 'Pakete',
        public: 'Sichtbarkeit',
        actions: 'Aktionen',
    },
    filterLabel: 'Registries filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name oder URL suchen',
    orgFilter: 'Kunde/Org',
    visibilityFilter: 'Sichtbarkeit',
    allVisibilities: 'Alle Sichtbarkeiten',
    reset: 'Zurücksetzen',
    public: 'Öffentlich',
    private: 'Privat',
    collection: 'Sammlung',
    collectionTitle: 'Reine Paketsammlung, im Kundenportal ausgeblendet',
    deleteLabel: 'Registry löschen',
    empty: 'Noch keine Registries angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
} as const;

/** The delete dialog's two buttons. */
export const DELETE_LABELS = { confirm: 'Löschen', cancel: 'Abbrechen' } as const;

/** The dialog's refusal when the server still answers 403 (V36). */
export const DELETE_REFUSED = 'Diese Registry kann nicht gelöscht werden.';

/** The filter bar's count: "9 Registries" with nothing filtered out, "3 von 9" otherwise. */
export function registryCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Registry' : `${total} Registries`;
}

/**
 * The delete question (V35). `lockedCount` is the row's `shared_locked_count`: assignments of
 * operator-provided packages the viewer may not drop. While there are any, the server refuses
 * the delete (V36), so the dialog says so up front and `blocked` keeps „Löschen“ shut.
 */
export function deleteRegistryDialog(
    name: string,
    urlPath: string,
    lockedCount: number,
): { title: string; subject: string; description: string; warning: string; blocked: boolean } {
    const blocked = lockedCount > 0;
    const packages = lockedCount === 1 ? '1 vom Betreiber bereitgestelltes Paket' : `${lockedCount} vom Betreiber bereitgestellte Pakete`;

    return {
        title: 'Registry wirklich löschen?',
        subject: `${name} · ${urlPath}`,
        description:
            'Mit ihr gehen die Paket-Zuweisungen (die Pakete selbst bleiben), ihre Domains, Upstreams und alle Tokens, die nur für diese Registry gelten. Clients, die sie nutzen, erhalten danach einen 404.',
        warning: blocked
            ? `Diese Registry führt ${packages}. Über deren Zuweisung entscheidet der Betreiber, daher kann sie nicht gelöscht werden.`
            : 'Das lässt sich nicht rückgängig machen.',
        blocked,
    };
}
