import { ref, watch, type Ref } from 'vue';

/**
 * Holds a one-time flash value (a minted token, a webhook secret) after the page props drop it.
 *
 * The session flash is gone on the next request, and every table interaction (sort, filter,
 * search, a toggle) is one, so reading the prop alone would make the reveal vanish. A non-null
 * value replaces the held one, null is ignored, and only `clear()` empties it.
 */
export function useHeldFlash<T>(read: () => T | null): { held: Ref<T | null>; clear: () => void } {
    const held = ref<T | null>(null) as Ref<T | null>;

    watch(
        read,
        (value) => {
            if (value !== null) {
                held.value = value;
            }
        },
        { immediate: true },
    );

    function clear(): void {
        held.value = null;
    }

    return { held, clear };
}
