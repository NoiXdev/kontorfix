/**
 * The words and the small decisions of the admin package pages. No brix import here: the page
 * hands these to brix components, and the sentences stay testable on their own.
 */

import { formatBytes } from '@/lib/bytes';
import { formatDay } from '@/lib/dates';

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

/** A delete keeps the scroll only when the answer is the same page (the index), not a new one. */
export function keepsScrollAfterDelete(fromComponent: string, toComponent: string): boolean {
    return fromComponent === toComponent;
}

export function syncedToast(name: string): string {
    return `${name} synchronisiert`;
}

export function syncFailedToast(name: string): string {
    return `${name}: Sync fehlgeschlagen`;
}

// ---------------------------------------------------------------------------------------------
// The package page (Show)
// ---------------------------------------------------------------------------------------------

export type PackageTab =
    'uebersicht' | 'installation' | 'registries' | 'freigaben' | 'quelle' | 'distributionen' | 'versionen' | 'aktivitaet' | 'verwaltung';

/** The tab bar's accessible name. */
export const PACKAGE_TABS_LABEL = 'Bereiche dieses Pakets';

/**
 * The tabs this viewer gets, in today's order. Quelle needs `canEditSource` (the page decides it:
 * a managing viewer, and a git package or one that still carries a URL); Aktivität and Verwaltung
 * need a managing viewer. Python lists its distributions where the others list versions.
 */
export function packageTabs(o: {
    type: string;
    canEditSource: boolean;
    canManage: boolean;
    versions: number;
    dists: number;
}): { value: PackageTab; label: string }[] {
    const tabs: { value: PackageTab; label: string }[] = [
        { value: 'uebersicht', label: 'Übersicht' },
        { value: 'installation', label: 'Installation' },
        { value: 'registries', label: 'Registries' },
        { value: 'freigaben', label: 'Freigaben' },
    ];
    if (o.canEditSource) {
        tabs.push({ value: 'quelle', label: 'Quelle' });
    }
    tabs.push(
        o.type === 'python'
            ? { value: 'distributionen', label: `Distributionen (${o.dists})` }
            : { value: 'versionen', label: `Versionen (${o.versions})` },
    );
    if (o.canManage) {
        tabs.push({ value: 'aktivitaet', label: 'Aktivität' }, { value: 'verwaltung', label: 'Verwaltung' });
    }

    return tabs;
}

/** A withheld figure (V28): the server holds it back from a viewer who may not manage the package. */
export const WITHHELD = '—';

/** A download count in German digits, or the withheld dash. A genuine zero stays "0". */
export function downloadCount(count: number | null): string {
    return count === null ? WITHHELD : count.toLocaleString('de-DE');
}

export const STAT_LABELS = { downloads: 'Downloads', storage: 'Speicher', versions: 'Versionen' } as const;

/**
 * The header's three figures. The server sends 0 for the two it withholds from a receiving
 * viewer, so `withheld` (the page's `!can_manage_assignments`) decides, not the value.
 */
export function statFigures(
    stats: { downloads: number; storage_bytes: number; versions: number },
    withheld: boolean,
): { downloads: string; storage: string; versions: string } {
    return {
        downloads: withheld ? WITHHELD : downloadCount(stats.downloads),
        storage: withheld ? WITHHELD : formatBytes(stats.storage_bytes),
        versions: String(stats.versions),
    };
}

export function syncedAtLine(when: string): string {
    return `Zuletzt synchronisiert: ${when}`;
}

export const SYNC_FAILED_TITLE = 'Sync fehlgeschlagen';

/** The page stopped polling before the sync reached an answer. */
export const SYNC_STALE_NOTE = 'Status konnte nicht aktualisiert werden — Seite neu laden.';

/** The mirror line; `source` is null once the assigned mirror source was deleted. */
export function mirrorLine(source: string | null, mirrorName: string): string {
    return source === null
        ? `Mirror-Quelle: gelöscht — bitte neue Quelle zuweisen · Paket: ${mirrorName}`
        : `Mirror-Quelle: ${source} · Paket: ${mirrorName}`;
}

