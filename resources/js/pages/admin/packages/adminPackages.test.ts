import { describe, expect, it } from 'vitest';
import {
    deletePackageDialog,
    hasActiveFilters,
    INDEX_COLUMNS,
    indexEmptyMessage,
    packageCountLabel,
    pageRangeLabel,
    pageToRepair,
    syncedToast,
    syncFailedToast,
} from './adminPackages';

const NO_FILTERS = { q: '', type: '', status: '', group: '' };

describe('INDEX_COLUMNS', () => {
    it('names the columns in order, with Registries instead of Gruppen (V23)', () => {
        expect(INDEX_COLUMNS.map((column) => column.label)).toEqual(['Name', 'Typ', 'Status', 'Registries', 'Zuletzt synchronisiert', 'Aktionen']);
    });

    it('keeps the keys the server sorts by', () => {
        // The keys are PackageController::SORTABLE's; a renamed key would sort nothing.
        expect(INDEX_COLUMNS.map((column) => column.key)).toEqual(['name', 'type', 'sync_status', 'groups_count', 'synced_at', 'actions']);
    });

    it('makes only the actions column unsortable', () => {
        expect(INDEX_COLUMNS.filter((column) => column.sortable === false).map((column) => column.key)).toEqual(['actions']);
    });
});

describe('hasActiveFilters', () => {
    it('is false with nothing set', () => {
        expect(hasActiveFilters(NO_FILTERS)).toBe(false);
    });

    it.each(['q', 'type', 'status', 'group'] as const)('is true with only %s set (V23: not only the search)', (key) => {
        expect(hasActiveFilters({ ...NO_FILTERS, [key]: 'x' })).toBe(true);
    });
});

describe('indexEmptyMessage', () => {
    it('says the filters found nothing and how to get out', () => {
        expect(indexEmptyMessage(true)).toEqual({
            title: 'Keine Treffer für diese Filter.',
            hint: 'Passen Sie die Suche an oder setzen Sie die Filter zurück.',
        });
    });

    it('says there are no packages yet without a hint', () => {
        expect(indexEmptyMessage(false)).toEqual({ title: 'Noch keine Pakete angelegt.', hint: null });
    });
});

describe('packageCountLabel', () => {
    it('says 0 Pakete for an empty result', () => {
        expect(packageCountLabel({ from: null, to: null, total: 0, last_page: 1 })).toBe('0 Pakete');
    });

    it('uses the singular for one package', () => {
        expect(packageCountLabel({ from: 1, to: 1, total: 1, last_page: 1 })).toBe('1 Paket');
    });

    it('counts a single page plainly', () => {
        expect(packageCountLabel({ from: 1, to: 12, total: 12, last_page: 1 })).toBe('12 Pakete');
    });

    it('names the range across pages', () => {
        expect(packageCountLabel({ from: 26, to: 50, total: 87, last_page: 4 })).toBe('26–50 von 87 Paketen');
    });

    it('falls back to the total on a page past the last one', () => {
        // The paginator sends from/to null for a page with no rows; the page is repaired next.
        expect(packageCountLabel({ from: null, to: null, total: 75, last_page: 3 })).toBe('75 Pakete');
    });
});

describe('pageRangeLabel', () => {
    it('words the pager range', () => {
        expect(pageRangeLabel(26, 50, 87)).toBe('Zeige 26–50 von 87');
    });
});

describe('pageToRepair', () => {
    it('moves an emptied page past the end to the last page', () => {
        expect(pageToRepair(4, 3, 0)).toBe(3);
    });

    it('leaves a page inside the range alone', () => {
        expect(pageToRepair(2, 3, 0)).toBeNull();
    });

    it('leaves a page with rows alone', () => {
        expect(pageToRepair(4, 3, 5)).toBeNull();
    });

    it('leaves an empty list alone', () => {
        // last_page is 1 for an empty paginator, so this case cannot loop; 0 is guarded anyway.
        expect(pageToRepair(1, 1, 0)).toBeNull();
        expect(pageToRepair(2, 0, 0)).toBeNull();
    });

    it('repairs to page 1 when only one page is left', () => {
        expect(pageToRepair(2, 1, 0)).toBe(1);
    });
});

describe('deletePackageDialog', () => {
    it('names the package and what goes with it', () => {
        expect(deletePackageDialog('acme/billing-bridge')).toEqual({
            title: 'Paket wirklich löschen?',
            subject: 'acme/billing-bridge',
            description:
                'Alle Versionen und Dateien dieses Pakets werden entfernt. Builds, die es aus einer Registry beziehen, erhalten danach einen 404.',
            warning: 'Das lässt sich nicht rückgängig machen.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('sync toasts', () => {
    it('words a finished sync', () => {
        expect(syncedToast('acme/kernmodul')).toBe('acme/kernmodul synchronisiert');
    });

    it('words a failed sync', () => {
        expect(syncFailedToast('acme/billing-bridge')).toBe('acme/billing-bridge: Sync fehlgeschlagen');
    });
});
