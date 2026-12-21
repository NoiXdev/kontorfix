/**
 * The words of the webhooks index (incoming, outgoing, the held secret reveal and the dialogs),
 * and the pure logic behind them. No brix import here: the page hands these to brix components,
 * and the sentences stay testable on their own. Event and provider names come from the form
 * module, so the index and the forms never disagree.
 */
import { incomingWebhookProviderOptions, webhookEventLabels, type WebhookEventKey } from './webhookForm';

/** One of an outgoing webhook's latest deliveries, as the index ships it. */
export interface DeliveryRow {
    id: string;
    event: string;
    status_code: number | null;
    success: boolean;
    attempts: number;
    delivered_at: string | null;
    delivered_at_iso: string | null;
}

export interface WebhookRow {
    id: string;
    // Redacted by the server (V66); the full value is only on the edit page.
    url: string;
    events: string[];
    enabled: boolean;
    has_secret: boolean;
    // Null for legacy webhooks predating the organization column.
    organization: string | null;
    recent_deliveries: DeliveryRow[];
}

export interface IncomingRow {
    id: string;
    name: string;
    provider: string;
    enabled: boolean;
    url: string;
    // A relative string ("vor 3 Tagen"); the ISO twin sorts and feeds the relative time.
    last_received_at: string | null;
    last_received_at_iso: string | null;
}

export interface AuditIncoming {
    id: string;
    incoming_webhook_id: string | null;
    source: string | null;
    provider: string;
    repo_url: string | null;
    signature_valid: boolean;
    matched_packages: number;
    status_code: number | null;
    ip: string | null;
    payload: unknown;
    received_at: string | null;
    received_at_iso: string | null;
}

export interface AuditOutgoing {
    id: string;
    webhook_id: string;
    url: string | null;
    event: string;
    status_code: number | null;
    success: boolean;
    attempts: number;
    error: string | null;
    payload: unknown;
    delivered_at: string | null;
    delivered_at_iso: string | null;
}

/** The index's tabs, in the URL as `?tab=` (V62). The first is the fallback and writes no query. */
export const WEBHOOK_TABS = ['eingehend', 'ausgehend', 'audit'] as const;
export type WebhookTab = (typeof WEBHOOK_TABS)[number];

export const PAGE_COPY = {
    title: 'Webhooks',
    tabs: { eingehend: 'Eingehend', ausgehend: 'Ausgehend', audit: 'Audit' } satisfies Record<WebhookTab, string>,
    listLabel: 'Webhook-Bereiche',
} as const;

/** The one-time reveal of a new or regenerated incoming secret (V56). */
export const REVEAL_COPY = {
    title: 'Secret erstellt — nur jetzt sichtbar',
    url: 'Endpoint-URL (im Git-Host eintragen)',
    secret: 'Secret (im Git-Host als Webhook-Secret hinterlegen)',
    note: 'Das Secret wird nur einmal angezeigt. Bewahren Sie es sicher auf.',
    copyUrl: 'URL kopieren',
    copySecret: 'Secret kopieren',
    dismiss: 'Schließen',
} as const;

/** An incoming provider's name (V67): `github` → „GitHub“; an unknown one as it came. */
export function incomingProviderLabel(value: string): string {
    return incomingWebhookProviderOptions.find((o) => o.value === value)?.label ?? value;
}

/** An outgoing event's name; the test ping is „Test“, an unknown event stays as it came. */
export function webhookEventLabel(event: string): string {
    if (event === 'ping') {
        return 'Test';
    }

    return Object.hasOwn(webhookEventLabels, event) ? webhookEventLabels[event as WebhookEventKey] : event;
}

/** The edit form's note for stored events that can no longer be subscribed to, or null. */
export function retiredEventsNote(events: readonly string[]): string | null {
    if (events.length === 0) {
        return null;
    }
    const names = events.map((event) => `„${webhookEventLabel(event)}“`).join(', ');

    return events.length === 1
        ? `Dieser Webhook abonniert ${names}. Das Event wird nicht mehr versendet und beim Speichern entfernt. Wählen Sie ein anderes Event.`
        : `Dieser Webhook abonniert ${names}. Diese Events werden nicht mehr versendet und beim Speichern entfernt. Wählen Sie ein anderes Event.`;
}

/** The legacy disclosure's summary, split so the variable name can be set in mono. */
export const LEGACY_SUMMARY = { before: 'Legacy-Endpunkte (globales ', code: 'KONTORFIX_INCOMING_WEBHOOK_SECRET', after: ')' } as const;

