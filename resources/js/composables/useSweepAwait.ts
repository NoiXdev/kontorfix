import { onScopeDispose, watch } from 'vue';
import { SCAN_POLL_BUDGET_MS, SCAN_POLL_DELAYS_MS } from './useScanAwait';

/** A sweep that has not ended after this long is not coming back without a manual reload. */
export const SWEEP_POLL_BUDGET_MS = SCAN_POLL_BUDGET_MS;

/** The scan schedule: 2, 3, 5, 8, 13, 21 s, then every 30 s, summing to exactly the budget. */
export const SWEEP_POLL_DELAYS_MS: readonly number[] = SCAN_POLL_DELAYS_MS;

/**
 * Polls while a sweep is pending (V51). `reload` runs on the delays as long as `isPending()` is
 * true; the poll stops when it turns false (the reload that carried the new figures is the last)
 * or when the budget is spent. A pending state that turns true again starts the backoff over.
 * The timer is cleared with the owning scope (a component's unmount).
 */
export function useSweepAwait(isPending: () => boolean, reload: () => void): void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let step = 0;

    function stop() {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
    }

    function schedule() {
        if (step >= SWEEP_POLL_DELAYS_MS.length) {
            return;
        }
        timer = setTimeout(() => {
            timer = null;
            if (!isPending()) {
                return;
            }
            step++;
            reload();
            schedule();
        }, SWEEP_POLL_DELAYS_MS[step]);
    }

    watch(
        isPending,
        (pending) => {
            stop();
            if (pending) {
                step = 0;
                schedule();
            }
        },
        { immediate: true },
    );

    onScopeDispose(stop);
}
