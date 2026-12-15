/**
 * How a registry's package assignment is described: whether it is in force, until when, and
 * — the part that is not obvious — what an expiry actually does.
 *
 * Extracted from `Show.vue` for the reason `lib/activityGroups.ts` gives: there is no
 * component runner on this frontend, so logic left inside a `.vue` file is logic nothing
 * verifies. Here that matters more than usual, because the wording below is a factual claim
 * about the registry's behaviour and getting it wrong produces silent, unexplained customer
 * outages rather than a cosmetic defect.
 *
 * WHAT AN EXPIRY DOES, and why the copy insists on it. `group_package.available_until` was
 * only ever read before this dialog existed. Two rules, deliberately disagreeing, now meet
 * on it:
 *
 *  - Resolution stops at the date. `Group::assignedPackages()` filters the row out, so the
 *    registry serves the package no more — correct, the customer is no longer entitled to
 *    the artifacts.
 *  - The upstream fallthrough does NOT reopen. `packageExistsLocally()` and its npm/PyPI
 *    counterparts suppress the upstream when this registry's organization OWNS the name
 *    (clause 1, no assignment involved) or when the registry has EVER been assigned a shared
 *    package of that name — not whether it serves it today (clause 2, spec §4 as amended
 *    during execution).
 *
 * The result is a hard 404 for the customer's build, permanently. That is the point: if
 * expiry failed open, the trigger for a public package silently taking a private name's
 * place would be an operator's calendar date rather than any deliberate act.
 *
 * HOW IT ENDS depends on which clause holds, and the copy below turns on exactly that.
 * Under clause 2 detaching releases the name; under clause 1 it does not — the organization
 * holds the name for as long as ANY of its packages carries it, whether or not that package
 * is the row being described and whether or not it is assigned anywhere. The name comes free
 * only when no package of the organization carries it any more. Both notes render for every
 * row of the registry's package table, own packages included, so a single "remove the
 * assignment to release the name" would be a destructive instruction that does not work on
 * the majority of rows.
 *
 * So an operator setting a date has to be told it is not "afterwards it falls away", and an
 * operator looking at a lapsed row has to be told what their customer is seeing right now
 * and what actually ends it. All of those texts live here.
 */
import { formatDay } from '@/lib/dates';

// Moved to lib/dates.ts; re-exported so existing importers keep working.
export { formatDay };

/** One row of the registry's package table, as Admin\GroupController::show() sends it. */
export interface AssignedPackage {
    id: string;
    name: string;
    type: string;
    sync_status: 'pending' | 'syncing' | 'synced' | 'failed';
    shared: boolean;
    /** `YYYY-MM-DD`, or null for an open-ended assignment. */
    available_until: string | null;
    /**
     * Whether the registry actually serves this assignment right now.
     *
     * Decided by the server from `Group::assignedPackages()` — the single statement of the
     * expiry predicate that resolution itself uses — and deliberately NOT re-derived here
     * from `available_until`. A second statement of it in the browser could disagree with
     * the registry over a boundary case, and the whole reason this column is surfaced is
     * that the console used to disagree with the registry about exactly this.
     */
    in_force: boolean;
    /**
     * Whether this registry's organization holds a package under this row's `(type, name)`.
     *
     * An EXISTENCE question, not a property of this row: `packageExistsLocally()` clause 1
     * and `PypiController::pythonExistsLocally()` suppress the upstream when the organization
     * carries *a* package of that name, which need not be this one and need not be assigned
     * anywhere. The two readings diverge in a state this branch permits — an in-force own row
     * beside a lapsed shared row of one name — and it is the lapsed row that renders the
     * "abgelaufen" note.
     *
     * It decides one thing here, and it is the one thing an operator can act on wrongly:
     * whether DETACHING would release the name.
     *
     * `shared` cannot stand in for it either. A shared package assigned to a registry of the
     * operator organization is carried by that organization too, so both clauses hold and
     * detaching releases nothing.
     */
    owned_by_registry_org: boolean;
    /**
     * Whether the current operator may detach this assignment or change its availability.
     *
     * False only for a SHARED package whose owning organization this operator does not
     * administer: since spec §4 became enforced, deciding which customer receives a shared
     * package — and until when — belongs to the operator organization, not to the customer
     * receiving it. Both row actions are hidden in that case rather than shown and answered
     * with a 403.
     *
     * Decided by the server (`Admin\GroupController::assignedPackagePayload()`) from the same
     * question the guard asks, and deliberately NOT re-derived here from `shared`: `shared`
     * says the package may leave its organization, not who may move it.
     */
    manageable: boolean;
}

