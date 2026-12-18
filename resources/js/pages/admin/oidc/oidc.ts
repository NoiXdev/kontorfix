/**
 * The words of the OIDC-Provider list (V74, V75, V85, V86, V87): the table, the e-mail trust
 * question in both directions, the secret rotation dialog and the delete question; and of the
 * create and edit form (V70) with its discovery and the „Eingetragene Endpunkte ersetzen?“ dialog.
 * No brix import here: the page hands these to brix components, and the sentences stay testable on
 * their own.
 */

import type { JsonPostResult } from '@/composables/previewTransport';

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

/*
 * The provider form (V70, V87, V88): add and edit share it, in four sections, with the redirect URI
 * drawn from the typed slug and a discovery that asks before it replaces typed endpoints.
 */

export const FORM_COPY = {
    createTitle: 'OIDC-Provider hinzufügen',
    editTitle: 'OIDC-Provider bearbeiten',
    crumbs: { index: 'OIDC-Provider', create: 'Hinzufügen' },
    sections: {
        connection: 'Verbindung',
        endpoints: 'Endpunkte',
        accounts: 'Kontoanlage',
        security: 'Sicherheit',
    },
    fields: {
        name: 'Name',
        slug: 'Slug',
        client_id: 'Client-ID',
        client_secret: 'Client-Secret',
        issuer: 'Issuer',
        authorization_endpoint: 'Authorization-Endpoint',
        token_endpoint: 'Token-Endpoint',
        userinfo_endpoint: 'Userinfo-Endpoint (optional)',
        jwks_uri: 'JWKS-URI',
        scopes: 'Scopes',
        default_organization_id: 'Standard-Organisation (optional)',
        default_role: 'Standard-Rolle',
        enabled: 'Aktiv',
        allow_registration: 'Selbstregistrierung erlauben',
        trusts_email_claim: 'E-Mail-Zusicherung vertrauen',
    },
    slugPlaceholder: 'keycloak',
    issuerPlaceholder: 'https://idp.example.com',
    scopesPlaceholder: 'openid email profile',
    redirectUri: 'Redirect-URI',
    redirectUriHint: 'Tragen Sie diese Adresse beim Provider als erlaubte Redirect-URI ein. Ändern Sie den Slug, ändert sie sich mit.',
    // Plan copy: the mockup shows the button's text only; the name says what it copies.
    copyRedirectUri: 'Redirect-URI kopieren',
    registrationHint: 'An: Wer sich zum ersten Mal über diesen Provider anmeldet, bekommt ein neues Konto.',
    defaultsHint: 'Gilt für Konten, die sich selbst registrieren.',
    enabledHint: 'Aus: Der Knopf verschwindet von der Anmeldeseite. Verknüpfungen bleiben erhalten.',
    cancel: 'Abbrechen',
    create: 'Anlegen',
    save: 'Speichern',
} as const;

/**
 * Plan copy: the mockup's „leer lassen = gespeichertes Secret behalten“ was a placeholder, cut off in
 * the half-width field, so the sentence moves into the hint and the placeholder stays short.
 */
export const SECRET_KEEP_HINT = 'Leer lassen, um das gespeicherte Secret zu behalten.';
export const SECRET_KEEP_PLACEHOLDER = 'unverändert';
export const SECRET_ROTATE_HINT = 'Für einen Wechsel gibt es auch „Client-Secret rotieren“ in der Liste.';

/** The secret field's hint: only while a stored secret is kept by a blank field. */
export function secretHint(keepsSecret: boolean): string | undefined {
    return keepsSecret ? `${SECRET_KEEP_HINT} ${SECRET_ROTATE_HINT}` : undefined;
}

/** Today's full sentence (inventory §9 item 13); the mockup cuts it short, the contract keeps it. */
export const TRUST_WARNING =
    'Erlaubt diesem Provider, ein bestehendes Konto allein anhand einer als verifiziert zugesicherten E-Mail-Adresse zu beanspruchen und automatisch damit zu verknüpfen. Nur für Provider aktivieren, denen bei der E-Mail-Verifizierung vertraut wird — ein weniger vertrauenswürdiger Provider könnte sonst eine fremde Adresse behaupten und sich so als dieses Konto anmelden.';

