/**
 * Folds activity log entries into bursts for the timeline view, and reads the browser-local
 * day and minute an entry belongs to. brix's timeline draws the day headings from `at`.
 *
 * Extracted from the component so the boundary cases can be tested: there is no frontend
 * runner for components, and the in-app browser cannot load this application, so logic left
 * inside a `.vue` file is logic nothing verifies.
 */

/** The presented row, as the controller sends it. */
export interface ActivityEntry {
    id: number;
    log_name: string | null;
    event: string | null;
    description: string;
    subject_type: string | null;
    subject_id: string | null;
    subject_label: string | null;
    causer: string | null;
    changes: Record<string, unknown>;
    created_at: string | null;
    /** Legacy wall time (`Y-m-d H:i:s`, no zone), the fallback when there is no ISO stamp. */
    created_at_exact?: string | null;
    /** ISO-8601 with offset: the instant to show in the browser's time zone. */
    created_at_iso?: string | null;
    /** Link to the subject's admin page, set only where the controller asked for links. */
    subject_url?: string | null;
    /** Id of the causer, for the "filter by this user" link. */
    causer_id?: string | null;
}

/** `Y-m-d H:i:s` → `Y-m-dTH:i:s`: a wall-clock string with no offset, read as browser-local. */
export function isoLocal(exact: string | null | undefined): string | undefined {
    return exact ? exact.replace(' ', 'T') : undefined;
}

/**
 * The instant an entry was logged at: the zone-aware stamp, else the legacy wall time read as
 * browser-local (the same reading `entryAt` hands to brix). Null when the entry has neither, or
 * when what it has is no time at all.
 */
export function entryInstant(entry: ActivityEntry): Date | null {
    const at = entry.created_at_iso ?? isoLocal(entry.created_at_exact);

    if (!at) {
        return null;
    }

    const date = new Date(at);

    return Number.isNaN(date.getTime()) ? null : date;
}

/** One formatter per zone, built on first use: `''` stands for the browser's own zone. */
const partFormatters = new Map<string, Intl.DateTimeFormat>();

function partsIn(date: Date, timeZone: string | undefined): Record<string, string> {
    const cacheKey = timeZone ?? '';
    let formatter = partFormatters.get(cacheKey);

    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-CA', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
            timeZone,
        });
        partFormatters.set(cacheKey, formatter);
    }

    // Assembled from the parts, not the formatted string: en-CA's pattern differs between
    // ICU versions, the parts do not.
    return Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
}

/** The calendar day of `date` in `timeZone` (the browser's when undefined), as `YYYY-MM-DD`. */
export function localDay(date: Date, timeZone?: string): string {
    const p = partsIn(date, timeZone);

    return `${p.year}-${p.month}-${p.day}`;
}

