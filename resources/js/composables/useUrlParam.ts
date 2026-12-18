import { computed, ref, type WritableComputedRef } from 'vue';

/**
 * One query key mirrored into the URL with `replaceState`: no Inertia visit, and the server
 * ignores the key (it is the `useUrlTab` mechanics for any key). The query is read once; `null`
 * removes the key and every other key stays.
 *
 * The URL is also the `Referer` the `password.confirm` detour returns to: a key written here
 * is what the page reopens on after the password check.
 */
export function useUrlParam(name: string): WritableComputedRef<string | null> {
    const current = ref<string | null>(
        typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get(name),
    );

    return computed<string | null>({
        get: () => current.value,
        set: (value) => {
            current.value = value;

            const params = new URLSearchParams(window.location.search);
            if (value === null) {
                params.delete(name);
            } else {
                params.set(name, value);
            }
            const query = params.toString();

            // Inertia keeps its own page object in `history.state`; handing it back unchanged
            // keeps Back and Forward restoring this page.
            window.history.replaceState(
                window.history.state,
                '',
                `${window.location.pathname}${query === '' ? '' : `?${query}`}${window.location.hash}`,
            );
        },
    });
}
