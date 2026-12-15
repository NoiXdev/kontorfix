/**
 * The wording of `ScanFindings.vue`, the verdict card the portal's package page and the admin
 * Docker page both draw. Extracted for the house reason: there is no component runner on this
 * frontend, so a sentence left inside a `.vue` file is one nothing verifies.
 */
import { formatDay } from '@/lib/dates';

/**
 * A verdict nobody has produced yet. It must never read as "no findings": a scanner nobody has
 * run is not a clean bill of health.
 */
export const SCAN_NOT_CHECKED = 'Noch nicht geprüft';

/** A finished scan with no findings at all. */
export const SCAN_CLEAN = 'Keine bekannten Schwachstellen';

/** The image is refused right now by this registry's blocking rule. */
export const SCAN_BLOCKED = 'Dieses Image wird von dieser Registry nicht mehr ausgeliefert.';

/** The image will be refused from `blocksAt` (`YYYY-MM-DD`) on, once its grace period ends. */
export function scanGraceNote(blocksAt: string): string {
    return `Ab ${formatDay(blocksAt)} wird dieses Image nicht mehr ausgeliefert.`;
}

/**
 * The verdict shown is older than the last attempt. `scannedAt` is the server's relative stamp
 * ("vor 3 Tagen") and is shown as it comes; the error, when the payload carries one, follows.
 */
export function scanStaleNote(scannedAt: string | null, error: string | null): string {
    return `Letzte erfolgreiche Prüfung: ${scannedAt ?? '—'} — seither ist keine Prüfung mehr gelungen${error ? `: ${error}` : ''}.`;
}

/**
 * The row that opens and shuts the findings table. `total` is the verdict's, not the list's;
 * the noun agrees with it, as `versionCountLabel` does.
 */
export function findingsToggleLabel(open: boolean, total: number): string {
    if (open) {
        return total === 1 ? 'Fund ausblenden' : 'Funde ausblenden';
    }

    return `${total} ${total === 1 ? 'Fund' : 'Funde'} anzeigen`;
}

/** The findings table's accessible name. */
export const FINDINGS_TABLE_LABEL = 'Funde';

/** Under a capped list: how many findings it leaves out. */
export function findingsHiddenNote(hidden: number): string {
    return `… und ${hidden} weitere.`;
}

/**
 * How many findings the capped list leaves out, clamped so a payload without `findings_total`
 * (or an older one) can only suppress the line, never invert it.
 */
export function hiddenFindings(total: number | undefined, shown: number): number {
    return Math.max(0, (total ?? 0) - shown);
}

/** The findings table's head, in column order. */
export const FINDINGS_COLUMNS = ['Schweregrad', 'Kennung', 'Paket', 'Installiert', 'Behoben in', 'Bekannt seit'] as const;

/** The "Behoben in" cell of a finding that no release fixes yet. */
export const NO_FIX_AVAILABLE = 'kein Fix verfügbar';
