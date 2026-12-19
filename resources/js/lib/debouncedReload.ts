/**
 * A trailing debounce for "reload the page's data" triggers: a burst of operator events
 * produces one reload once things have been quiet for `ms`, not one per event. A steady stream
 * that never goes quiet still reloads `maxWait` after its first trigger, so the page cannot go
 * stale for as long as events keep arriving.
 */
export function createDebouncedReload(run: () => void, ms = 1000, maxWait = 5000): { trigger(): void; cancel(): void } {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let maxTimer: ReturnType<typeof setTimeout> | null = null;

    const cancel = () => {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }

        if (maxTimer !== null) {
            clearTimeout(maxTimer);
            maxTimer = null;
        }
    };

    const fire = () => {
        cancel();
        run();
    };

    const trigger = () => {
        if (timer !== null) {
            clearTimeout(timer);
        }

        timer = setTimeout(fire, ms);

        if (maxTimer === null) {
            maxTimer = setTimeout(fire, maxWait);
        }
    };

    return { trigger, cancel };
}
