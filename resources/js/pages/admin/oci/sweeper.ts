import { formatBytes } from '@/lib/bytes';
import { formatDateTime } from '@/lib/dates';

/**
 * The German copy for the storage sweeper view (plate 6). A tested `.ts` module per the
 * house rule — and one figure on this page carries a claim the sentence has to make true:
 * the grace-held count is the visible evidence the safety mechanism works, and a bare
 * number with no caption reads as a warning instead.
 */

/** What the sweeper does — and the one thing it never does. */
export const SWEEPER_EXPLANATION =
    'Die Speicherbereinigung entfernt, was kein Tag mehr erreicht: verwaiste Manifeste und Blobs, abgelaufene ' +
    'Upload-Sessions und leere, beim Push angelegte Repositories. Regeln kennt sie nicht — welche Tags leben, ' +
    'entscheiden allein die Aufbewahrungsrichtlinien.';

/**
 * The caption for the grace-held figure. It has to say that a non-zero number is the
 * mechanism WORKING: a push lädt erst alle Schichten hoch und schreibt das Manifest
 * zuletzt — dazwischen sähe jede frische Schicht wie Müll aus.
 */
export const GRACE_HELD_CAPTION =
    'Von der Schonfrist gehalten: unreferenzierte Blobs, die dafür noch zu jung sind. Eine Zahl größer null ist ' +
    'kein Fehler, sondern der Beleg, dass laufende Pushes geschützt sind — ihre Schichten sind genau solche Blobs, ' +
    'bis das Manifest geschrieben ist.';

/** The confirmation dialog's body. */
export const SWEEP_CONFIRMATION =
    'Die Bereinigung läuft im Hintergrund und entfernt nur, was unerreichbar und älter als die Schonfrist ist. ' +
    'Ein erreichbares Image ist davon nie betroffen.';

/**
 * The page's own words (V51), from the approved mockup. The sentence modules above stay as they
 * are; the grace caption is split in two: the short line sits in the tile and „Warum?“ reveals
 * `GRACE_HELD_CAPTION`.
 */
export const SWEEPER_COPY = {
    title: 'Speicherbereinigung',
    run: 'Jetzt bereinigen',
    tiles: {
        unreachable: 'Unerreichbare Blobs',
        grace: 'Von der Schonfrist gehalten',
        uploads: 'Abgelaufene Upload-Sessions',
        repositories: 'Leere Push-Repositories',
    },
    uploadsCaption: 'abgebrochene Pushes, deren Reste entfernt werden',
    repositoriesCaption: 'beim Push angelegt, nie ein Image erhalten',
    graceShort: 'Kein Fehler: laufende Pushes sind geschützt.',
    graceWhy: 'Warum?',
    graceLabel: 'Schonfrist',
    graceHours: (h: number): string => `${h} Stunden`,
    graceChange: 'in den Systemeinstellungen ändern',
    scheduleLabel: 'Automatisch',
    schedule: 'täglich um 03:40 Uhr',
    lastRunLabel: 'Letzter Lauf',
    noRun: 'Noch kein Lauf, der etwas entfernt hat.',
    dialogTitle: 'Speicherbereinigung starten?',
    confirm: 'Bereinigen',
    queueing: 'Wird eingereiht …',
    cancel: 'Abbrechen',
    queueFailed: 'Die Bereinigung konnte nicht eingereiht werden. Bitte versuchen Sie es erneut.',
} as const;

/** The sweep is queued: the figures below are about to change, so the page says to wait. */
export const RUNNING_NOTICE = {
    title: 'Bereinigung läuft im Hintergrund.',
    body: 'Die Zahlen unten aktualisieren sich, sobald sie fertig ist.',
} as const;

/** Why „Jetzt bereinigen“ is shut when there is nothing for a sweep to remove. */
export const NOTHING_TO_SWEEP = 'Gerade gibt es nichts zu bereinigen.';

/** The blob tile's caption: what is waiting, and how much one run takes. */
export function budgetCaption(n: number): string {
    return `warten auf den nächsten Lauf (Budget: ${n} pro Lauf)`;
}

/** Whether a run would remove anything. Grace-held blobs do not count: a run leaves them. */
export function hasWork(p: { manifests_removed: number; blobs_remaining: number; uploads_removed: number; repositories_removed: number }): boolean {
    return p.manifests_removed > 0 || p.blobs_remaining > 0 || p.uploads_removed > 0 || p.repositories_removed > 0;
}

function counted(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
}

/** What the last run removed, from the SweepReport array, plus the space it freed when it freed any. */
export function lastRunLine(props: { last_run: { properties: Record<string, number> } | null }): string {
    const p = props.last_run?.properties;
    if (!p) {
        return '';
    }

    const line = [
        counted(p.manifests_removed ?? 0, 'Manifest', 'Manifeste'),
        counted(p.blobs_removed ?? 0, 'Blob', 'Blobs'),
        counted(p.uploads_removed ?? 0, 'Session', 'Sessions'),
        counted(p.repositories_removed ?? 0, 'Repository', 'Repositories'),
    ].join(', ');
    const bytes = p.bytes_reclaimed ?? 0;

    return `${line} entfernt${bytes > 0 ? ` · ${formatBytes(bytes)} freigegeben` : ''}`;
}

/** The last run's exact time, to the second, in the browser's zone; undefined with no time. */
export function lastRunTitle(lastRun: { created_at_iso: string | null } | null): string | undefined {
    return lastRun?.created_at_iso ? formatDateTime(lastRun.created_at_iso, { seconds: true }) : undefined;
}
