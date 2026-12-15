import { describe, expect, it } from 'vitest';
import {
    abandonedSentence,
    ABANDONMENT_FORM,
    abbreviateDigest,
    DANGER_ZONE,
    deletePackageDialog,
    dependenciesHeading,
    DIST_TABLE_LABEL,
    distKind,
    DOCKER_SNIPPET_LABEL,
    DOCKER_STAT_LABELS,
    dockerTabs,
    elsewhereNote,
    hasActiveFilters,
    INDEX_COLUMNS,
    indexEmptyMessage,
    keepsScrollAfterDelete,
    mirrorLine,
    PACKAGE_TABS_LABEL,
    packageCountLabel,
    packageTabs,
    pageRangeLabel,
    pageToRepair,
    readmeFallback,
    REGISTRY_TABLE_LABEL,
    replacementPlaceholder,
    SCAN_AWAITING,
    SCAN_COLUMN,
    SCAN_GAVE_UP,
    scanButtonLabel,
    SHARE_FORM,
    SHARED_SIZE,
    SOURCE_FORM,
    statFigures,
    syncedToast,
    syncFailedToast,
    TAG_COLUMNS,
    TAG_TABLE_LABEL,
    tokenLabel,
    tokenState,
    versionCountLabel,
    versionUsage,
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

describe('keepsScrollAfterDelete', () => {
    it('keeps the scroll when the index answers the index', () => {
        expect(keepsScrollAfterDelete('admin/packages/Index', 'admin/packages/Index')).toBe(true);
    });

    it('opens the index at the top after a delete from the package pages', () => {
        expect(keepsScrollAfterDelete('admin/packages/Show', 'admin/packages/Index')).toBe(false);
        expect(keepsScrollAfterDelete('admin/packages/DockerTags', 'admin/packages/Index')).toBe(false);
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

describe('packageTabs', () => {
    const MANAGING = { type: 'composer', canEditSource: true, canManage: true, versions: 14, dists: 0 };

    it("lists every tab in today's order for a managing viewer", () => {
        expect(packageTabs(MANAGING)).toEqual([
            { value: 'uebersicht', label: 'Übersicht' },
            { value: 'installation', label: 'Installation' },
            { value: 'registries', label: 'Registries' },
            { value: 'freigaben', label: 'Freigaben' },
            { value: 'quelle', label: 'Quelle' },
            { value: 'versionen', label: 'Versionen (14)' },
            { value: 'aktivitaet', label: 'Aktivität' },
            { value: 'verwaltung', label: 'Verwaltung' },
        ]);
    });

    it('gives a receiving viewer no Quelle, Aktivität or Verwaltung', () => {
        const values = packageTabs({ ...MANAGING, canEditSource: false, canManage: false }).map((tab) => tab.value);

        expect(values).toEqual(['uebersicht', 'installation', 'registries', 'freigaben', 'versionen']);
    });

    it('gives a Python package its distributions instead of versions', () => {
        const tabs = packageTabs({ ...MANAGING, type: 'python', versions: 0, dists: 3 });

        expect(tabs.map((tab) => tab.value)).toContain('distributionen');
        expect(tabs.map((tab) => tab.value)).not.toContain('versionen');
        expect(tabs.find((tab) => tab.value === 'distributionen')?.label).toBe('Distributionen (3)');
    });

    it('gives a publish package without a URL no Quelle', () => {
        // The page passes canEditSource = manage && (git || repository_url !== null).
        const values = packageTabs({ ...MANAGING, canEditSource: false }).map((tab) => tab.value);

        expect(values).not.toContain('quelle');
        expect(values).toContain('verwaltung');
    });
});

describe('statFigures', () => {
    it('shows withheld downloads and storage as a dash (V28)', () => {
        const figures = statFigures({ downloads: 0, storage_bytes: 0, versions: 14 }, true);

        expect(figures).toEqual({ downloads: '—', storage: '—', versions: '14' });
    });

    it('formats real figures in German and IEC units', () => {
        const figures = statFigures({ downloads: 12480, storage_bytes: 19293798, versions: 14 }, false);

        expect(figures).toEqual({ downloads: '12.480', storage: '18,4 MiB', versions: '14' });
    });

    it('keeps a real zero apart from a withheld figure', () => {
        expect(statFigures({ downloads: 0, storage_bytes: 0, versions: 0 }, false).downloads).toBe('0');
    });
});

describe('header sentences', () => {
    it('dates the abandoned banner as DD.MM.YYYY (V29)', () => {
        expect(abandonedSentence('2026-11-03')).toBe('Dieses Paket ist seit 03.11.2026 als verwaist markiert.');
    });

    it("counts the registries outside the viewer's reach in the right number", () => {
        expect(elsewhereNote(1)).toBe('Zusätzlich in 1 Registry außerhalb Ihres Bereichs.');
        expect(elsewhereNote(2)).toBe('Zusätzlich in 2 Registries außerhalb Ihres Bereichs.');
    });

    it('names the mirror source, or says it was deleted', () => {
        expect(mirrorLine('packagist.org', 'symfony/http-kernel')).toBe('Mirror-Quelle: packagist.org · Paket: symfony/http-kernel');
        expect(mirrorLine(null, 'symfony/http-kernel')).toBe('Mirror-Quelle: gelöscht — bitte neue Quelle zuweisen · Paket: symfony/http-kernel');
    });
});

describe('readmeFallback', () => {
    it('points at the Versionen tab for most types', () => {
        const parts = readmeFallback('composer');

        expect(`${parts.before}${parts.link}${parts.after}`).toBe(
            'Für dieses Paket liegt keine README vor. Installationsbefehle stehen im Tab „Installation“, weitere Details unter „Versionen“.',
        );
    });

    it('points a Python package at Distributionen', () => {
        expect(readmeFallback('python').after).toBe('“, weitere Details unter „Distributionen“.');
    });
});

describe('version tab words', () => {
    it('counts versions as today', () => {
        expect(versionCountLabel(14)).toBe('14 Versionen');
    });

    it("words a version's usage, or nothing when withheld", () => {
        expect(versionUsage(1234, 2048)).toBe('1.234 Downloads · 2,0 KiB');
        expect(versionUsage(null, null)).toBeNull();
    });

    it('heads the dependency columns with their counts', () => {
        expect(dependenciesHeading('runtime', 3)).toBe('Abhängigkeiten (3)');
        expect(dependenciesHeading('dev', 0)).toBe('Dev-Abhängigkeiten (0)');
    });

    it('names a dist by its kind', () => {
        expect(distKind('bdist_wheel')).toBe('wheel');
        expect(distKind('sdist')).toBe('sdist');
    });
});

describe('accessible names', () => {
    it('names the tab bar and the two tables', () => {
        expect(PACKAGE_TABS_LABEL).toBe('Bereiche dieses Pakets');
        expect(DIST_TABLE_LABEL).toBe('Distributionen');
        expect(REGISTRY_TABLE_LABEL).toBe('Registries');
    });
});

describe('Quelle tab words', () => {
    it("keeps today's sentences", () => {
        expect(SOURCE_FORM).toEqual({
            publishNote:
                'Dieses Paket wird nicht aus einem Repository gespiegelt — die Repository-URL dient nur als Referenz. Feld leeren und speichern, um sie zu entfernen.',
            url: 'Repository-URL',
            urlPlaceholder: 'https://git.example.com/vendor/paket.git',
            storedToken: 'Gespeicherter Token',
            saveAndSync: 'Speichern & neu synchronisieren',
            save: 'Speichern',
        });
    });

    it('says an empty token field keeps the stored one only when there is one', () => {
        expect(tokenLabel(true)).toBe('Token einfügen (leer = unverändert)');
        expect(tokenLabel(false)).toBe('Token einfügen');
    });

    it('says whether a token is stored, and that it is kept encrypted', () => {
        expect(tokenState(true)).toBe('Ein Token ist hinterlegt. Wird verschlüsselt gespeichert.');
        expect(tokenState(false)).toBe('Kein Token hinterlegt. Wird verschlüsselt gespeichert.');
    });
});

describe('Verwaltung tab words', () => {
    it('suggests a replacement in the shape of each package type', () => {
        expect(replacementPlaceholder('composer')).toBe('vendor/paket');
        expect(replacementPlaceholder('npm')).toBe('@scope/name');
        expect(replacementPlaceholder('python')).toBe('projektname');
        expect(replacementPlaceholder('docker')).toBe('registry.example.com/team/bild');
    });

    it("keeps today's abandonment and share sentences", () => {
        expect(ABANDONMENT_FORM).toEqual({
            toggle: 'Paket als verwaist markieren',
            replacement: 'Empfohlener Ersatz (optional)',
            reason: 'Begründung (optional)',
            reasonPlaceholder: 'Wird nicht mehr gepflegt, siehe …',
            save: 'Speichern',
        });
        expect(SHARE_FORM).toEqual({
            toggle: 'Für andere Organisationen freigeben',
            description:
                'Ein geteiltes Paket kann jeder Registry der Instanz zugeordnet werden, nicht nur denen der besitzenden Organisation. Nur für Pakete der Betreiber-Organisation möglich.',
            save: 'Speichern',
        });
    });

    it('words the danger zone as the mockup does (V32)', () => {
        expect(DANGER_ZONE).toEqual({
            title: 'Paket löschen',
            text: 'Entfernt alle Versionen und Dateien. Builds, die es beziehen, erhalten danach einen 404.',
            action: 'Paket löschen …',
        });
    });
});

describe('the Docker repository page', () => {
    it('names the tabs, with the tag count and "Aufbewahrung" (V29)', () => {
        expect(dockerTabs(12)[0].label).toBe('Tags (12)');
        expect(dockerTabs(0)).toEqual([
            { value: 'tags', label: 'Tags (0)' },
            { value: 'zugang', label: 'Zugang' },
            { value: 'registries', label: 'Registries' },
            { value: 'aufbewahrung', label: 'Aufbewahrung' },
            { value: 'aktivitaet', label: 'Aktivität' },
            { value: 'verwaltung', label: 'Verwaltung' },
        ]);
    });

    it('abbreviates a digest to its ends, and leaves a short or missing one alone', () => {
        expect(abbreviateDigest(`sha256:b434${'0'.repeat(56)}b291`)).toBe('sha256:b43400…b291');
        expect(abbreviateDigest('sha256:abc')).toBe('sha256:abc');
        expect(abbreviateDigest(null)).toBe('—');
        expect(abbreviateDigest('')).toBe('—');
    });

    it("keeps today's tag table words", () => {
        expect(DOCKER_STAT_LABELS).toEqual({ occupied: 'Belegt', shared: 'Davon geteilt', tags: 'Tags' });
        expect(TAG_COLUMNS).toEqual(['Tag', 'Digest', 'Plattform', 'Größe', 'Gepusht']);
        expect(SCAN_COLUMN).toBe('Schwachstellen');
        expect(TAG_TABLE_LABEL).toBe('Tags');
        expect(SHARED_SIZE).toBe('— geteilt');
        expect(DOCKER_SNIPPET_LABEL).toBe('Docker einrichten');
    });

    it('words the scan trigger and the wait for its answer (V33)', () => {
        expect(scanButtonLabel(false)).toBe('Jetzt prüfen');
        expect(scanButtonLabel(true)).toBe('Wird eingereiht …');
        expect(SCAN_AWAITING).toBe('Wird geprüft … Ergebnis erscheint automatisch.');
        expect(SCAN_GAVE_UP).toBe('Ergebnis erscheint nach dem Neuladen.');
    });
});
