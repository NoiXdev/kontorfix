/**
 * The package page's "Freigaben" tab — the operator-facing view over one package's
 * cross-registry assignments (who has it, until when, under which version bounds).
 *
 * Extracted from `Freigaben.vue` for the reason `../../groups/packageAssignment.ts` gives:
 * there is no component runner on this frontend, so logic left inside a `.vue` file is
 * logic nothing verifies. The bounds preview below is exactly that kind of logic — it
 * tells an operator, before they save, whether the window they just built admits any
 * version at all, and getting that silently wrong ships a licence nobody can use.
 */

import { formatDay } from '@/lib/dates';

/** One row of the "Freigaben" tab, as `Admin\PackageController::show()` sends it. */
export interface AssignmentRow {
    organization_id: string;
    organization_name: string;
    group_id: string;
    group_name: string;
    /** Inclusive lower bound, or null for "no lower bound" — as CONFIGURED on this row. */
    version_min: string | null;
    /** Exclusive upper bound, or null for "no upper bound" — as CONFIGURED on this row. */
    version_max: string | null;
    /**
     * What this row actually SERVES once its organization's licence (if any) is applied —
     * computed server-side by `Admin\PackageController::assignmentPayload()` via
     * `VersionEntitlement::applyLicence()`, the exact rule the registry serve path itself
     * uses. Never re-derived here: an earlier version of this tab restated the ordering
     * rule client-side (a string-splitting comparator) and it disagreed with the server's
     * type-aware semver/PEP 440 comparison on its first real case. `null` together with
     * `emptied_by_licence: true` means the licence leaves nothing for this row to serve;
     * otherwise these are the pair to render as the primary value.
     */
    effective_version_min: string | null;
    effective_version_max: string | null;
    /**
     * True when a live licence narrows the row's configured window WITHOUT emptying it.
     * `false` in the emptied case too (see `emptied_by_licence`) — `PackageController.php`'s
     * `assignmentPayload()` sets it from `$effective !== null && (...)`, which is
     * unconditionally `false` once `$effective` is `null`. The two flags are mutually
     * exclusive, not "emptied implies narrowed": render `emptied_by_licence`'s destructive
     * message on its own, and `narrowed_by_licence`'s "konfiguriert: …" line only when the
     * row survives but differs from what is configured.
     */
    narrowed_by_licence: boolean;
    /** True when the organization's licence reduces this row to nothing — expired, or non-overlapping. */
    emptied_by_licence: boolean;
    /** `YYYY-MM-DD`, or null for an open-ended assignment. */
    available_until: string | null;
    available_until_iso: string | null;
    /** Decided by the server (`Group::assignedPackages()`'s predicate) — never re-derived here. */
    in_force: boolean;
    /**
     * Whether THIS row is editable by the current viewer — narrower than the tab's own
     * `can_manage_assignments` master switch (a PACKAGE-level answer). AssignmentWriter's
     * write()/assign()/revoke() each ask `assertAdministersGroupInScope()` per row, which
     * reads the caller's ACTIVE console scope, not the full administered set
     * `can_manage_assignments` is built from — a caller who administers a shared
     * package's owner across every organization they hold any role in can still have the
     * console scoped down to one customer, and the writer refuses every row outside it.
     * The edit/remove actions are gated on this, not on `can_manage_assignments` alone, so
     * the UI can never offer an action the writer goes on to refuse.
     */
    can_edit: boolean;
}

/** One registry the "Registry freigeben" picker may offer. */
export interface AssignableGroup {
    id: string;
    name: string;
    organization_name: string;
}

/**
 * One organization's org-wide licence for this package, as `PackageController::show()`
 * sends it — the "Organisationen" block above the registry list. The effective window each
 * registry row below it serves through this licence is computed server-side and arrives
 * directly on `AssignmentRow` (`effective_version_min`/`effective_version_max`/
 * `narrowed_by_licence`/`emptied_by_licence`), not derived from this array.
 */
export interface OrganizationLicenceRow {
    organization_id: string;
    organization_name: string;
    version_min: string | null;
    version_max: string | null;
    available_until: string | null;
    expired: boolean;
}

/** One organization the "Organisation freigeben" picker may offer. */
export interface LicensableOrganization {
    id: string;
    name: string;
}

// `formatDay` moved to `lib/dates.ts`; re-exported so this module's callers and tests stay.
export { formatDay };

/** The "verfügbar bis" cell: a formatted day, or "unbegrenzt" for an open-ended assignment. */
export function availableUntilLabel(availableUntil: string | null): string {
    return availableUntil === null ? 'unbegrenzt' : `bis ${formatDay(availableUntil)}`;
}

