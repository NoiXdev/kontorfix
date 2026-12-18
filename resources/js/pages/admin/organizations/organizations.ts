/**
 * The words of the Kunden list, its create dialog and its delete dialog (V74, V75, V89). No brix
 * import here: the page hands these to brix components, and the sentences stay testable on their own.
 */

export const INDEX_COPY = {
    title: 'Kunden',
    add: 'Kunde anlegen',
    columns: { name: 'Name', slug: 'Slug', type: 'Typ', groups: 'Registries', users: 'Nutzer' },
    filterLabel: 'Kunden filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name oder Slug suchen',
    typeFilter: 'Typ',
    allTypes: 'Alle Typen',
    reset: 'Zurücksetzen',
    empty: 'Noch keine Kunden angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    deleteLabel: (name: string): string => `Kunde ${name} löschen`,
} as const;

/** Why the delete button is off while a customer still has registries or users. */
export const DELETE_LOCKED = 'Erst Registries und Nutzer entfernen.';

export const TYPE_LABELS = { operator: 'Betreiber', customer: 'Kunde' } as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function customerCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Kunde' : `${total} Kunden`;
}

/**
 * Whether the delete button is on. The server decides in the end (it also counts packages, which
 * the list does not); this only spares the operator the obvious refusals.
 */
export function canDelete(row: { is_operator: boolean; users_count: number; groups_count: number }): boolean {
    return !row.is_operator && row.users_count === 0 && row.groups_count === 0;
}

/**
 * The delete question (V75): the name is the subject, the slug opens the description, which does
 * not break lines.
 */
export function deleteOrganizationDialog(target: { name: string; slug: string }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    return {
        title: 'Kunde wirklich löschen?',
        subject: target.name,
        description: `${target.slug}. Löschen geht nur, solange der Kunde keine Registries, Nutzer und Pakete hat. Es lässt sich nicht rückgängig machen.`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a delete fails without a sentence from the server (plan copy). */
export const DELETE_ORGANIZATION_FAILED = 'Der Kunde konnte nicht gelöscht werden.';

export const CREATE_COPY = {
    title: 'Kunde anlegen',
    name: 'Name',
    namePlaceholder: 'Kadenz GmbH',
    slug: 'Slug',
    slugPlaceholder: 'kadenz',
    cancel: 'Abbrechen',
    create: 'Anlegen',
} as const;
