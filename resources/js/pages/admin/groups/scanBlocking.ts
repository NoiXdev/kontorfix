/**
 * The scan-blocking settings screen's own logic, pulled out of `ScanBlocking.vue` for the
 * reason `packageAssignment.ts` gives: this repo's vitest runs in a `node` environment with no
 * component-mounting harness, so logic left inside a `.vue` file is logic nothing verifies.
 */

import type { Severity } from '@/lib/severity';

/**
 * Every word of the scan-blocking section that is not a server value, moved out of
 * `ScanBlocking.vue` unchanged. Pieces with a value in the middle are functions or, where the
 * value is drawn in its own element (the bold counts), a list of the text around it.
 */
export const SCAN_COPY = {
    heading: 'Auslieferung bei Schwachstellen blockieren',
    lead: 'Ab welchem Schweregrad diese Registry ein Image nicht mehr ausliefert — und wie lange ein neuer Fund vorher nur gemeldet wird.',
    severity: 'Ab Schweregrad',
    noBlock: 'Nicht blockieren (nur melden)',
    andAbove: (label: string): string => `${label} und darüber`,
    grace: 'Schonfrist in Tagen',
    graceHint: 'Ein neuer Fund wird so lange nur angezeigt, bevor er die Auslieferung stoppt.',
    instanceOff: 'Für diese Instanz ist keine Schwachstellenprüfung eingerichtet. Es werden keine neuen Scans ausgeführt.',
    instanceOffStillBlocking: ' — bereits gefundene Schwachstellen blockieren die Auslieferung aber weiterhin.',
    loading: 'Vorschau wird berechnet …',
    failed: 'Die Vorschau ist fehlgeschlagen.',
    /** The text around the two counts, which the page draws in bold: now, then later. */
    summary: ['', ' Image(s) würden ab dem Speichern sofort nicht mehr ausgeliefert, ', ' später.'] as const,
    blockedNow: 'blockiert sofort',
    blockedFrom: (day: string): string => `blockiert ab ${day}`,
    more: (count: number): string => `… und ${count} weitere.`,
    none: 'Mit dieser Einstellung würde derzeit kein Image blockiert.',
    save: 'Blockierung speichern',
};

/**
 * The hint for an instance whose scanner is off, honest about two independent facts: nothing
 * runs new scans, and (only when this registry has a STORED threshold, not a drafted one)
 * findings already recorded keep blocking. A registry with no stored threshold blocks nothing
 * whatever the instance switch says, so it gets no claim about findings that cannot exist.
 */
export function instanceOffHint(storedSeverity: Severity | null): string {
    // The base sentence ends in a full stop; the clause replaces it with a dash.
    return storedSeverity !== null ? SCAN_COPY.instanceOff.replace(/\.$/, '') + SCAN_COPY.instanceOffStillBlocking : SCAN_COPY.instanceOff;
}

/** One artifact `ScanBlockGuard::preview()` names — see that class for the shape's origin. */
export interface PreviewArtifact {
    package: string | null;
    digest: string;
    tags: string[];
    vulnerability_id: string;
    severity: Severity;
    /**
     * The server's own German label for `severity` (`VulnerabilitySeverity::label()`),
     * rendered as-is rather than re-derived from `severity.ts`'s `severityLabel()`: that
     * function is a client-side PRESENTATION mapping of the five known values, kept general
     * for Task 7's findings component, and re-deriving from it here would be a second,
     * independent statement of a label the server already computed and sent.
     */
    severity_label: string;
    blocked: boolean;
    /** `YYYY-MM-DD`, no time of day — `ScanBlockGuard::preview()` emits it with `toDateString()`. */
    blocks_at: string;
}

/** `ScanBlockGuard::preview()`'s whole answer, as the endpoint sends it. */
export interface ScanPreview {
    blocking_now: number;
    blocking_later: number;
    /**
     * Every artifact the proposed threshold qualifies, which is NOT `artifacts.length`:
     * `ScanBlockGuard::preview()` caps the named list (a registry can carry far more images
     * than anyone would read, and hydrating them all is what used to take the settings
     * screen down) while counting the whole registry exactly. The difference is what
     * `hiddenArtifacts()` turns into the "… und N weitere" line, so a capped list never
     * reads as the complete one.
     */
    artifacts_total: number;
    artifacts: PreviewArtifact[];
}

/**
 * Parses the scan-preview endpoint's JSON body into the typed shape above, tolerant of a
 * malformed or empty response — the same defensive parsing `postRetentionPreview()` applies
 * to its own endpoint's body, so a response that fails to match either shape degrades to
 * "nothing would be blocked" rather than throwing past the caller's own error handling.
 */
export function parseScanPreview(record: Record<string, unknown>): ScanPreview {
    const artifacts = Array.isArray(record.artifacts) ? (record.artifacts as PreviewArtifact[]) : [];

    return {
        blocking_now: typeof record.blocking_now === 'number' ? record.blocking_now : 0,
        blocking_later: typeof record.blocking_later === 'number' ? record.blocking_later : 0,
        // Falls back to what the list itself carries rather than to 0: a body without the
        // field must not make `hiddenArtifacts()` claim a NEGATIVE remainder, which would
        // read as "we are showing more than exists".
        artifacts_total: typeof record.artifacts_total === 'number' ? record.artifacts_total : artifacts.length,
        artifacts,
    };
}

/**
 * How many qualifying artifacts the preview is NOT showing — see `ScanPreview.artifacts_total`.
 *
 * Clamped at zero so a stale or hand-rolled body can only ever suppress the line, never
 * invert it.
 */
export function hiddenArtifacts(preview: ScanPreview): number {
    return Math.max(0, preview.artifacts_total - preview.artifacts.length);
}

/**
 * The request body for both the preview and the save endpoint.
 *
 * A BLANK field is passed through as `null`, never `Number()`'d: `Number('')` is `0`, not
 * `NaN`, so a grace-days field the operator has cleared (the Input component's v-model always
 * yields a string; an emptied field yields `''`) would otherwise silently become `0` — the
 * STRICTEST setting this control can express, "block as soon as a finding is recorded" — and
 * a customer-visible pull outage produced by someone who believed they had emptied a field is
 * not a harmless default. `null` falls into the FormRequest's `required` rule instead, the
 * same way a genuinely missing field always has, so the operator sees "Die Schonfrist ist
 * erforderlich." rather than having their input silently reinterpreted.
 *
 * Everything else IS converted with `Number()`: a value the operator actually typed, however
 * it arrived (a real `number` from the initial page load, or a numeric string from the
 * Input's v-model), is sent as a number rather than a string the server would have to parse
 * itself. `0` stays reachable — typing it is not blank.
 */
export function scanBlockingPayload(severity: Severity | null, graceDays: number | string): Record<string, unknown> {
    const isBlank = typeof graceDays === 'string' && graceDays.trim() === '';

    return { scan_block_severity: severity, scan_block_grace_days: isBlank ? null : Number(graceDays) };
}
