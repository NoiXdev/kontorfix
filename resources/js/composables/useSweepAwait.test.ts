import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { SCAN_POLL_DELAYS_MS } from './useScanAwait';
import { SWEEP_POLL_BUDGET_MS, SWEEP_POLL_DELAYS_MS, useSweepAwait } from './useSweepAwait';

// The clock is faked: every poll is a real wall-clock wait in the page.
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('SWEEP_POLL_DELAYS_MS', () => {
    it('starts with the scan schedule and sums to exactly the budget', () => {
        expect(SWEEP_POLL_DELAYS_MS.slice(0, 6)).toEqual([2000, 3000, 5000, 8000, 13000, 21000]);
        expect(SWEEP_POLL_DELAYS_MS.reduce((a, b) => a + b, 0)).toBe(SWEEP_POLL_BUDGET_MS);
        expect(SWEEP_POLL_DELAYS_MS).toEqual(SCAN_POLL_DELAYS_MS);
    });
});

describe('useSweepAwait', () => {
    it('does not poll while nothing is pending', () => {
        const reload = vi.fn();
        const scope = effectScope();
        scope.run(() => useSweepAwait(() => false, reload));

        vi.advanceTimersByTime(SWEEP_POLL_BUDGET_MS);
        expect(reload).not.toHaveBeenCalled();
        scope.stop();
    });

    it('reloads on the delays while pending and stops when pending turns false', () => {
        const pending = ref(true);
        const reload = vi.fn();
        const scope = effectScope();
        scope.run(() => useSweepAwait(() => pending.value, reload));

        vi.advanceTimersByTime(1999);
        expect(reload).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(reload).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(3000);
        expect(reload).toHaveBeenCalledTimes(2);

        pending.value = false;
        vi.advanceTimersByTime(SWEEP_POLL_BUDGET_MS);
        expect(reload).toHaveBeenCalledTimes(2);
        scope.stop();
    });

    it('starts when pending turns true later, from the first delay', () => {
        const pending = ref(false);
        const reload = vi.fn();
        const scope = effectScope();
        scope.run(() => useSweepAwait(() => pending.value, reload));

        pending.value = true;
        // The watcher flushes asynchronously.
        return Promise.resolve().then(() => {
            vi.advanceTimersByTime(2000);
            expect(reload).toHaveBeenCalledTimes(1);
            scope.stop();
        });
    });

    it('gives up at the budget while still pending', () => {
        const reload = vi.fn();
        const scope = effectScope();
        scope.run(() => useSweepAwait(() => true, reload));

        vi.advanceTimersByTime(SWEEP_POLL_BUDGET_MS);
        expect(reload).toHaveBeenCalledTimes(SWEEP_POLL_DELAYS_MS.length);
        vi.advanceTimersByTime(SWEEP_POLL_BUDGET_MS);
        expect(reload).toHaveBeenCalledTimes(SWEEP_POLL_DELAYS_MS.length);
        scope.stop();
    });

    it('clears its timer when the scope ends', () => {
        const reload = vi.fn();
        const scope = effectScope();
        scope.run(() => useSweepAwait(() => true, reload));

        scope.stop();
        vi.advanceTimersByTime(SWEEP_POLL_BUDGET_MS);
        expect(reload).not.toHaveBeenCalled();
    });
});