export type AvailabilityState = 'permanent' | 'limited' | 'lapsed';

export interface Availability {
    state: AvailabilityState;
    /** The day itself, `DD.MM.YYYY`, or null when the assignment is open-ended. */
    day: string | null;
}

/**
 * An assignment with no date is open-ended; one with a date is either still in force or has
 * lapsed, and only the server may say which.
 */
export function availabilityOf(assignment: Pick<AssignedPackage, 'available_until' | 'in_force'>): Availability {
    if (assignment.available_until === null) {
        return { state: 'permanent', day: null };
    }

    const day = formatDay(assignment.available_until);

    return { state: assignment.in_force ? 'limited' : 'lapsed', day };
}

/** The short form for the table cell. */
export function availabilityLabel(availability: Availability): string {
    switch (availability.state) {
        case 'permanent':
            return 'unbefristet';
        case 'limited':
            return `bis ${availability.day}`;
        case 'lapsed':
            return `abgelaufen am ${availability.day}`;
    }
}

/*
 * The German copy.
 *
 * Every text below splits at one question and only one: WOULD DETACHING RELEASE THE NAME?
 *
 * Where the registry's organization carries a package of that name, no. Clause 1 of
 * `packageExistsLocally()` — and of `PypiController::pythonExistsLocally()` — suppresses the
 * upstream on that existence alone, with no assignment involved, so the name stays held
 * whether or not this assignment exists and comes free only when no package of the
 * organization carries it any more. For a shared package carried elsewhere, yes: the
 * suppression rests entirely on the assignment (clause 2), so removing it is exactly the
 * operator's release path.
 *
 * The half that is the same in both cases — the registry stops serving, builds get a 404,
 * the request is not passed to the upstream — is stated once, here.
 *
 * `owned_by_registry_org`, not `shared`, decides it. A shared package assigned to a registry
 * of the operator organization is owned by that organization too, so both clauses hold and
 * detaching releases nothing. Telling that operator to detach would have them perform a
 * destructive act and still get the 404 — the very outage this copy exists to prevent,
 * caused by the copy.
 *
 * "Upstream" throughout, which is what this console calls the thing everywhere else — the
 * registry has an Upstreams tab of its own, and the URL there is configurable, so naming
 * Packagist as though it were the destination would be wrong as often as it was right. It
 * also matters that the suppression happens HERE and not at the upstream: the name is not
 * blocked at Packagist, the request simply never reaches it.
 */

/** True in both cases, and the part an operator most needs to stop being surprised by. */
const NOT_FORWARDED = 'Anfragen werden nicht an den Upstream weitergereicht, sondern enden mit 404';

/**
 * What the release sentence needs to know about the row it is describing.
 *
 * `typeLabel` is passed in rather than mapped here: the console names ecosystems from the
 * `PackageType` enum, through `useRegistryTypes().label()`, and a table in this file would be
 * a second statement of exactly the kind this module keeps getting corrected for.
 */
export interface NameHolding {
    /** The payload's `owned_by_registry_org` — see {@see AssignedPackage}. */
    ownedByRegistryOrg: boolean;
    /** The row's package type, as the payload sends it. */
    type: string;
    /** That type's label, e.g. `Composer`. */
    typeLabel: string;
}

/** How the name is released, in each of the two cases. Never both. */
const RELEASED_BY_DETACHING = 'Entfernen Sie die Zuweisung, um den Namen freizugeben.';

/**
 * Which ecosystem matches names PEP 503-normalised. Stated here because the sentence below
 * has to warn about it; the normalisation itself lives in `App\Services\Python\PythonName`
 * and is applied by `PypiController::pythonExistsLocally()`.
 */
const NORMALISED_NAME_TYPE = 'python';

/**
 * The type is named because the rule is per `(type, name)`: an npm package of this name does
 * not hold a Composer name, and an operator told only "ein Paket dieser Organisation" has no
 * way to find the row that is holding it.
 *
 * For Python the spelling is named too. That is the case this whole correction exists for —
 * an operator searching for `shared-lib` finds only `Shared_Lib`, and without this sentence
 * concludes the message is simply wrong.
 */
function heldByOrganization(holding: NameHolding): string {
    const matching =
        holding.type === NORMALISED_NAME_TYPE
            ? ' Groß-/Kleinschreibung sowie die Trennzeichen -, _ und . werden dabei nicht unterschieden: ' +
              'Shared_Lib und shared-lib sind derselbe Name.'
            : '';

    return (
        `Der Name ist durch ein ${holding.typeLabel}-Paket dieser Organisation belegt und bleibt es ` +
        `unabhängig von der Zuweisung; das Entfernen der Zuweisung gibt ihn nicht frei. Frei wird er ` +
        `erst, wenn kein ${holding.typeLabel}-Paket dieser Organisation diesen Namen mehr trägt.${matching}`
    );
}

