/**
 * The words of the notification recipient pages, and the pure logic behind them. No brix import
 * here: the pages hand these to brix components, and the sentences stay testable on their own.
 */

export const INDEX_COPY = {
    title: 'Benachrichtigungsempfänger',
    add: 'Empfänger hinzufügen',
    columns: {
        email: 'E-Mail',
        name: 'Name',
        organization: 'Organisation',
        events: 'Events',
        enabled: 'Aktiv',
    },
    filterLabel: 'Empfänger filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach E-Mail oder Name suchen',
    activeFilter: 'Aktiv',
    allActive: 'Alle',
    yes: 'Ja',
    no: 'Nein',
    reset: 'Zurücksetzen',
    noEvents: 'Keine Events',
    noMail: 'Erhält keine Mail.',
    empty: 'Noch keine Empfänger angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
} as const;

/** The lead under the title; `link` is the words of the link to the organization's cadence setting. */
export const RECIPIENTS_LEAD = {
    before: 'Wer den periodischen Digest zu fehlgeschlagenen Hintergrundläufen per E-Mail erhält. Wie oft er kommt, legt jede Organisation unter „',
    link: 'Ausfall-Digest',
    after: '“ fest.',
} as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function recipientCountLabel(shown: number, total: number): string {
    return shown !== total ? `${shown} von ${total}` : `${total} Empfänger`;
}

/** The label the server sent for an event, else the raw value: never a hard-coded list. */
export function eventLabel(meta: { value: string; label: string }[], value: string): string {
    return meta.find((option) => option.value === value)?.label ?? value;
}

export function deleteLabel(email: string): string {
    return `Empfänger ${email} löschen`;
}

export function activeLabel(email: string): string {
    return `${email} aktiv`;
}

/** The delete question (V57): the address is the subject, who it belongs to is the first sentence. */
export function deleteRecipientDialog(row: { email: string; name: string | null; organization: string | null }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    const consequence = 'Diese Adresse erhält danach keinen Ausfall-Digest mehr.';
    const owner = [row.name, row.organization].filter(Boolean).join(' · ');

    return {
        title: 'Empfänger wirklich löschen?',
        subject: row.email,
        description: owner === '' ? consequence : `${owner}. ${consequence}`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

export const DELETE_RECIPIENT_FAILED = 'Der Empfänger konnte nicht gelöscht werden.';
export const TOGGLE_RECIPIENT_FAILED = 'Der Empfänger konnte nicht aktualisiert werden.';

/** The add form. */
export const FORM_COPY = {
    createTitle: 'Empfänger hinzufügen',
    crumbIndex: 'Benachrichtigungsempfänger',
    crumbCreate: 'Hinzufügen',
    email: 'E-Mail',
    emailPlaceholder: 'ops@example.com',
    name: 'Name (optional)',
    events: 'Events',
    enabled: 'Aktiv',
    cancel: 'Abbrechen',
    create: 'Anlegen',
} as const;

/** V64: where a new recipient lands. */
export function recipientTargetNote(target: { name: string; from_scope: boolean }): string {
    return target.from_scope
        ? `Wird in ${target.name} angelegt, der oben gewählten Organisation.`
        : `Wird in ${target.name} angelegt, Ihrer eigenen Organisation, weil oben „Alle Organisationen“ gewählt ist.`;
}
