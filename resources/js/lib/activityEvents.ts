import type { StateTone } from '@noix-dev/brix-vue';

/**
 * Presentation of a Spatie activity `event`.
 *
 * Spatie stores the event in English (`created`, `updated`, `deleted`). Both the timeline
 * and the detail dialog show it, so the wording and the colour live here rather than in
 * either component — otherwise the two drift apart the first time a label is reworded.
 *
 * An event nobody has mapped yet keeps its raw name instead of disappearing: a blank
 * marker hides that something happened, which is worse than an untranslated one.
 */

const EVENT_LABELS: Record<string, string> = {
    created: 'Erstellt',
    updated: 'Aktualisiert',
    deleted: 'Gelöscht',
    // The two events the OCI cleanup layers write by hand (RetentionRunner, OciSweeper) —
    // the first custom events in this log; everything above is Spatie's own vocabulary.
    retention_applied: 'Retention angewendet',
    storage_swept: 'Speicher bereinigt',
};

/**
 * German label for an activity event.
 *
 * `fallback` is used only when the entry carries no event at all — the caller passes the
 * activity's own description there, which is the one thing that always says something.
 */
export function eventLabel(event: string | null | undefined, fallback: string): string {
    if (!event) {
        return fallback;
    }

    return EVENT_LABELS[event] ?? event;
}

const EVENT_TONES: Record<string, StateTone> = {
    created: 'success',
    updated: 'info',
    deleted: 'danger',
    // Danger like `deleted`: a retention run deletes tags. The sweep stays neutral.
    retention_applied: 'danger',
    storage_swept: 'neutral',
};

/** brix tone for an activity event. Unmapped and missing events are neutral. */
export function eventTone(event: string | null | undefined): StateTone {
    if (!event) {
        return 'neutral';
    }

    return EVENT_TONES[event] ?? 'neutral';
}

/**
 * The description, for the rare entry whose description says something the label does not.
 *
 * None of the logged models set a description of their own, so Spatie writes the event name
 * into it — printing label and description side by side would put "Aktualisiert updated" on
 * every row, reintroducing the raw English word `eventLabel` exists to replace. `null` means
 * the label already covers it, including the no-event case where the label *is* the
 * description. A custom description added later shows up.
 */
export function extraDescription(event: string | null | undefined, description: string | null | undefined): string | null {
    if (!event || !description || description === event) {
        return null;
    }

    return description;
}