function releaseSentence(holding: NameHolding): string {
    return holding.ownedByRegistryOrg ? heldByOrganization(holding) : RELEASED_BY_DETACHING;
}

/**
 * What this assignment means for the customer, in full — null where there is nothing
 * non-obvious to say.
 *
 * The lapsed text has to answer the question the operator is actually asking when they read
 * it ("why is the build failing when the package is right there in the list?"), so it names
 * the 404 and what actually ends it.
 */
export function availabilityNote(availability: Availability, holding: NameHolding): string | null {
    switch (availability.state) {
        case 'permanent':
            return null;
        case 'limited':
            return (
                `Diese Registry liefert das Paket bis einschließlich ${availability.day} aus. ` +
                `Danach nicht mehr — der Name bleibt aber weiterhin belegt: ${NOT_FORWARDED}. ` +
                releaseSentence(holding)
            );
        case 'lapsed':
            return (
                `Am ${availability.day} abgelaufen: Diese Registry liefert das Paket nicht mehr aus. ` +
                `Builds, die es anfordern, erhalten einen 404 — die Registry reicht den Namen weiterhin ` +
                `nicht an den Upstream weiter. Verlängern Sie die Zuweisung, um die Auslieferung ` +
                `wieder aufzunehmen. ` +
                releaseSentence(holding)
            );
    }
}

/**
 * The note under the date field, read before the operator commits to a date.
 *
 * Deliberately says what does NOT happen after the date as well as what does: "verfügbar
 * bis 31.12." reads as "afterwards it falls away", and that is the one reading this feature
 * does not implement.
 */
export function expiryConsequence(holding: NameHolding): string {
    return (
        `Nach diesem Tag liefert die Registry das Paket nicht mehr aus. Der Name bleibt dabei belegt: ` +
        `Anfragen werden nicht an den Upstream (z. B. Packagist) weitergereicht, sondern enden mit 404. ` +
        `Das ist Absicht: Es verhindert, dass ein fremdes Paket still an die Stelle des bisherigen tritt. ` +
        `${releaseSentence(holding)} Ohne Datum bleibt die Zuweisung unbefristet.`
    );
}

/**
 * Whether the day the operator has picked is already over, so saving ends delivery at once
 * rather than at some point in the future.
 *
 * Both arguments are `YYYY-MM-DD`, which sorts lexicographically, so this is a plain string
 * comparison. `today` comes from the SERVER (the page payload), never from the browser
 * clock: the application runs in UTC and a browser west of it spends several hours on the
 * previous day, which would have this answer disagree with what the stored value does.
 *
 * Strictly earlier, not earlier-or-equal: a date of today stores the END of today, so the
 * assignment stays in force for the rest of the day and nothing happens immediately.
 */
export function endsImmediately(day: string, today: string): boolean {
    return day !== '' && day < today;
}

/**
 * The warning for that case — shown while the operator is still choosing, because a date in
 * the past is the one entry whose effect is instantaneous and irreversible without a second
 * edit.
 *
 * This is where the past-date case is named. It is the only way to say "stop delivering now,
 * and keep the name blocked", and it says what makes that different from detaching, since
 * those are the two ways to stop delivering and only one of them keeps the name suppressed
 * — the distinction spec §4 rests on. Where detaching would not release the name either
 * (an own package), the contrast is stated the other way round rather than dropped: the
 * operator has to know that no assignment change frees the name.
 */
export function immediateWithdrawalNote(holding: NameHolding): string {
    return (
        `Dieses Datum liegt in der Vergangenheit: Die Registry stellt die Auslieferung sofort ein. Der Name ` +
        `bleibt weiterhin belegt und wird nicht an den Upstream weitergereicht — das ist der sichere Weg, ` +
        `die Auslieferung zu beenden. ${releaseSentence(holding)}`
    );
}

/*
 * The Pakete tab of the registry page (V41, V42): its template words, which refusal shows
 * where, and the question before a package leaves the registry.
 */

/** The words of the Pakete tab that are not one of the sentences above. */
export const PACKAGES_TAB_COPY = {
    assignHeading: 'Pakete zuweisen',
    assignLead: 'Vorhandenes Paket suchen oder direkt neu anlegen, dann dieser Registry hinzufügen.',
    columns: { name: 'Name', type: 'Typ', status: 'Status', availability: 'Verfügbarkeit' },
    empty: 'Noch keine Pakete in dieser Registry.',
    managedElsewhere: 'Von der Eigentümer-Organisation verwaltet',
    detachLabel: 'Paket aus Registry entfernen',
    untilLabel: 'Verfügbar bis',
    // The table's own word for an assignment without a date, so the switch and the chip agree.
    openEnd: availabilityLabel({ state: 'permanent', day: null }),
    save: 'Speichern',
    cancel: 'Abbrechen',
} as const;

