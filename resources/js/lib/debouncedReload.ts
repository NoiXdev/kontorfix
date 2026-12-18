/**
 * A trailing debounce for "reload the page's data" triggers: a burst of operator events
 * produces one reload once things have been quiet for `ms`, not one per event.
 */
export function createDebouncedReload(run: () => void, ms = 1000): { trigger(): void; cancel(): void } {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cancel = () => {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
    };

    const trigger = () => {
        cancel();
        timer = setTimeout(() => {
            timer = null;
            run();
        }, ms);
    };

    return { trigger, cancel };
}
