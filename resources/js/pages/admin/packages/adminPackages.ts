/**
 * The words and the small decisions of the admin package pages. No brix import here: the page
 * hands these to brix components, and the sentences stay testable on their own.
 */

export interface IndexColumn {
    key: string;
    label: string;
    sortable?: boolean;
}

// The keys are PackageController::SORTABLE's, so a press on a head sorts on the server.
// "Registries", not "Gruppen" (V23): the rest of the console calls them registries.
export const INDEX_COLUMNS: readonly IndexColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'type', label: 'Typ' },
    { key: 'sync_status', label: 'Status' },
    { key: 'groups_count', label: 'Registries' },
    { key: 'synced_at', label: 'Zuletzt synchronisiert' },
    { key: 'actions', label: 'Aktionen', sortable: false },
];

export interface IndexFilters {
    q: string;
    type: string;
    status: string;
    group: string;
}

/** Any of the four filters, not only the search (V23). */
export function hasActiveFilters(f: IndexFilters): boolean {
    return f.q !== '' || f.type !== '' || f.status !== '' || f.group !== '';
}

export function indexEmptyMessage(filtered: boolean): { title: string; hint: string | null } {
    return filtered
        ? { title: 'Keine Treffer für diese Filter.', hint: 'Passen Sie die Suche an oder setzen Sie die Filter zurück.' }
        : { title: 'Noch keine Pakete angelegt.', hint: null };
}

function packagesWord(n: number): string {
    return n === 1 ? '1 Paket' : `${n} Pakete`;
}

/**
 * The filter bar's count, from the paginator. The mockup's "0 von 87" would need the unfiltered
 * total, which the page is not sent, so an empty result reads "0 Pakete".
 */
export function packageCountLabel(p: { from: number | null; to: number | null; total: number; last_page: number }): string {
    if (p.total === 0) {
        return '0 Pakete';
    }
    // A page past the last one has no range (from/to null); it is repaired right after.
    if (p.last_page <= 1 || p.from === null || p.to === null) {
        return packagesWord(p.total);
    }
    return `${p.from}–${p.to} von ${p.total} Paketen`;
}

/** brix Pagination's `rangeLabel`. */
export function pageRangeLabel(from: number, to: number, total: number): string {
    return `Zeige ${from}–${to} von ${total}`;
}

/**
 * The page to move to when the one shown is empty because it lies past the end: deleting the
 * last row of the last page, or a URL with a page that no longer exists. `null` when nothing is
 * to repair.
 */
export function pageToRepair(current: number, last: number, rows: number): number | null {
    return rows === 0 && current > last && last >= 1 ? last : null;
}

export function deletePackageDialog(name: string): {
    title: string;
    subject: string;
    description: string;
    warning: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    return {
        title: 'Paket wirklich löschen?',
        subject: name,
        description:
            'Alle Versionen und Dateien dieses Pakets werden entfernt. Builds, die es aus einer Registry beziehen, erhalten danach einen 404.',
        warning: 'Das lässt sich nicht rückgängig machen.',
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

export function syncedToast(name: string): string {
    return `${name} synchronisiert`;
}

export function syncFailedToast(name: string): string {
    return `${name}: Sync fehlgeschlagen`;
}