/** The minute of `date` in `timeZone` (the browser's when undefined), as `YYYY-MM-DDTHH:mm`. */
export function localMinute(date: Date, timeZone?: string): string {
    const p = partsIn(date, timeZone);

    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/**
 * The `HH:MM` an entry was logged at, or `—` when it carries no timestamp: the fallback for a
 * legacy entry without `created_at_iso`.
 *
 * Read straight out of the `Y-m-d H:i:s` string rather than through `Date`: the value is
 * wall-clock time with no offset, and a `Date` round trip could show a time from another day.
 */
export function timeOfDay(exact: string | null | undefined): string {
    if (!exact || exact.length < 16) {
        return '—';
    }

    return exact.slice(11, 16);
}

/**
 * A run of three or more entries folded into one expandable row.
 *
 * `entries` is the full raw run, unabridged — the expanded view shows every one of them,
 * including both write phases of a sync (see `count` below). `count` and `outcome` are
 * derived from that run collapsed to one representative per subject, so they describe the
 * number of *subjects* the burst is about rather than the number of log rows it contains.
 */
export interface ActivityBurst {
    type: 'burst';
    key: string;
    entries: ActivityEntry[];
    /** Distinct subjects in the run — the number the collapsed row's headline reports. */
    count: number;
    /** "N erfolgreich, M fehlgeschlagen", or null when that cannot be read off the entries. */
    outcome: string | null;
}

/** An entry too rare — alone or in a pair — to be worth folding. */
export interface ActivitySingle {
    type: 'single';
    entry: ActivityEntry;
}

export type ActivityRow = ActivitySingle | ActivityBurst;

/** Fewer than this many matching entries render individually rather than folding. */
const MIN_BURST_SIZE = 3;

/**
 * The bucket an entry belongs to for burst folding, or `null` when it has no timestamp to
 * bucket by — such an entry never folds with anything, rather than every timestamp-less
 * entry silently folding into one burst with every other.
 *
 * Minute + log_name + event + subject_type + causer, deliberately without the individual
 * subject: that omission is what turns twelve "package updated" rows about twelve different
 * packages into one "12 Pakete aktualisiert" row instead of leaving them all separate.
 *
 * The minute is the one in `timeZone` (the browser's when undefined), the zone the times and
 * day headings are shown in (D11), so a burst never spans a midnight the reader sees.
 */
function burstKey(entry: ActivityEntry, timeZone: string | undefined): string | null {
    const instant = entryInstant(entry);

    if (instant === null) {
        return null;
    }

    const minute = localMinute(instant, timeZone);

    return [minute, entry.log_name ?? '', entry.event ?? '', entry.subject_type ?? '', entry.causer ?? ''].join('|');
}

/**
 * One entry per distinct `subject_id` in a run, keeping the LAST entry seen for each subject
 * — entries arrive chronological, so a terminal status (`synced`/`failed`) this way replaces
 * a transitional one (`syncing`) rather than the other way round. An entry with no
 * `subject_id` never merges with anything, including another entry with no `subject_id`,
 * and keeps its own slot.
 *
 * `SyncPackage::handle()` writes two `updated` rows per package a resync touches — `syncing`
 * at the start, then `synced` or `failed` at the end — landing in the same minute with
 * identical log_name/event/subject_type/causer, so a batch resync's rows share a burst key
 * with themselves twice over. Counting or summarising the raw run would report twice the
 * number of packages actually touched, and would report "still syncing" for every one of
 * them until the moment its second row lands — an outcome that is structurally never
 * derivable in a fast batch. Collapsing to one row per subject first is what makes the
 * headline count and the success/failure tally describe the packages rather than the rows.
 */
function collapseBySubject(entries: ActivityEntry[]): ActivityEntry[] {
    const indexBySubject = new Map<string, number>();
    const collapsed: ActivityEntry[] = [];

    for (const entry of entries) {
        if (entry.subject_id === null) {
            collapsed.push(entry);
            continue;
        }

        const existingIndex = indexBySubject.get(entry.subject_id);

        if (existingIndex === undefined) {
            indexBySubject.set(entry.subject_id, collapsed.length);
            collapsed.push(entry);
        } else {
            collapsed[existingIndex] = entry;
        }
    }

    return collapsed;
}

/**
 * Folds runs of three or more *consecutive* entries that share a minute, log, event, subject
 * type and causer into one expandable burst; everything else — including a matching pair, or
 * three matching entries separated by an unrelated one — stays individual rows.
 *
 * Deliberately consecutive-only, not "anywhere in the list": pulling a later matching entry
 * forward into an earlier burst would reorder the timeline out from under a reader following
 * it top to bottom, folding together two occasions that merely share a signature rather than
 * one continuous burst of activity.
 *
 * Only applied when `chronological` is true. The global activity page can be sorted by
 * `description` or `log_name` (see `useActivityQuery.ts` / `ActivityController::SORTABLE`),
 * and under those orderings time-adjacent rows carry no relationship to each other — folding
 * them would present an accidental adjacency as a burst that never happened. The per-subject
 * tabs are always chronological, so they always pass `true`.
 *
 * The order of `entries` is preserved: a burst's own `entries` are in the order the caller
 * gave them. Order is the caller's decision, never something to re-sort here.
 *
 * `timeZone` is for tests; the page leaves it undefined, which is the browser's zone.
 */
export function groupBursts(entries: ActivityEntry[], chronological: boolean, timeZone?: string): ActivityRow[] {
    if (!chronological) {
        return entries.map((entry) => ({ type: 'single', entry }));
    }

    const rows: ActivityRow[] = [];
    let run: ActivityEntry[] = [];
    let runKey: string | null = null;

    const flushRun = () => {
        if (run.length >= MIN_BURST_SIZE) {
            const collapsed = collapseBySubject(run);
            rows.push({ type: 'burst', key: runKey as string, entries: run, count: collapsed.length, outcome: burstOutcome(collapsed) });
        } else {
            for (const pending of run) {
                rows.push({ type: 'single', entry: pending });
            }
        }

        run = [];
        runKey = null;
    };

    for (const entry of entries) {
        const key = burstKey(entry, timeZone);

        if (key !== null && key === runKey) {
            run.push(entry);
            continue;
        }

        flushRun();

        if (key === null) {
            rows.push({ type: 'single', entry });
        } else {
            run = [entry];
            runKey = key;
        }
    }

    flushRun();

    return rows;
}

/** A plain object, or null for anything else — `changes` is shaped per key by whatever wrote it. */
function asRecord(value: unknown): Record<string, unknown> | null {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    return value as Record<string, unknown>;
}

/**
 * "N erfolgreich, M fehlgeschlagen" for a burst, derived from each entry's `sync_status`
 * change (Spatie writes the bare event name into `description`, so the entries carry no
 * text of their own to summarise — this is the only signal available). Called with the run
 * already collapsed to one entry per subject — see `collapseBySubject` — so a subject with a
 * transitional `syncing` row that is not part of this input no longer masks its own settled
 * outcome.
 *
 * Returns null the moment one entry's outcome cannot be read as a plain success or failure —
 * missing, mid-flight (`pending`/`syncing`), or simply not a sync event at all. A burst whose
 * outcome cannot be derived unambiguously shows only its count; guessing a number here would
 * misreport the log it exists to be an honest record of.
 */
export function burstOutcome(entries: ActivityEntry[]): string | null {
    let succeeded = 0;
    let failed = 0;

    for (const entry of entries) {
        const status = asRecord(entry.changes.attributes)?.sync_status;

        if (status === 'synced') {
            succeeded += 1;
        } else if (status === 'failed') {
            failed += 1;
        } else {
            return null;
        }
    }

    if (failed === 0) {
        return `${succeeded} erfolgreich`;
    }

    if (succeeded === 0) {
        return `${failed} fehlgeschlagen`;
    }

    return `${succeeded} erfolgreich, ${failed} fehlgeschlagen`;
}