export const INCOMING_COPY = {
    heading: 'Eingehende Webhooks',
    lead: 'Pro Git-Host/Repo ein eigener Endpunkt mit eigenem Secret. Push löst den Sync passender Pakete aus.',
    add: 'Endpunkt anlegen',
    columns: {
        name: 'Name',
        provider: 'Provider',
        url: 'URL',
        enabled: 'Aktiv',
        last_received_at: 'Zuletzt empfangen',
    },
    // "plan copy": the filter bar's and the search field's names; the mockup shows no text for them.
    filterLabel: 'Eingehende Webhooks filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name oder URL suchen',
    providerFilter: 'Provider',
    activeFilter: 'Aktiv',
    yes: 'Ja',
    no: 'Nein',
    allActive: 'Alle',
    reset: 'Zurücksetzen',
    empty: 'Noch keine eingehenden Endpunkte angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    never: 'nie',
    disabledNote: 'ausgeschaltet: Pushes werden abgelehnt',
    copyUrlLabel: (name: string) => `URL von ${name} kopieren`,
    regenerateLabel: (name: string) => `Secret für ${name} neu erzeugen`,
    // "plan copy": the delete button's name, as on the other access pages.
    deleteLabel: (name: string) => `${name} löschen`,
    activeLabel: (name: string) => `${name} aktiv`,
    legacyCopyLabel: (providerLabel: string) => `${providerLabel}-URL kopieren`,
} as const;

/** The legacy disclosure's line: whether the global secret is set. */
export function legacyStatus(configured: boolean): string {
    return `${configured ? 'Konfiguriert.' : 'Kein globales Secret gesetzt.'} Die neuen Endpunkte oben sind der empfohlene Weg.`;
}

/** The count above the incoming table: all of them, or how many of them match the filters. */
export function endpointCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Endpunkt' : `${total} Endpunkte`;
}

interface DialogWords {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
}

/**
 * The regenerate question (V57): the endpoint is the subject; provider and last receipt are the
 * description's first sentence, then what the new secret costs until the git host has it.
 */
export function regenerateDialog(row: { name: string; providerLabel: string; lastReceived: string | null }): DialogWords {
    const received = row.lastReceived !== null ? `zuletzt empfangen ${row.lastReceived}` : 'noch nie empfangen';

    return {
        title: 'Neues Secret erzeugen?',
        subject: row.name,
        description: `${row.providerLabel} · ${received}. Das alte wird ungültig. Bis das neue Secret im Git-Host eingetragen ist, werden Pushes dieses Endpunkts abgelehnt.`,
        confirmLabel: 'Neu erzeugen',
        cancelLabel: 'Abbrechen',
    };
}

export const REGENERATE_FAILED = 'Das Secret konnte nicht neu erzeugt werden.';

