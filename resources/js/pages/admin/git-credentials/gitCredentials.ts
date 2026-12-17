import type { JsonPostResult } from '@/composables/previewTransport';

/**
 * The words of the git token pages, and the pure logic behind them. No brix import here: the
 * pages hand these to brix components, and the sentences stay testable on their own.
 */

export const INDEX_COPY = {
    title: 'Git-Tokens',
    lead: 'Zugriffs-Tokens für private Repositories, wiederverwendbar und Paketen zuweisbar.',
    add: 'Token hinterlegen',
    columns: {
        name: 'Name',
        provider: 'Provider',
        host: 'Host',
        organization: 'Organisation',
        badge: 'Freigabe',
        packages_count: 'Pakete',
        last_used_at: 'Zuletzt genutzt',
    },
    filterLabel: 'Git-Tokens filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name suchen',
    providerFilter: 'Provider',
    allProviders: 'Alle Provider',
    organizationFilter: 'Organisation',
    reset: 'Zurücksetzen',
    global: 'Global',
    shared: 'Freigegeben',
    test: 'Testen',
    never: 'nie',
    empty: 'Noch keine Git-Tokens hinterlegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
} as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function credentialCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Git-Token' : `${total} Git-Tokens`;
}

/** The note on a row the operator owns but this organization may only use. */
export function readOnlyNote(organization: string | null): string {
    return `Nur lesend — verwaltet von ${organization ?? '—'}`;
}

export function editLabel(name: string): string {
    return `${name} bearbeiten`;
}

export function deleteLabel(name: string): string {
    return `${name} löschen`;
}

export function testLabel(name: string): string {
    return `${name} testen`;
}

/** The provider's name as the server labels it, else the raw value. */
export function providerLabel(providers: { value: string; label: string }[], value: string): string {
    return providers.find((p) => p.value === value)?.label ?? value;
}

/**
 * The delete question (V57, V60): the token is the subject, provider and host are the first
 * sentence of the description, and the consequence says how many packages lose their login.
 * "plan copy": the 0 and 1 sentences; the mockup shows only the plural.
 */
export function deleteCredentialDialog(row: { name: string; providerLabel: string; host: string | null; packagesCount: number }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    const where = `${row.providerLabel}${row.host ? ` · ${row.host}` : ''}.`;
    let consequence: string;

    if (row.packagesCount === 0) {
        consequence = 'Kein Paket nutzt diesen Token.';
    } else if (row.packagesCount === 1) {
        consequence = '1 Paket verliert seine Anmeldung und schlägt bei der nächsten Synchronisierung fehl, bis es einen neuen Token erhält.';
    } else {
        consequence = `${row.packagesCount} Pakete verlieren ihre Anmeldung und schlagen bei der nächsten Synchronisierung fehl, bis sie einen neuen Token erhalten.`;
    }

    return {
        title: 'Git-Token wirklich löschen?',
        subject: row.name,
        description: `${where} ${consequence}`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails a delete. */
export const DELETE_CREDENTIAL_FAILED = 'Der Git-Token konnte nicht gelöscht werden.';

export const TEST_COPY = {
    label: 'Repository-URL zum Testen (HTTPS)',
    placeholder: 'https://github.com/acme/private.git',
    start: 'Test starten',
    running: 'Teste…',
    slow: 'Kann bis zu 30 Sekunden dauern.',
} as const;

/** What the test panel says for each way the call can end (V59). */
export function testOutcome(result: JsonPostResult): { tone: 'success' | 'danger' | 'warning'; text: string } {
    switch (result.kind) {
        case 'ok':
            if (result.data.ok === true) {
                return { tone: 'success', text: 'Erreichbar — der Token funktioniert.' };
            }
            return {
                tone: 'danger',
                text: typeof result.data.error === 'string' && result.data.error !== '' ? result.data.error : 'Zugriff fehlgeschlagen.',
            };
        case 'invalid':
            return { tone: 'danger', text: result.errors.repository_url?.[0] ?? result.message ?? 'Test fehlgeschlagen.' };
        case 'throttled':
            return { tone: 'warning', text: 'Zu viele Tests in kurzer Zeit. Bitte warten Sie eine Minute.' };
        case 'failed':
            return { tone: 'danger', text: 'Test fehlgeschlagen.' };
    }
}

/** The add and edit form: every string of the old templates, unchanged. */
export const FORM_COPY = {
    createTitle: 'Git-Token hinterlegen',
    editTitle: 'Git-Token bearbeiten',
    crumbCreate: 'Hinzufügen',
    crumbEdit: 'Bearbeiten',
    name: 'Name',
    namePlaceholder: 'z. B. GitHub Deploy',
    organization: 'Organisation',
    provider: 'Provider',
    host: 'Host',
    hostPlaceholderGeneric: 'z. B. git.example.com',
    hostHint: 'Der Token wird ausschließlich an diesen Host gesendet.',
    username: 'Benutzername',
    usernamePlaceholder: 'leer = Provider-Standard',
    token: 'Token',
    tokenKeepSuffix: ' (leer lassen = unverändert)',
    tokenPlaceholder: 'ghp_… / glpat-… / …',
    global: 'Für alle Organisationen freigeben',
    globalHint:
        'Global freigegebene Tokens kann jede Organisation ihren eigenen Paketen zuweisen — nur lesend, bearbeiten kann sie weiterhin ausschließlich der Betreiber.',
    sharedWith: 'Freigegeben für',
    noOthers: 'Keine weiteren Organisationen vorhanden.',
    choose: 'Bitte wählen',
    cancel: 'Abbrechen',
    save: 'Speichern',
} as const;
