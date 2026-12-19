/**
 * German copy and row mapping for the activity page and the shared timeline.
 *
 * Template-only strings of the rebuilt activity page live here (module-level, testable),
 * not in the `.vue` files.
 */
import type { TimelineItem } from '@noix-dev/brix-vue';

import { eventLabel, eventTone, extraDescription } from './activityEvents';
import { isoLocal, timeOfDay, type ActivityBurst, type ActivityEntry, type ActivityRow } from './activityGroups';
import { formatDateTime } from './dates';

export const LOG_LABELS: Record<string, string> = {
    organization: 'Kunden',
    registry: 'Registries und Domains',
    package: 'Pakete',
    user: 'Nutzer',
    oci: 'Speicherbereinigung',
    retention: 'Retention',
};

/** Select options for the area filter. `''` is "no filter", as `useActivityQuery.setLog` reads it. */
export function logOptions(names: string[]): { value: string; label: string }[] {
    return [{ value: '', label: 'Alle Bereiche' }, ...names.map((name) => ({ value: name, label: LOG_LABELS[name] ?? name }))];
}

export const SUBJECT_LABELS: Record<string, string> = {
    Organization: 'Kunde',
    Group: 'Registry',
    Package: 'Paket',
    User: 'Nutzer',
    Domain: 'Domain',
    Upstream: 'Upstream',
    Webhook: 'Webhook',
};

export const SUBJECT_PLURALS: Record<string, string> = {
    Organization: 'Kunden',
    Group: 'Registries',
    Package: 'Pakete',
    User: 'Nutzer',
    Domain: 'Domains',
    Upstream: 'Upstreams',
    Webhook: 'Webhooks',
};

const UNKNOWN_PLURAL = 'Einträge';

export function subjectText(type: string, label?: string | null): string {
    const name = SUBJECT_LABELS[type] ?? type;

    return label ? `${name} · ${label}` : name;
}

const EVENT_VERBS: Record<string, string> = {
    created: 'erstellt',
    updated: 'aktualisiert',
    deleted: 'gelöscht',
    retention_applied: 'zurückgehalten',
    storage_swept: 'bereinigt',
};

const EVENT_NOUNS: Record<string, string> = {
    created: 'Neuanlagen',
    updated: 'Änderungen',
    deleted: 'Löschungen',
    retention_applied: 'Retention-Läufe',
    storage_swept: 'Bereinigungen',
};

/**
 * "12 Pakete aktualisiert", or in `compact` "3 Änderungen um 14:32": there every entry shares
 * one subject already, so naming its type would say nothing new.
 */
export function burstHeadline(burst: ActivityBurst, compact: boolean): string {
    const sample = burst.entries[0];
    const count = burst.count;

    if (compact) {
        const noun = (sample.event && EVENT_NOUNS[sample.event]) ?? 'Ereignisse';

        return `${count} ${noun} um ${entryTime(sample)}`;
    }

    const plural = (sample.subject_type && SUBJECT_PLURALS[sample.subject_type]) ?? UNKNOWN_PLURAL;
    const verb = (sample.event && EVENT_VERBS[sample.event]) ?? eventLabel(sample.event, sample.description).toLowerCase();

    return `${count} ${plural} ${verb}`;
}

export interface ActivityScope {
    subject: { type: string; label: string | null } | null;
    causer: { id: string; name: string | null } | null;
}

/** What the view is narrowed to ("Paket acme/foo und Nutzer Lena"), or null when it is not. */
export function scopeLabel(scope: ActivityScope): string | null {
    const parts: string[] = [];

    if (scope.subject) {
        const { type, label } = scope.subject;

        parts.push(label ? `${SUBJECT_LABELS[type] ?? 'Eintrag'} ${label}` : (SUBJECT_PLURALS[type] ?? UNKNOWN_PLURAL));
    }

    if (scope.causer) {
        parts.push(`Nutzer ${scope.causer.name ?? 'Unbekannt'}`);
    }

    return parts.length === 0 ? null : parts.join(' und ');
}

export function scopeNotice(scope: ActivityScope): string | null {
    const label = scopeLabel(scope);

    return label === null ? null : `Gefiltert auf ${label}`;
}

/** The removable pills of the filter bar: the area first, then what the view is scoped to. */
export function activityFilterPills(logLabel: string | null, scope: ActivityScope): { id: 'log' | 'scope'; label: string }[] {
    const pills: { id: 'log' | 'scope'; label: string }[] = [];
    const scoped = scopeLabel(scope);

    if (logLabel) {
        pills.push({ id: 'log', label: `Bereich: ${logLabel}` });
    }

    if (scoped) {
        pills.push({ id: 'scope', label: scoped });
    }

    return pills;
}