/**
 * The aktiv/abgelaufen badge. Reads the server's own `in_force` flag rather than comparing
 * `available_until` against "now" here — the same reasoning `../../groups/packageAssignment`
 * gives for the registry-side table: a second statement of the expiry predicate in the
 * browser could disagree with the registry at the boundary, and disagreeing about exactly
 * this is the defect that column exists to prevent.
 */
export function statusLabel(inForce: boolean): 'aktiv' | 'abgelaufen' {
    return inForce ? 'aktiv' : 'abgelaufen';
}

/**
 * The confirmation text for detaching an assignment (the trash icon) — spec §4 (amended):
 * unlike letting an assignment lapse, detaching is the act that stops suppressing the
 * upstream fallthrough for this customer, handing the package name back to the public
 * index for their builds. A single unconfirmed click used to do that silently; this names
 * the consequence so the operator sees it before it happens, the same pattern the token
 * revoke confirmations elsewhere in the console follow.
 */
export function revokeAssignmentConfirmation(groupName: string): string {
    return `Freigabe für „${groupName}" wirklich entfernen?\n\n` + ASSIGNMENT_REMOVAL_CONSEQUENCE;
}

/** What detaching an assignment does, which a lapse does not: the confirmation's second paragraph. */
export const ASSIGNMENT_REMOVAL_CONSEQUENCE =
    'Anders als ein Ablaufdatum beendet das Entfernen die Sperrung dieses Paketnamens ' +
    'für diese Registry sofort: der Name wird wieder an den öffentlichen Index ' +
    'freigegeben, und künftige Installationen dieser Registry können ihn von dort ' +
    'beziehen.';

/** What removing an org-wide licence does, which letting it expire does not. */
export const LICENCE_REMOVAL_CONSEQUENCE =
    'Anders als ein Ablaufdatum entfernt dies nur die organisationsweite Obergrenze: bestehende ' +
    'Registry-Freigaben dieser Organisation bleiben unverändert bestehen.';

/** The contents of a brix `ConfirmDialog`: the question, what it is about, and what follows. */
export interface RemovalDialog {
    title: string;
    subject: string;
    description: string;
}

/** The danger dialog in front of the trash icon of a registry row (V30). */
export function revokeAssignmentDialog(groupName: string): RemovalDialog {
    return { title: 'Freigabe wirklich entfernen?', subject: groupName, description: ASSIGNMENT_REMOVAL_CONSEQUENCE };
}

/** The danger dialog in front of the trash icon of a licence row (V30). */
export function revokeLicenceDialog(organizationName: string): RemovalDialog {
    return { title: 'Lizenz wirklich entfernen?', subject: organizationName, description: LICENCE_REMOVAL_CONSEQUENCE };
}

/** The two answers of both removal dialogs. */
export const REMOVAL_DIALOG_LABELS = { confirm: 'Entfernen', cancel: 'Abbrechen' } as const;

/** The accessible names of a licence row's two icon buttons. */
export function licenceActionLabels(organizationName: string): { edit: string; remove: string } {
    return {
        edit: `Lizenz für „${organizationName}“ bearbeiten`,
        remove: `Lizenz für „${organizationName}“ entfernen`,
    };
}

/**
 * The validation messages no field of a dialog shows, in the order they arrived. The assignment
 * writer refuses a same-name shadowing under `package_ids`, a key the dialog has no field for:
 * before V30 the dialog just stayed open and said nothing.
 */
export function unplacedErrors(errors: Record<string, string>, placed: readonly string[]): string[] {
    return Object.entries(errors)
        .filter(([key]) => !placed.includes(key))
        .map(([, message]) => message);
}

/** The bounds cell: "ab 2.0 < 3.0", "ab 2.0", "< 3.0", or "alle" for no bounds at all. */
export function boundsLabel(min: string | null, max: string | null): string {
    if (min === null && max === null) {
        return 'alle';
    }
    if (min !== null && max !== null) {
        return `ab ${min} < ${max}`;
    }

    return min !== null ? `ab ${min}` : `< ${max}`;
}

/** One row grouped by customer organization, for the "grouped by customer" layout. */
export interface OrganizationGroup {
    organization_id: string;
    organization_name: string;
    rows: AssignmentRow[];
}

/**
 * Groups the flat, already-sorted `assignments` payload by customer organization,
 * preserving the server's own order (organization name, then registry name) rather than
 * re-sorting — a second sort here could disagree with the server's over collation, and
 * the whole point of grouping is to render the rows in the order they arrived.
 */
export function groupByOrganization(assignments: AssignmentRow[]): OrganizationGroup[] {
    const groups: OrganizationGroup[] = [];
    const index = new Map<string, OrganizationGroup>();

    for (const row of assignments) {
        let group = index.get(row.organization_id);
        if (!group) {
            group = { organization_id: row.organization_id, organization_name: row.organization_name, rows: [] };
            index.set(row.organization_id, group);
            groups.push(group);
        }
        group.rows.push(row);
    }

    return groups;
}

