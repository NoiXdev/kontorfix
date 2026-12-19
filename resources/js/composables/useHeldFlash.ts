import { router } from '@inertiajs/vue3';
import { nextTick, ref, watch, type Ref } from 'vue';

/** The flash keys that carry a one-time secret. */
export type FlashKey = 'plainTextToken' | 'plainApiKey' | 'apiKeyIssued' | 'incomingWebhookSecret' | 'incomingWebhookUrl';

/**
 * Rewrites the current history entry without the given flash keys, so Back never replays a secret.
 *
 * It waits one tick first, so every reader of the prop has seen the value before it goes null.
 *
 * The entry keeps the browser's current URL. Inertia would otherwise write its own `page.url`,
 * which still carries a query key that `useUrlParam` has since stripped with `replaceState`
 * (`/admin/robots?key=…`), and Back would reopen an empty dialog. `replaceProp` does not type a
 * `url` option, so this is `replaceProp`'s own body (`replace` with preserved scroll and state)
 * with the URL added, and every key in one history write.
 */
export async function scrubFlash(keys: FlashKey[]): Promise<void> {
    await nextTick();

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