/** The callback address for a slug; an empty slug is drawn as an ellipsis. */
export function redirectUriFor(template: string, slug: string): string {
    return template.replace('{slug}', slug === '' ? '…' : slug);
}

export const DISCOVERY_COPY = {
    load: 'Aus Discovery laden',
    loading: 'Lade…',
    discovered: (host: string): string => `Endpunkte übernommen von ${host}. Prüfen Sie sie vor dem Speichern.`,
    throttled: 'Zu viele Abrufe in kurzer Zeit. Bitte warten Sie eine Minute.',
    failed: 'Discovery ist fehlgeschlagen.',
    dialogTitle: 'Eingetragene Endpunkte ersetzen?',
    dialogLead: 'Discovery liefert für diese Felder andere Werte:',
    before: 'bisher',
    after: 'neu',
    keep: 'Behalten',
    replace: 'Ersetzen',
} as const;

export const NO_ISSUER = 'Bitte zuerst eine Issuer-URL eingeben.';

/** The host a discovery came from, for the success line. */
export function discoveredHost(issuer: string): string {
    return issuerHost(issuer);
}

export type DiscoveredEndpoints = {
    issuer: string;
    authorization_endpoint: string;
    token_endpoint: string;
    userinfo_endpoint: string | null;
    jwks_uri: string;
};

export type DiscoveryOutcome = { kind: 'ok'; endpoints: DiscoveredEndpoints } | { kind: 'error'; tone: 'danger' | 'warning'; text: string };

/** Sorts a discovery answer: the endpoints, or the words and tone of what went wrong. */
export function discoveryOutcome(result: JsonPostResult): DiscoveryOutcome {
    const failed: DiscoveryOutcome = { kind: 'error', tone: 'danger', text: DISCOVERY_COPY.failed };

    switch (result.kind) {
        case 'invalid':
            return { kind: 'error', tone: 'danger', text: result.message ?? DISCOVERY_COPY.failed };
        case 'throttled':
            return { kind: 'error', tone: 'warning', text: DISCOVERY_COPY.throttled };
        case 'failed':
            return failed;
        case 'ok': {
            const { issuer, authorization_endpoint, token_endpoint, userinfo_endpoint, jwks_uri } = result.data;
            if (
                typeof issuer !== 'string' ||
                typeof authorization_endpoint !== 'string' ||
                typeof token_endpoint !== 'string' ||
                typeof jwks_uri !== 'string'
            ) {
                return failed;
            }

            return {
                kind: 'ok',
                endpoints: {
                    issuer,
                    authorization_endpoint,
                    token_endpoint,
                    userinfo_endpoint: typeof userinfo_endpoint === 'string' ? userinfo_endpoint : null,
                    jwks_uri,
                },
            };
        }
    }
}

export const ENDPOINT_FIELDS = ['authorization_endpoint', 'token_endpoint', 'userinfo_endpoint', 'jwks_uri'] as const;

export type EndpointField = (typeof ENDPOINT_FIELDS)[number];

export interface DiscoveryConflict {
    field: EndpointField;
    before: string;
    after: string;
}

/** The typed endpoints discovery would change: filled and different (a missing value counts as ''). */
export function discoveryConflicts(current: Record<EndpointField, string>, found: DiscoveredEndpoints): DiscoveryConflict[] {
    return ENDPOINT_FIELDS.flatMap((field) => {
        const before = current[field];
        const after = found[field] ?? '';

        return before !== '' && before !== after ? [{ field, before, after }] : [];
    });
}

/**
 * The issuer and endpoints after a discovery. The issuer takes the normalised value unless it came
 * back empty; empty and equal fields take the found value; a conflicting field takes it only when
 * the user chose to replace.
 */
export function mergeDiscovery(
    current: Record<'issuer' | EndpointField, string>,
    found: DiscoveredEndpoints,
    replaceConflicts: boolean,
): Record<'issuer' | EndpointField, string> {
    const merged = { ...current, issuer: found.issuer !== '' ? found.issuer : current.issuer };

    for (const field of ENDPOINT_FIELDS) {
        const after = found[field] ?? '';
        const conflicts = current[field] !== '' && current[field] !== after;
        if (!conflicts || replaceConflicts) {
            merged[field] = after;
        }
    }

    return merged;
}