/** The three ways the editor dialog lets an operator state a package's version bounds. */
export type BoundsMode = 'all' | 'major' | 'custom';

/** `'2'` → `{ min: '2.0', max: '3.0' }` — what the "Nur eine Hauptversion" dropdown writes. */
export function majorLineBounds(major: string): { min: string; max: string } {
    const n = Number(major);

    return { min: `${n}.0`, max: `${n + 1}.0` };
}

/**
 * The inverse of {@see majorLineBounds}: whether a STORED bounds pair is exactly what
 * picking one major line would have written, so the editor can re-open on the matching
 * radio option instead of always defaulting to "Eigener Bereich" for a row it did not
 * create in this session. Anything that is not exactly `X.0`/`(X+1).0` — including a
 * hand-typed `2.0.0`/`3.0.0`, which admits the same versions but is not the SAME string
 * pair a fresh pick of major line "2" would write — returns null rather than guessing.
 */
export function detectMajorLine(min: string | null, max: string | null): string | null {
    if (min === null || max === null) {
        return null;
    }

    const match = /^(\d+)\.0$/.exec(min);
    if (!match) {
        return null;
    }

    const major = Number(match[1]);

    return max === `${major + 1}.0` ? String(major) : null;
}

/**
 * The effective bounds the dialog is about to submit, for whichever of the three modes is
 * selected. An unselected major line (the dropdown's placeholder) falls back to unlimited
 * rather than submitting a nonsensical `NaN.0` pair.
 */
export function effectiveBounds(mode: BoundsMode, major: string, customMin: string, customMax: string): { min: string | null; max: string | null } {
    if (mode === 'major') {
        return major === '' ? { min: null, max: null } : majorLineBounds(major);
    }
    if (mode === 'custom') {
        return {
            min: customMin.trim() === '' ? null : customMin.trim(),
            max: customMax.trim() === '' ? null : customMax.trim(),
        };
    }

    return { min: null, max: null };
}

/**
 * A version comparator good enough for the editor's PREVIEW line only — never for anything
 * the server would need to agree with. It splits each version on runs of digits and compares
 * those numeric runs left to right, which reads plain semver and PEP 440 release segments
 * correctly but is not a real parser for either (pre/post/dev segments, epochs, and any
 * non-numeric run are simply ignored). That is an intentional, documented limitation: the
 * bounds actually being saved are validated by `AssignmentWriter` at save time and enforced
 * by `VersionEntitlement` at serve time, both of which use the real per-ecosystem
 * comparators — this only has to warn an operator often enough to be worth having, not be
 * the authority on what the registry will do.
 */
function versionRunNumbers(version: string): number[] {
    return (version.match(/\d+/g) ?? []).map(Number);
}

function compareVersionsForPreview(a: string, b: string): number {
    const left = versionRunNumbers(a);
    const right = versionRunNumbers(b);
    const length = Math.max(left.length, right.length);

    for (let i = 0; i < length; i++) {
        const diff = (left[i] ?? 0) - (right[i] ?? 0);
        if (diff !== 0) {
            return diff;
        }
    }

    return 0;
}

/** Whether `version` falls within `[min, max)` under the preview comparator above. */
export function admitsForPreview(version: string, min: string | null, max: string | null): boolean {
    if (min !== null && compareVersionsForPreview(version, min) < 0) {
        return false;
    }

    return !(max !== null && compareVersionsForPreview(version, max) >= 0);
}

/**
 * The highest version these bounds admit, out of `versions` in ANY order — or null if the
 * bounds admit none of them.
 *
 * Deliberately does not trust the caller to hand this pre-sorted newest-first, even though
 * the Composer/npm `versions` prop already is (`VersionOrder::sort()` on the server, the
 * same order `versions[0]` relies on elsewhere on this page): Python's dist list is ordered
 * by UPLOAD time, not by version, since a re-upload of an older release is a real event on
 * that tab. Reducing over every admitted version rather than taking the first one keeps
 * this correct for both without asking the caller to know which is which.
 */
export function highestAdmittedForPreview(versions: string[], min: string | null, max: string | null): string | null {
    const admitted = versions.filter((v) => admitsForPreview(v, min, max));

    return admitted.length === 0 ? null : admitted.reduce((best, v) => (compareVersionsForPreview(v, best) > 0 ? v : best));
}

/**
 * Whether SAVED bounds admit none of the package's versions — the row badge's condition.
 *
 * The editor's own live preview (`boundsPreview()` below) already warns about this while
 * the dialog is open, but the spec's error table promises the warning stays visible
 * afterwards too: a typo saved once (e.g. `min` and `max` transposed) must not go quiet
 * the moment the dialog closes, or an operator has no way to notice a licence nobody can
 * actually use. `versions.length === 0` reads as false, the same "nothing to judge against"
 * case `boundsPreview()` handles separately — a package with no releases yet is not itself
 * a misconfigured row.
 */
