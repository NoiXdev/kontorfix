import type { ScanCard } from '@/components/kontorfix/ScanFindings.vue';
import { reactive } from 'vue';

/** The scanner's default timeout: past it, a verdict is not coming without a reload. */
export const SCAN_POLL_BUDGET_MS = 600_000;

function pollDelays(): number[] {
    const delays = [2000, 3000, 5000, 8000, 13000, 21000];
    let sum = delays.reduce((a, b) => a + b, 0);

    while (sum + 30_000 <= SCAN_POLL_BUDGET_MS) {
        delays.push(30_000);
        sum += 30_000;
    }
    // The last wait ends exactly at the budget.
    if (sum < SCAN_POLL_BUDGET_MS) {
        delays.push(SCAN_POLL_BUDGET_MS - sum);
    }

    return delays;
}

/** Fibonacci-ish backoff, then every 30 s, summing to exactly SCAN_POLL_BUDGET_MS. */
export const SCAN_POLL_DELAYS_MS: readonly number[] = pollDelays();

/**
 * Everything a scan attempt writes that the card shows. A rescan of a manifest that already
 * has a verdict writes no `pending` row (ScanReportWriter::recordPending is firstOrCreate), so
 * a finished rescan is told apart by what changed, not by leaving `pending`:
 * - a success writes `scanned_at` (and counts, findings, a cleared error and stale flag);
 * - a failure beside a kept verdict writes only `error` and `failed_at`.
 * The exact stamps stand in for the relative `scanned_at` ("vor 5 Minuten"), which moves with
 * the clock and would settle an unchanged card.
 */
export function scanFingerprint(card: ScanCard | null): string {
    if (card === null) {
        return 'null';
    }

    return JSON.stringify([card.status, card.scanned_at_exact, card.failed_at_exact, card.error, card.counts, card.stale, card.blocked]);
}

/** The verdict arrived: a card that is not `pending` and differs from the one before the trigger. */
export function scanSettled(baseline: ScanCard | null, current: ScanCard | null): boolean {
    return current !== null && current.status !== 'pending' && scanFingerprint(current) !== scanFingerprint(baseline);
}

export type ScanAwaitState = 'idle' | 'awaiting' | 'gave_up';

export interface ScanAwait {
    start(manifestId: string, baseline: ScanCard | null): void;
    state(manifestId: string): ScanAwaitState;
    stop(): void;
}

/**
 * Waits for scan verdicts after „Jetzt prüfen“ (V33). One timer serves every awaited manifest:
 * each tick reloads, drops the manifests that settled, and stops when none is left. A manifest
 * that has waited the whole budget gives up. Starting a manifest restarts the backoff.
 */
export function createScanAwait(o: {
    reload: () => Promise<void>;
    read: (manifestId: string) => ScanCard | null;
    delays?: readonly number[];
}): ScanAwait {
    const delays = o.delays ?? SCAN_POLL_DELAYS_MS;
    const budget = delays.reduce((a, b) => a + b, 0);

    // Reactive, so the page re-renders when a manifest settles or gives up. A manifest that
    // gave up keeps its baseline: a later full response (another tag's write, say) may still
    // bring its verdict, and the reload sentence must not outlive it.
    const awaiting = reactive(new Map<string, { baseline: ScanCard | null; waited: number }>());
    const gaveUp = reactive(new Map<string, ScanCard | null>());

    let step = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    let stopped = false;

    function schedule() {
        if (stopped || inFlight || timer !== null || awaiting.size === 0) {
            return;
        }
        const delay = delays[Math.min(step, delays.length - 1)];
        timer = setTimeout(() => void tick(delay), delay);
    }

    async function tick(delay: number) {
        timer = null;
        step++;
        inFlight = true;
        try {
            await o.reload();
        } catch {
            // A failed reload counts as a look that found nothing new.
        } finally {
            inFlight = false;
        }
        if (stopped) {
            return;
        }

        for (const [id, entry] of [...awaiting]) {
            entry.waited += delay;
            if (scanSettled(entry.baseline, o.read(id))) {
                awaiting.delete(id);
            } else if (entry.waited >= budget) {
                awaiting.delete(id);
                gaveUp.set(id, entry.baseline);
            }
        }

        schedule();
    }

    return {
        start(manifestId, baseline) {
            stopped = false;
            gaveUp.delete(manifestId);

            // The answer may already be on the page (a fast scanner, a synchronous queue).
            if (scanSettled(baseline, o.read(manifestId))) {
                awaiting.delete(manifestId);
                return;
            }

            awaiting.set(manifestId, { baseline, waited: 0 });
            step = 0;
            if (timer !== null) {
                clearTimeout(timer);
                timer = null;
            }
            schedule();
        },
        state(manifestId) {
            if (awaiting.has(manifestId)) {
                return 'awaiting';
            }

            // Read, not written: this runs while the page renders, and `read` is reactive, so
            // the cell follows the card without any bookkeeping here.
            return gaveUp.has(manifestId) && !scanSettled(gaveUp.get(manifestId) ?? null, o.read(manifestId)) ? 'gave_up' : 'idle';
        },
        stop() {
            stopped = true;
            if (timer !== null) {
                clearTimeout(timer);
                timer = null;
            }
            awaiting.clear();
        },
    };
}