export const ACTIVITY_COPY = {
    title: 'Aktivitätsprotokoll',
    lead: 'Wer hat was geändert — über Organisationen, Registries, Pakete und Nutzer.',
    newestFirst: 'Neueste zuerst',
    oldestFirst: 'Älteste zuerst',
    empty: 'Noch keine Aktivität.',
    filteredEmptyTitle: 'Keine Einträge für diesen Filter.',
    filteredEmptyText(scope: ActivityScope, logLabel: string | null): string {
        if (scope.causer?.name && logLabel) {
            return `${scope.causer.name} hat im Bereich „${logLabel}“ nichts geändert.`;
        }

        return 'Für diese Auswahl gibt es keine Einträge.';
    },
    entryCount: (total: number) => (total === 1 ? '1 Eintrag' : `${total} Einträge`),
    rangeLabel: (from: number, to: number, total: number) => `${from}–${to} von ${total}`,
    pageLabel: (current: number, last: number) => `Seite ${current} von ${last}`,
    noChanges: 'Keine geänderten Felder aufgezeichnet.',
    deletedNoFields: 'Gelöscht, keine Felder aufgezeichnet.',
    newlySet: 'Neu gesetzt',
    structured: 'Strukturierter Wert — siehe Rohdaten',
    showRaw: 'Rohdaten anzeigen',
    rawLabel: 'Rohdaten',
    sortLabel: 'Sortierung',
    detailDescription: 'Die Felder, die dieser Eintrag geändert hat.',
    field: 'Feld',
    before: 'Vorher',
    after: 'Nachher',
    emptyValue: 'leer',
    nullValue: 'null',
    close: 'Schließen',
    byLine: (causer: string | null) => `von ${causer ?? 'System'}`,
} as const;

export type ChangeValue = { kind: 'text' | 'empty' | 'null' | 'structured'; text: string };
export type ChangeCell = ChangeValue | { kind: 'new'; text: 'Neu gesetzt' };

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

export function formatChangeValue(value: unknown): ChangeValue {
    if (value === true) {
        return { kind: 'text', text: 'Ja' };
    }

    if (value === false) {
        return { kind: 'text', text: 'Nein' };
    }

    if (value === null || value === undefined) {
        return { kind: 'null', text: ACTIVITY_COPY.nullValue };
    }

    if (value === '') {
        return { kind: 'empty', text: ACTIVITY_COPY.emptyValue };
    }

    if (typeof value === 'object') {
        return { kind: 'structured', text: ACTIVITY_COPY.structured };
    }

    if (typeof value === 'string' && ISO_DATE_TIME.test(value) && !Number.isNaN(new Date(value).getTime())) {
        return { kind: 'text', text: formatDateTime(value) };
    }

    return { kind: 'text', text: String(value) };
}

function entriesOf(value: unknown): [string, unknown][] | null {
    if (value === null || typeof value !== 'object') {
        return null;
    }

    return Object.entries(value);
}

/**
 * Rows for the change table. `'deleted'`: the log carries no attributes at all (a deletion
 * records none). `'none'`: it carries an empty set. A key absent from `old` was newly set.
 * An empty PHP array reaches us as `[]`, which `Object.entries` handles like `{}`.
 */
export function changeRows(changes: Record<string, unknown>): { field: string; before: ChangeCell; after: ChangeCell }[] | 'deleted' | 'none' {
    const attributes = entriesOf(changes.attributes);

    if (attributes === null) {
        return 'deleted';
    }

    if (attributes.length === 0) {
        return 'none';
    }

    const old = changes.old !== null && typeof changes.old === 'object' && !Array.isArray(changes.old) ? (changes.old as Record<string, unknown>) : {};

    return attributes.map(([field, after]) => ({
        field,
        before: Object.hasOwn(old, field) ? formatChangeValue(old[field]) : { kind: 'new', text: ACTIVITY_COPY.newlySet },
        after: formatChangeValue(after),
    }));
}

export { isoLocal };

/** The line the dialog shows for a deleted entry: a custom description, else the plain sentence. */
export function deletedText(event: string | null | undefined, description: string | null | undefined): string {
    return extraDescription(event, description) ?? ACTIVITY_COPY.deletedNoFields;
}

/** The instant to hand to brix and `Date`: the zone-aware stamp, else the legacy wall time. */
export function entryAt(entry: ActivityEntry): string | undefined {
    return entry.created_at_iso ?? isoLocal(entry.created_at_exact);
}

/** Built on first use, not at import: a module that never shows a time never builds it. */
let timeFormatter: Intl.DateTimeFormat | null = null;

/** `HH:mm` in the browser's time zone; the server's wall time when there is no zone-aware stamp. */
function entryTime(entry: ActivityEntry): string {
    if (!entry.created_at_iso) {
        return timeOfDay(entry.created_at_exact);
    }

    timeFormatter ??= new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

    return timeFormatter.format(new Date(entry.created_at_iso));
}

function entryItem(entry: ActivityEntry): TimelineItem {
    return {
        id: entry.id,
        at: entryAt(entry),
        actor: undefined,
        text: eventLabel(entry.event, entry.description),
        tone: eventTone(entry.event),
    };
}

/**
 * Maps presented rows to brix timeline items. The entry behind each item id comes back in
 * `entries`, so the component's slots can reach subject, causer and detail; `outcomes` holds
 * the outcome text of each group item ("3 erfolgreich, 1 fehlgeschlagen"), by item id.
 */
export function toTimelineItems(
    rows: ActivityRow[],
    // `showSubject` only steers the slots; the item text is the event wording either way.
    opts: { showSubject: boolean; compact: boolean },
): { items: TimelineItem[]; entries: Map<string | number, ActivityEntry>; outcomes: Map<string | number, string> } {
    const entries = new Map<string | number, ActivityEntry>();
    const outcomes = new Map<string | number, string>();
    const items: TimelineItem[] = rows.map((row) => {
        if (row.type === 'single') {
            entries.set(row.entry.id, row.entry);

            return entryItem(row.entry);
        }

        for (const entry of row.entries) {
            entries.set(entry.id, entry);
        }

        const id = `burst-${row.entries[0].id}`;

        if (row.outcome) {
            outcomes.set(id, row.outcome);
        }

        return {
            id,
            text: burstHeadline(row, opts.compact),
            children: row.entries.map(entryItem),
        };
    });

    return { items, entries, outcomes };
}