/** The incoming delete question (V57). "plan copy": the description; the mockup shows none. */
export function deleteIncomingDialog(row: { name: string; providerLabel: string }): DialogWords {
    return {
        title: 'Eingehenden Webhook wirklich löschen?',
        subject: row.name,
        description: `${row.providerLabel}. Pushes an diesen Endpunkt werden danach abgelehnt.`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

export const DELETE_INCOMING_FAILED = 'Der eingehende Webhook konnte nicht gelöscht werden.';

export const OUTGOING_COPY = {
    heading: 'Ausgehende Webhooks',
    add: 'Webhook hinzufügen',
    fanOut: 'Jeder aktive Webhook erhält die Ereignisse aller Organisationen dieser Instanz. Die Spalte „Organisation“ nennt nur, wem er gehört.',
    columns: {
        url: 'URL',
        organization: 'Organisation',
        events: 'Events',
        has_secret: 'Auth',
        enabled: 'Aktiv',
        recent_deliveries: 'Letzte Zustellungen',
    },
    // "plan copy": the filter bar's and the search field's names; the mockup shows no text for them.
    filterLabel: 'Ausgehende Webhooks filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach URL suchen',
    activeFilter: 'Aktiv',
    yes: 'Ja',
    no: 'Nein',
    allActive: 'Alle',
    reset: 'Zurücksetzen',
    signed: 'Signiert',
    noDeliveries: 'Noch keine Zustellungen.',
    empty: 'Noch keine Webhooks angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    test: 'Test senden',
    testing: 'Test wird eingereiht…',
    testDisabledHint: 'Ausgeschaltet — zuerst einschalten.',
    edit: 'Bearbeiten',
    delete: 'Löschen',
    delivering: 'wird zugestellt',
    // The row menu's kebab is named by brix from the row's label, with these same words.
    menuLabel: (url: string) => `Aktionen für ${url}`,
    activeLabel: (url: string) => `${url} aktiv`,
    openDeliveryLabel: (event: string, when: string | null) =>
        when !== null && when !== '' ? `Zustellung ${event} ${when} im Audit öffnen` : `Zustellung ${event} im Audit öffnen`,
} as const;

/** The count above the outgoing table: all of them, or how many of them match the filters. */
export function webhookCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Webhook' : `${total} Webhooks`;
}

/** The outgoing delete question (V57): the redacted URL is the subject, its events lead the description. */
export function deleteWebhookDialog(row: { url: string; events: readonly string[] }): DialogWords {
    return {
        title: 'Webhook wirklich löschen?',
        subject: row.url,
        description: `${row.events.map(webhookEventLabel).join(', ')}. Das Ziel erhält danach keine Ereignisse mehr. Seine Zustellungen verschwinden auch aus dem Audit.`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

export const DELETE_WEBHOOK_FAILED = 'Der Webhook konnte nicht gelöscht werden.';
export const TOGGLE_FAILED = 'Die Änderung konnte nicht gespeichert werden.';
export const TEST_FAILED = 'Der Test konnte nicht eingereiht werden.';

/** The id of a delivery's audit entry, the target of a click on a recent delivery (V63). */
export function deliveryAnchor(id: string): string {
    return `zustellung-${id}`;
}

/**
 * A delivery badge's tone: the server's `success` flag first, then a status code means a refusal;
 * no code at all is neutral.
 */
export function deliveryTone(delivery: { success: boolean; status_code: number | null }): 'success' | 'danger' | 'neutral' {
    if (delivery.success) {
        return 'success';
    }
    return delivery.status_code !== null ? 'danger' : 'neutral';
}

/** True once a test ping is among the deliveries that was not there when „Test senden“ was pressed. */
export function pingSettled(knownPingIds: readonly string[], deliveries: readonly { id: string; event: string }[]): boolean {
    return deliveries.some((d) => d.event === 'ping' && !knownPingIds.includes(d.id));
}

/** How long a sent test waits before its one reload of the deliveries. No polling after it. */
export const PING_SETTLE_MS = 5000;

// --- The audit tab (V53, V63) ---

export const AUDIT_COPY = {
    heading: 'Audit',
    webhookFilter: 'Webhook',
    statusFilter: 'Status',
    all: 'Alle',
    ok: 'Erfolgreich',
    failed: 'Fehlgeschlagen',
    reset: 'Zurücksetzen',
    // "plan copy": the filter bar's own name; the mockup shows no text for it.
    filterLabel: 'Audit filtern',
    emptyIncoming: 'Noch keine eingehenden Ereignisse.',
    emptyOutgoing: 'Noch keine ausgehenden Zustellungen.',
    // "plan copy": the shared filtered-empty sentence the other pages use.
    filteredEmpty: 'Keine Treffer für diese Filter.',
    signatureValid: 'Signatur gültig',
    signatureInvalid: 'Signatur ungültig',
    payload: 'Nutzlast',
    redeliver: 'Erneut zustellen',
    redeliverHint: 'Sendet dieselbe Nutzlast noch einmal an die aktuelle URL.',
    incomingHeading: (n: number) => `Eingehend (letzte ${n})`,
    outgoingHeading: (n: number) => `Ausgehend (letzte ${n})`,
    attemptLabel: (n: number) => `Versuch ${n}`,
    senderIp: (ip: string) => `Absender-IP ${ip}`,
} as const;

export type AuditStatusFilter = 'all' | 'ok' | 'failed';

export interface AuditFilter {
    /** `all`, `in:{id}` or `out:{id}`. */
    webhook: string;
    status: AuditStatusFilter;
}

/** The Webhook filter's choices: „Alle“, then each incoming endpoint by name, then each outgoing one by its redacted URL. */
export function auditWebhookOptions(
    incoming: readonly { id: string; name: string }[],
    outgoing: readonly { id: string; url: string }[],
): { value: string; label: string }[] {
    return [
        { value: 'all', label: AUDIT_COPY.all },
        ...incoming.map((i) => ({ value: `in:${i.id}`, label: i.name })),
        ...outgoing.map((o) => ({ value: `out:${o.id}`, label: o.url })),
    ];
}

/**
 * The audit entries that pass both filters, client-side over what is loaded. Incoming „ok“ is a
 * valid signature, outgoing „ok“ a successful delivery (the pill colours). A webhook filter names
 * one side, so the other side is empty.
 */
export function filterAudit<
    I extends { incoming_webhook_id: string | null; signature_valid: boolean },
    O extends { webhook_id: string; success: boolean },
>(audit: { incoming: readonly I[]; outgoing: readonly O[] }, filter: AuditFilter): { incoming: I[]; outgoing: O[]; shown: number; total: number } {
    const wantsOk = filter.status === 'ok';
    const byStatus = (ok: boolean) => filter.status === 'all' || ok === wantsOk;

    const incoming = audit.incoming.filter((e) => {
        if (filter.webhook !== 'all' && filter.webhook !== `in:${e.incoming_webhook_id}`) {
            return false;
        }
        return byStatus(e.signature_valid);
    });
    const outgoing = audit.outgoing.filter((d) => {
        if (filter.webhook !== 'all' && filter.webhook !== `out:${d.webhook_id}`) {
            return false;
        }
        return byStatus(d.success);
    });

    return { incoming, outgoing, shown: incoming.length + outgoing.length, total: audit.incoming.length + audit.outgoing.length };
}

/** The count in the audit's filter bar: „x von y“ while filtered, else how many entries are loaded. "plan copy" for the unfiltered form. */
export function auditCountLabel(shown: number, total: number, filtered: boolean): string {
    if (filtered) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Eintrag' : `${total} Einträge`;
}

/** The redelivery question (V53): the redacted URL is the subject; event and first delivery lead the description. */
export function redeliverDialog(row: { url: string; event: string; firstAt: string }): DialogWords {
    return {
        title: 'Zustellung erneut senden?',
        subject: row.url,
        description: `${webhookEventLabel(row.event)} · zuerst am ${row.firstAt}. Die gespeicherte Nutzlast geht noch einmal an die aktuelle URL des Webhooks, mit bis zu drei Versuchen. Das Ergebnis erscheint als neuer Eintrag im Audit.`,
        confirmLabel: 'Erneut zustellen',
        cancelLabel: 'Abbrechen',
    };
}

export const REDELIVER_DISABLED = 'Der Webhook ist ausgeschaltet. Schalten Sie ihn unter „Ausgehend“ ein und versuchen Sie es erneut.';
export const REDELIVER_FAILED = 'Die Zustellung konnte nicht eingereiht werden.';

// --- The forms (V53, V64, V66, V69) ---

/** The outgoing add and edit form. */
export const FORM_COPY = {
    createTitle: 'Webhook hinzufügen',
    editTitle: 'Webhook bearbeiten',
    crumbIndex: 'Webhooks',
    crumbCreate: 'Hinzufügen',
    crumbEdit: 'Bearbeiten',
    url: 'URL',
    urlPlaceholder: 'https://hooks.example.com/kfx',
    urlEditHint: 'Steht im Pfad ein Token, wird die URL in der Liste und im Audit gekürzt angezeigt.',
    secretCreate: 'Secret (optional)',
    secretEdit: 'Secret (leer lassen = unverändert)',
    events: 'Events',
    organization: 'Organisation',
    organizationFixed: 'lässt sich nachträglich nicht ändern',
    enabled: 'Aktiv',
    enabledHint: 'Ein ausgeschalteter Webhook erhält nichts. Die Einstellungen bleiben erhalten.',
    test: 'Test senden',
    testing: 'Test wird eingereiht…',
    testDisabledHint: 'Ausgeschaltet — zuerst einschalten.',
    cancel: 'Abbrechen',
    create: 'Anlegen',
    save: 'Speichern',
} as const;

/** The hint under the secret, split so the header name can be set in mono. */
export const SIGNATURE_HINT = {
    before: 'Mit Secret trägt jede Zustellung eine Signatur im Header ',
    code: 'X-Kontorfix-Signature',
    after: '.',
} as const;

/** The secret input's placeholder on the edit page: whether one is stored. Never the secret itself. */
export function secretPlaceholder(hasSecret: boolean): string {
    return hasSecret ? 'Ein Secret ist gespeichert.' : 'Kein Secret gespeichert.';
}

/** V69: the switch that drops a stored secret. "plan copy" for the hint. */
export const REMOVE_SECRET = {
    label: 'Gespeichertes Secret entfernen',
    hint: 'Zustellungen gehen danach ohne Signatur hinaus.',
} as const;

/** V64: where a new outgoing webhook lands, and that it still gets every organization's events. */
export function webhookTargetNote(target: { name: string; from_scope: boolean }): string {
    const fanOut = 'Er erhält die Ereignisse aller Organisationen dieser Instanz.';

    return target.from_scope
        ? `Wird in ${target.name} angelegt, der oben gewählten Organisation. ${fanOut}`
        : `Wird in ${target.name} angelegt, Ihrer eigenen Organisation, weil oben „Alle Organisationen“ gewählt ist. ${fanOut}`;
}

/** The incoming endpoint form. */
export const INCOMING_FORM_COPY = {
    title: 'Eingehenden Endpunkt anlegen',
    crumbIndex: 'Webhooks',
    name: 'Name',
    namePlaceholder: 'GitHub – acme/tools',
    provider: 'Provider',
    note: 'Nach dem Anlegen werden URL und Secret einmalig angezeigt — tragen Sie beides im Git-Host als Webhook ein.',
    cancel: 'Abbrechen',
    create: 'Anlegen',
} as const;
