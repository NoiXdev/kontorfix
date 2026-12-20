import { router } from '@inertiajs/vue3';
import { nextTick, ref, watch, type Ref } from 'vue';

/** The flash keys that carry a one-time secret. */
export type FlashKey = 'plainTextToken' | 'plainApiKey' | 'apiKeyIssued' | 'incomingWebhookSecret' | 'incomingWebhookUrl';

// Server visits under way. A flash usually lands inside one, before its own `onSuccess` has run
// (a dialog closing there strips its query key), and Inertia fires `finish` only after it.
// Counting starts with the first holder, which mounts before any visit that brings its flash.
let visitsInFlight = 0;
let tracking = false;

function trackVisits(): void {
    if (tracking) {
        return;
    }
    tracking = true;

    router.on('start', () => {
        visitsInFlight += 1;
    });
    router.on('finish', () => {
        visitsInFlight = Math.max(0, visitsInFlight - 1);
    });
}

/** Resolves on the next `finish`, so the URL read next is the one the visit left. */
function nextFinish(): Promise<void> {
    return new Promise((resolve) => {
        const stop = router.on('finish', () => {
            stop();
            resolve();
        });
    });
}

/**
 * Rewrites the current history entry without the given flash keys, so Back never replays a secret.
 *
 * It waits one tick first, so every reader of the prop has seen the value before it goes null, and
 * then for the server visit under way to finish, so its success handlers have settled the URL.
 *
 * The entry keeps the browser's current URL. Inertia would otherwise write its own `page.url`,
 * which still carries a query key that `useUrlParam` has since stripped with `replaceState`
 * (`/admin/robots?key=…`), and Back would reopen an empty dialog. `replaceProp` does not type a
 * `url` option, so this is `replaceProp`'s own body (`replace` with preserved scroll and state)
 * with the URL added, and every key in one history write.
 */
export async function scrubFlash(keys: FlashKey[]): Promise<void> {
    if (typeof window === 'undefined') {
        return;
    }

    await nextTick();
    if (visitsInFlight > 0) {
        await nextFinish();
    }

    router.replace({
        url: window.location.pathname + window.location.search + window.location.hash,
        preserveScroll: true,
        preserveState: true,
        props: (current) => ({
            ...current,
            flash: { ...(current.flash ?? {}), ...Object.fromEntries(keys.map((key) => [key, null])) },
        }),
    });
}

/**
 * Holds a one-time flash value (a minted token, a webhook secret) after the page props drop it.
 *
 * The session flash is gone on the next request, and every table interaction (sort, filter,
 * search, a toggle) is one, so reading the prop alone would make the reveal vanish. A non-null
 * value replaces the held one, null is ignored, and only `clear()` empties it.
 *
 * With `scrub`, the named flash keys are also dropped from the history entry once a value is held
 * (the held copy stays on screen, because a null prop is ignored).
 */
export function useHeldFlash<T>(read: () => T | null, options: { scrub?: FlashKey[] } = {}): { held: Ref<T | null>; clear: () => void } {
    const held = ref<T | null>(null) as Ref<T | null>;

    if (options.scrub?.length) {
        trackVisits();
    }

    watch(
        read,
        (value) => {
            if (value !== null) {
                held.value = value;

                if (options.scrub?.length) {
                    void scrubFlash(options.scrub);
                }
            }
        },
        { immediate: true },
    );

    function clear(): void {
        held.value = null;
    }

    return { held, clear };
}
