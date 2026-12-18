/**
 * The words of the OIDC-Provider list (V74, V75, V85, V86, V87): the table, the e-mail trust
 * question in both directions, the secret rotation dialog and the delete question. No brix import
 * here: the page hands these to brix components, and the sentences stay testable on their own.
 */

export const INDEX_COPY = {
    title: 'OIDC-Provider',
    lead: 'Anmeldung über einen externen Identity-Provider. Aktive Provider erscheinen als Knopf auf der Anmeldeseite.',
    add: 'Provider hinzufügen',
    columns: {
        name: 'Name',
        issuer: 'Issuer',
        status: 'Status',
        registration: 'Registrierung',
        trust: 'E-Mail-Vertrauen',
        redirectUri: 'Redirect-URI',
    },
    filterLabel: 'Provider filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name, Slug oder Issuer suchen',
    activeFilter: 'Aktiv',
    activeYes: 'Ja',
    activeNo: 'Nein',
    activeAll: 'Alle',
    reset: 'Zurücksetzen',
    active: 'Aktiv',
    off: 'Aus',
    allowed: 'Erlaubt',
    blocked: 'Gesperrt',
    trusted: 'Vertraut',
    notTrusted: 'Nein',
    empty: 'Noch keine OIDC-Provider angelegt.',
    // Plan copy: the mockup shows no filtered-empty state; same sentence as the other lists.
    filteredEmpty: 'Keine Treffer für diese Filter.',
} as const;

export const editLabel = (name: string): string => `${name} bearbeiten`;
export const deleteLabel = (name: string): string => `Provider ${name} löschen`;
export const trustSwitchLabel = (name: string): string => `E-Mail-Vertrauen für ${name}`;

export const rotateLabel = (name: string): string => `Client-Secret von ${name} rotieren`;
export const rotateTitle = (name: string): string => `${rotateLabel(name)} — bestehende SSO-Verknüpfungen bleiben erhalten`;
export const copyRedirectLabel = (name: string): string => `Redirect-URI von ${name} kopieren`;

/** The count above the table: all of them, or how many of them match the filters. */
export function providerCountLabel(shown: number, total: number): string {
    return shown !== total ? `${shown} von ${total}` : `${total} Provider`;
}

/** The redirect URI as the table shows it: an ellipsis and the path. The copy button holds the whole address. */
export function shortRedirectUri(uri: string): string {
    try {
        const url = new URL(uri);
        return `…${url.pathname}${url.search}`;
    } catch {
        return uri;
    }
}

interface DialogWords {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
}

/**
 * The e-mail trust question (V85), asked in both directions. Switching it on is the risk, so it
 * carries the danger tone; withdrawing it is a plain question. The issuer opens the description.
 */
export function trustDialog(target: { name: string; issuer: string; next: boolean }): DialogWords & { tone: 'danger' | 'default' } {
    if (target.next) {
        return {
            title: 'E-Mail-Zusicherung vertrauen?',
            subject: target.name,
            description: `${target.issuer}. Der Provider darf dann ein bestehendes Konto allein anhand einer als verifiziert zugesicherten E-Mail-Adresse beanspruchen und automatisch verknüpfen. Ein weniger vertrauenswürdiger Provider könnte so eine fremde Adresse behaupten und sich als dieses Konto anmelden.`,
            confirmLabel: 'Vertrauen',
            cancelLabel: 'Abbrechen',
            tone: 'danger',
        };
    }

    return {
        title: 'Vertrauen entziehen?',
        subject: target.name,
        description: `${target.issuer}. Bestehende Konten werden dann nicht mehr automatisch über die E-Mail-Adresse verknüpft. Schon verknüpfte Konten bleiben verknüpft.`,
        confirmLabel: 'Vertrauen entziehen',
        cancelLabel: 'Abbrechen',
        tone: 'default',
    };
}

/** The dialog's answer when the trust change fails (plan copy). */
export const TRUST_FAILED = 'Das E-Mail-Vertrauen konnte nicht geändert werden.';

export const ROTATE_COPY = {
    title: 'Client-Secret rotieren',
    field: 'Neues Client-Secret',
    show: 'Anzeigen',
    hide: 'Verbergen',
    empty: 'Bitte geben Sie das neue Client-Secret ein.',
    note: 'Bestehende SSO-Verknüpfungen bleiben erhalten. Tragen Sie das Secret zuerst beim Provider ein.',
    cancel: 'Abbrechen',
    submit: 'Rotieren',
    // Plan copy: the mockup shows only the empty-secret refusal.
    failed: 'Das Client-Secret konnte nicht rotiert werden.',
} as const;

/** The host of an issuer URL; a value that is not an address stays as it is. */
function issuerHost(issuer: string): string {
    try {
        return new URL(issuer).host;
    } catch {
        return issuer;
    }
}

function identitiesSentence(n: number): string {
    if (n === 0) {
        // Plan copy: the mockup shows only the plural.
        return 'Kein Konto ist mit diesem Provider verknüpft.';
    }
    if (n === 1) {
        // Plan copy: the mockup shows only the plural.
        return 'Die 1 SSO-Verknüpfung dieses Providers wird mit gelöscht. Das Konto bleibt bestehen, meldet sich aber nicht mehr über diesen Provider an.';
    }
    return `Die ${n} SSO-Verknüpfungen dieses Providers werden mit gelöscht. Die Konten bleiben bestehen, melden sich aber nicht mehr über diesen Provider an.`;
}

/** The delete question (V75): names the links that go with the provider and the milder choice. */
export function deleteProviderDialog(target: { name: string; slug: string; issuer: string; identities: number }): DialogWords {
    // With no link there is nothing to keep, so the milder choice is not offered.
    const pause =
        target.identities === 0 ? '' : ' Soll der Provider nur pausieren, schalten Sie unter Bearbeiten „Aktiv“ aus. Die Verknüpfungen bleiben dann erhalten.';

    return {
        title: 'OIDC-Provider wirklich löschen?',
        subject: target.name,
        description: `${target.slug} · ${issuerHost(target.issuer)}. ${identitiesSentence(target.identities)}${pause}`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a delete fails (plan copy). */
export const DELETE_PROVIDER_FAILED = 'Der OIDC-Provider konnte nicht gelöscht werden.';