export const MIRROR_FORM = {
    edit: 'Ändern',
    source: 'Mirror-Quelle',
    name: 'Name bei der Quelle',
    save: 'Speichern',
    cancel: 'Abbrechen',
} as const;

/** The resync button, in the header's mirror line (V33) and on the Quelle tab for git. */
export const RESYNC_LABEL = 'Jetzt synchronisieren';

export function abandonedSentence(day: string): string {
    return `Dieses Paket ist seit ${formatDay(day)} als verwaist markiert.`;
}

/** Followed by the replacement's name in bold, then a full stop. */
export const REPLACEMENT_LEAD = 'Empfohlener Ersatz:';

export const README_IMAGES_NOTE = 'Bilder aus fremden READMEs werden nicht geladen.';

/**
 * The README fallback in three parts, so the page can make „Installation“ a link to that tab.
 * It names the tab that stands where Versionen does: Python shows Distributionen there.
 */
export function readmeFallback(type: string): { before: string; link: string; after: string } {
    const secondary = type === 'python' ? 'Distributionen' : 'Versionen';

    return {
        before: 'Für dieses Paket liegt keine README vor. Installationsbefehle stehen im Tab „',
        link: 'Installation',
        after: `“, weitere Details unter „${secondary}“.`,
    };
}

export const INSTALL_SNIPPET_LABEL = 'Paket installieren';

/** No registry this viewer can see means no address, so no command. */
export const NO_INSTALL_COMMAND = 'Dieses Paket ist keiner Registry zugeordnet, daher gibt es keinen Installationsbefehl.';

/** The registries table's accessible name. */
export const REGISTRY_TABLE_LABEL = 'Registries';

export const REGISTRY_COLUMNS = ['Name', 'Pfad'] as const;

export const NO_REGISTRY = 'Keiner Registry zugeordnet.';

export function elsewhereNote(n: number): string {
    return `Zusätzlich in ${n} ${n === 1 ? 'Registry' : 'Registries'} außerhalb Ihres Bereichs.`;
}

export const VERSIONS_EMPTY = 'Noch keine Versionen synchronisiert.';

export const VERSION_LABEL = 'Version';

export function versionCountLabel(n: number): string {
    return `${n} Versionen`;
}

/** "{n} Downloads · {size}", or null when the server withheld both (a receiving viewer). */
export function versionUsage(count: number | null, size: number | null): string | null {
    return count === null ? null : `${downloadCount(count)} Downloads · ${formatBytes(size)}`;
}

export function dependenciesHeading(kind: 'runtime' | 'dev', n: number): string {
    return kind === 'runtime' ? `Abhängigkeiten (${n})` : `Dev-Abhängigkeiten (${n})`;
}

export const NO_DEPENDENCIES = 'Keine';

/** The distributions table's accessible name. */
export const DIST_TABLE_LABEL = 'Distributionen';

/** „Hochgeladen“ is new (V29): `uploaded_at` was sent but never shown. */
export const DIST_COLUMNS = ['Datei', 'Version', 'Typ', 'Größe', 'Downloads', 'Hochgeladen'] as const;

export function distKind(filetype: string): string {
    return filetype === 'bdist_wheel' ? 'wheel' : 'sdist';
}

// ---------------------------------------------------------------------------------------------
// The write tabs: Quelle (Show) and Verwaltung (Show and DockerTags)
// ---------------------------------------------------------------------------------------------

/** The Quelle tab. The switch label and the token placeholder come from packageForm.ts. */
export const SOURCE_FORM = {
    publishNote:
        'Dieses Paket wird nicht aus einem Repository gespiegelt — die Repository-URL dient nur als Referenz. Feld leeren und speichern, um sie zu entfernen.',
    url: 'Repository-URL',
    urlPlaceholder: 'https://git.example.com/vendor/paket.git',
    storedToken: 'Gespeicherter Token',
    saveAndSync: 'Speichern & neu synchronisieren',
    save: 'Speichern',
} as const;

/** With a stored token, an empty field keeps it. */
export function tokenLabel(hasToken: boolean): string {
    return hasToken ? 'Token einfügen (leer = unverändert)' : 'Token einfügen';
}

