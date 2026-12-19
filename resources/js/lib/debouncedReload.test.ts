import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDebouncedReload } from './debouncedReload';

describe('createDebouncedReload', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('runs once after a quiet window, however often it is triggered', () => {
        const run = vi.fn();
        const reload = createDebouncedReload(run);

        for (let i = 0; i < 20; i++) {
            reload.trigger();
            vi.advanceTimersByTime(45);
        }

        expect(run).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1000);

        expect(run).toHaveBeenCalledTimes(1);
    });

    it('cancel stops a pending run', () => {
        const run = vi.fn();
        const reload = createDebouncedReload(run);

        reload.trigger();
        reload.cancel();
        vi.advanceTimersByTime(5000);

        expect(run).not.toHaveBeenCalled();
    });

    it('honours a custom delay and can run again after a run', () => {
        const run = vi.fn();
        const reload = createDebouncedReload(run, 200);

        reload.trigger();
        vi.advanceTimersByTime(200);
        reload.trigger();
        vi.advanceTimersByTime(200);

        expect(run).toHaveBeenCalledTimes(2);
    });

    it('reloads during a steady stream by maxWait', () => {
        const run = vi.fn();
        const reload = createDebouncedReload(run);

        // A trigger every 300 ms for 6 s: never a quiet second, so a pure trailing debounce
        // would never run.
        for (let elapsed = 0; elapsed < 5000; elapsed += 300) {
            reload.trigger();
            vi.advanceTimersByTime(300);
        }

        expect(run).toHaveBeenCalledTimes(1);

        for (let elapsed = 5100; elapsed < 6000; elapsed += 300) {
            reload.trigger();
            vi.advanceTimersByTime(300);
        }

        vi.advanceTimersByTime(1000);

        // The trailing run after the last trigger still follows.
        expect(run).toHaveBeenCalledTimes(2);
    });
});
