/**
 * The words of the mirror source pages, and the pure logic behind them. No brix import here: the
 * pages hand these to brix components, and the sentences stay testable on their own.
 */

export const INDEX_COPY = {
    title: 'Mirror-Quellen',
    lead: 'Wiederverwendbare Zeiger auf fremde Composer-, npm- oder Python-Registries, aus denen Pakete gespiegelt werden.',
    add: 'Quelle anlegen',
    columns: {
        name: 'Name',
        type: 'Typ',
        url: 'URL',
        organization: 'Organisation',
        has_auth: 'Auth',
        packages_count: 'Pakete',
        last_used_at: 'Zuletzt genutzt',
    },
    filterLabel: 'Mirror-Quellen filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name suchen',
    typeFilter: 'Typ',
    allTypes: 'Alle Typen',
    organizationFilter: 'Organisation',
    reset: 'Zurücksetzen',
    token: 'Token',
    never: 'nie',
    empty: 'Noch keine Mirror-Quellen angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
} as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function sourceCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Mirror-Quelle' : `${total} Mirror-Quellen`;
}

export function editLabel(name: string): string {
    return `${name} bearbeiten`;
}

export function deleteLabel(name: string): string {
    return `${name} löschen`;
}

/**
 * The delete question (V57): the source is the subject, its URL is the first sentence of the
 * description, and the consequence says how many packages lose their source.
 * "plan copy": the 0 and 1 sentences; the mockup shows only the plural.
 */
export function deleteSourceDialog(row: { name: string; url: string; packagesCount: number }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    let consequence: string;

    if (row.packagesCount === 0) {
        consequence = 'Kein Paket nutzt diese Quelle.';
    } else if (row.packagesCount === 1) {
        consequence = '1 Paket verliert seine Quelle und schlägt bei der nächsten Synchronisierung fehl, bis es eine neue Quelle erhält.';
    } else {
        consequence = `${row.packagesCount} Pakete verlieren ihre Quelle und schlagen bei der nächsten Synchronisierung fehl, bis sie eine neue Quelle erhalten.`;
    }

    return {
        title: 'Mirror-Quelle wirklich löschen?',
        subject: row.name,
        description: `${row.url}. ${consequence}`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails a delete. */
export const DELETE_SOURCE_FAILED = 'Die Mirror-Quelle konnte nicht gelöscht werden.';

/**
 * Why the type cannot change while packages use the source (V61), in the server's own words
 * (MirrorSourceController::update), or null when nothing holds it.
 */
export function typeLockedReason(packagesCount: number): string | null {
    if (packagesCount === 0) {
        return null;
    }
    if (packagesCount === 1) {
        return 'Der Typ kann nicht geändert werden, solange 1 Paket diese Quelle nutzt.';
    }
    return `Der Typ kann nicht geändert werden, solange ${packagesCount} Pakete diese Quelle nutzen.`;
}

/** The token input's placeholder: it never shows the token, only whether one is stored. */
export function tokenPlaceholder(mode: 'create' | 'edit', hasAuth: boolean): string {
    if (mode === 'create') {
        return 'leer = keine Authentifizierung';
    }
    return hasAuth ? 'Ein Token ist gespeichert.' : 'Kein Token gespeichert.';
}

/** The add and edit form. */
export const FORM_COPY = {
    createTitle: 'Quelle anlegen',
    editTitle: 'Quelle bearbeiten',
    crumbCreate: 'Anlegen',
    crumbEdit: 'Bearbeiten',
    name: 'Name',
    namePlaceholder: 'z. B. Packagist Spiegel',
    organization: 'Organisation',
    organizationFixed: 'lässt sich nachträglich nicht ändern',
    type: 'Typ',
    url: 'Registry-URL',
    urlPlaceholder: 'https://repo.example.com',
    tokenCreate: 'Token (optional)',
    tokenEdit: 'Token (leer lassen = unverändert)',
    removeToken: 'Gespeicherten Token entfernen',
    choose: 'Bitte wählen',
    cancel: 'Abbrechen',
    save: 'Speichern',
} as const;