export function tokenState(hasToken: boolean): string {
    return `${hasToken ? 'Ein Token ist hinterlegt.' : 'Kein Token hinterlegt.'} Wird verschlüsselt gespeichert.`;
}

export const ABANDONMENT_FORM = {
    toggle: 'Paket als verwaist markieren',
    replacement: 'Empfohlener Ersatz (optional)',
    reason: 'Begründung (optional)',
    reasonPlaceholder: 'Wird nicht mehr gepflegt, siehe …',
    save: 'Speichern',
} as const;

const REPLACEMENT_PLACEHOLDERS: Record<string, string> = {
    composer: 'vendor/paket',
    npm: '@scope/name',
    python: 'projektname',
    docker: 'registry.example.com/team/bild',
};

/** An example replacement in the shape the server accepts for this type. */
export function replacementPlaceholder(type: string): string {
    return REPLACEMENT_PLACEHOLDERS[type] ?? '';
}

export const SHARE_FORM = {
    toggle: 'Für andere Organisationen freigeben',
    description:
        'Ein geteiltes Paket kann jeder Registry der Instanz zugeordnet werden, nicht nur denen der besitzenden Organisation. Nur für Pakete der Betreiber-Organisation möglich.',
    save: 'Speichern',
} as const;

/** V32: the package page and the Docker repository page can delete the package. */
export const DANGER_ZONE = {
    title: 'Paket löschen',
    text: 'Entfernt alle Versionen und Dateien. Builds, die es beziehen, erhalten danach einen 404.',
    action: 'Paket löschen …',
} as const;

// ---------------------------------------------------------------------------------------------
// The Docker repository page (DockerTags)
// ---------------------------------------------------------------------------------------------

export type DockerTab = 'tags' | 'zugang' | 'registries' | 'aufbewahrung' | 'aktivitaet' | 'verwaltung';

/** Every viewer of this page manages the repository, so every tab shows. "Aufbewahrung" (V29). */
export function dockerTabs(tagCount: number): { value: DockerTab; label: string }[] {
    return [
        { value: 'tags', label: `Tags (${tagCount})` },
        { value: 'zugang', label: 'Zugang' },
        { value: 'registries', label: 'Registries' },
        { value: 'aufbewahrung', label: 'Aufbewahrung' },
        { value: 'aktivitaet', label: 'Aktivität' },
        { value: 'verwaltung', label: 'Verwaltung' },
    ];
}

/** `sha256:abcdef…1234`; a short digest stays whole, a missing one is a dash. */
export function abbreviateDigest(digest: string | null): string {
    if (!digest) {
        return '—';
    }
    const [algorithm, hex] = digest.split(':');
    if (!hex || hex.length <= 12) {
        return digest;
    }
    return `${algorithm}:${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

/**
 * Two figures, because two questions: "Belegt" is every manifest this repository holds, each
 * counted once; "Davon geteilt" is the part belonging to a manifest more than one tag names.
 */
export const DOCKER_STAT_LABELS = { occupied: 'Belegt', shared: 'Davon geteilt', tags: 'Tags' } as const;

/** The tags table's accessible name. */
export const TAG_TABLE_LABEL = 'Tags';

/** The scan column ("Schwachstellen") follows only while the scanner is on. */
export const TAG_COLUMNS = ['Tag', 'Digest', 'Plattform', 'Größe', 'Gepusht'] as const;

export const SCAN_COLUMN = 'Schwachstellen';

/** The size of a tag whose manifest another tag names too; the total counts it once. */
export const SHARED_SIZE = '— geteilt';

export function scanButtonLabel(queueing: boolean): string {
    return queueing ? 'Wird eingereiht …' : 'Jetzt prüfen';
}

/** V33: the scan cell after „Jetzt prüfen“, while the page polls for the verdict. */
export const SCAN_AWAITING = 'Wird geprüft … Ergebnis erscheint automatisch.';

/** The page stopped polling before a verdict arrived. */
export const SCAN_GAVE_UP = 'Ergebnis erscheint nach dem Neuladen.';

export const DOCKER_SNIPPET_LABEL = 'Docker einrichten';