export function excludesAllVersions(versions: string[], min: string | null, max: string | null): boolean {
    return versions.length > 0 && highestAdmittedForPreview(versions, min, max) === null;
}

/**
 * The editor's preview line: names the highest admitted version, or — the one thing this
 * feature must never let an operator save without seeing — warns that the bounds as
 * entered exclude every version of the package.
 */
export function boundsPreview(versions: string[], min: string | null, max: string | null): string {
    if (versions.length === 0) {
        return 'Für dieses Paket liegen keine Versionen vor.';
    }

    const highest = highestAdmittedForPreview(versions, min, max);

    return highest === null ? 'Diese Eingrenzung schließt alle Versionen aus.' : `Höchste zulässige Version: ${highest}`;
}

/**
 * The tab's own words, moved out of `Freigaben.vue` unchanged, except „Registries“, the heading
 * V30 gives the list „Registry freigeben“ now stands above.
 */
export const FREIGABEN_COPY = {
    notManaging:
        'Dieses Paket wird geteilt und Ihnen zur Verfügung gestellt. Wer es sonst noch erhält und mit welcher ' +
        'Versionsgrenze, entscheidet die Organisation, die es bereitstellt.',
    registriesHeading: 'Registries',
    assign: 'Registry freigeben',
    noAssignableGroups: 'Keine weiteren Registries verfügbar — dieses Paket ist bereits überall zugewiesen, wo Sie es zuweisen dürfen.',
    noAssignments: 'Noch keiner Registry freigegeben.',
    emptiedByLicence: 'Durch die Lizenz dieser Organisation liefert diese Registry aktuell nichts.',
    excludesAll: 'schließt alle Versionen aus',
    otherScope: 'In anderem Bereich verwaltbar',
    organizationsHeading: 'Organisationen',
    license: 'Organisation freigeben',
    notShared: 'Dieses Paket ist nicht freigegeben. Aktivieren Sie zuerst „Für andere Organisationen freigeben".',
    nothingLicensable:
        'Keine Organisation zum Lizenzieren verfügbar — entweder halten alle bereits eine Lizenz, oder keine liegt in Ihrem ' + 'aktuellen Bereich.',
    expired: 'abgelaufen',
    licencePicker: 'Organisation',
} as const;

/** The „konfiguriert: …“ line under a row whose licence narrows what it serves. */
export function configuredLabel(min: string | null, max: string | null): string {
    return `konfiguriert: ${boundsLabel(min, max)}`;
}

/** The accessible names of a registry row's two icon buttons. */
export function assignmentActionLabels(groupName: string): { edit: string; remove: string } {
    return { edit: `Freigabe für ${groupName} bearbeiten`, remove: `Freigabe für ${groupName} entfernen` };
}

/** The licence editor's title on this tab. */
export function licenceEditorTitle(mode: 'create' | 'edit', organizationName: string): string {
    return mode === 'create' ? 'Organisation freigeben' : `Lizenz bearbeiten: ${organizationName}`;
}

/** The words of the assignment dialog, moved out of `Freigaben.vue` unchanged. */
export const ASSIGNMENT_DIALOG = {
    group: 'Registry',
    groupPlaceholder: 'Registry wählen…',
    availableUntil: 'Verfügbar bis (leer = unbegrenzt)',
    versions: 'Versionen',
    majorPlaceholder: 'Wählen…',
    customMin: 'ab (inkl.)',
    customBetween: 'bis, ausschließlich',
    customMax: 'bis (exkl.)',
    cancel: 'Abbrechen',
    save: 'Speichern',
    saving: 'Speichert …',
} as const;

/** The dialog's title: a new assignment, or the registry being edited. */
export function assignmentDialogTitle(mode: 'create' | 'edit', groupLabel: string): string {
    return mode === 'create' ? 'Registry freigeben' : `Freigabe bearbeiten: ${groupLabel}`;
}

/** The three bounds modes as radio options; „Nur eine Hauptversion“ needs a major line to pick. */
export function boundsModeOptions(hasMajorLines: boolean): Array<{ value: BoundsMode; label: string; disabled?: boolean }> {
    return [
        { value: 'all', label: 'Alle Versionen' },
        { value: 'major', label: 'Nur eine Hauptversion', disabled: !hasMajorLines },
        { value: 'custom', label: 'Eigener Bereich' },
    ];
}

/** `'2'` → `2.x`, the major-line select's option. */
export function majorLineLabel(major: string): string {
    return `${major}.x`;
}