/**
 * The picks without `id`. A quick-created package is attached by the create request itself, so it
 * must not stay behind as a pending pick.
 */
export function withoutPick<T extends { id: string }>(picks: T[], id: string): T[] {
    return picks.filter((p) => p.id !== id);
}

/** The assign button: plain while nothing is picked, then how many packages it adds. */
export function addPackagesLabel(count: number): string {
    return count > 0 ? `${count} Paket(e) hinzufügen` : 'Hinzufügen';
}

/** The name of a row's availability button, which names the package it edits. */
export function editAvailabilityLabel(name: string): string {
    return `Verfügbarkeit von ${name} bearbeiten`;
}

/**
 * Why an attach was refused, for the danger callout under the assign box.
 *
 * Two guards refuse an attach: the shared-assignment guard (a shadowed name, keyed
 * `package_ids`) and the licence check (keyed `version_min`). The first is the one an
 * operator can act on in the picker, so it is read first.
 */
export function attachErrorMessage(errors: Record<string, string>): string | null {
    return errors.package_ids ?? errors.version_min ?? null;
}

/**
 * The refusals of the availability editor, for the row that was submitted and no other.
 *
 * The error bag is page-wide, so without `submittedId` a refusal on one assignment would still
 * be showing in the editor of the next row the operator opens, against a package it says
 * nothing about.
 *
 * The collision guard keys its refusal `package_ids`, the key every writer of this pivot uses.
 * Its own text names the conflict and the remedy but not what was refused, which on the attach
 * path is obvious and here is not, so one sentence of context goes in front. The licence bound
 * (`version_min`) needs none: it names the licence itself.
 */
export function editorErrors(errors: Record<string, string>, submittedId: string | null, rowId: string): string[] {
    if (submittedId === null || submittedId !== rowId) {
        return [];
    }

    const messages: string[] = [];
    if (errors.available_until !== undefined) {
        messages.push(errors.available_until);
    }
    if (errors.package_ids !== undefined) {
        messages.push(`Die Verfügbarkeit der Zuweisung kann nicht geändert werden: ${errors.package_ids}`);
    }
    if (errors.version_min !== undefined) {
        messages.push(errors.version_min);
    }

    return messages;
}

/** Where only the assignment holds the name, removing it is what frees it. */
const FREED_BY_DETACHING = 'Erst danach ist der Name frei: Anfragen gehen dann wieder an den Upstream.';

/**
 * The question before a package leaves this registry (V42).
 *
 * The warning turns on the same question as every note above: would detaching release the
 * name? Where the registry's organization holds it, the answer is no, and the dialog says so
 * with the notes' own sentence rather than promising a free name.
 */
export function detachDialog(
    name: string,
    holding: NameHolding,
): { title: string; subject: string; description: string; warning: string; confirmLabel: string; cancelLabel: string } {
    return {
        title: 'Paket aus der Registry entfernen?',
        subject: name,
        description: 'Die Registry liefert das Paket danach nicht mehr aus. Das Paket selbst bleibt erhalten.',
        warning: holding.ownedByRegistryOrg ? heldByOrganization(holding) : FREED_BY_DETACHING,
        confirmLabel: 'Entfernen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails the removal. */
export const DETACH_FAILED = 'Das Paket konnte nicht aus der Registry entfernt werden.';

/**
 * Which row's availability editor is open after the table asks for a new set of open rows
 * (its caret, or Escape, which closes every row).
 *
 * A row is open in the table while its editor is open or while it has a note, and a note is
 * never hidden: it is the diagnosis of a failing build. So closing a row only closes its
 * editor, and opening a row opens the editor, where this operator may manage the row, and does
 * nothing otherwise. One editor at a time.
 */
export function editingAfterExpand(
    rows: readonly { id: string; manageable: boolean }[],
    wasOpen: readonly string[],
    nextOpen: readonly (string | number)[],
    editingId: string | null,
): string | null {
    const next = new Set(nextOpen.map(String));
    const was = new Set(wasOpen);
    let editing = editingId !== null && next.has(editingId) ? editingId : null;

    for (const row of rows) {
        if (!was.has(row.id) && next.has(row.id) && row.manageable) {
            editing = row.id;
        }
    }

    return editing;
}
