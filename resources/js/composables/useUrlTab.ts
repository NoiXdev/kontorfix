import { tabFromQuery, withTab } from '@/lib/urlTabs';
import { computed, ref, type WritableComputedRef } from 'vue';

/**
 * A tab mirrored into the URL's `?tab=` with `replaceState`: no Inertia visit, and the server
 * ignores the key. The fallback tab writes no query. The getter re-validates against `tabs()`,
 * so a tab that is hidden for this viewer falls back.
 */
export function useUrlTab<T extends string>(tabs: () => readonly T[], fallback: T): WritableComputedRef<T> {
    const initial = tabFromQuery(typeof window === 'undefined' ? '' : window.location.search, tabs(), fallback);
    const current = ref(initial) as { value: T };

    return computed<T>({
        get: () => (tabs().includes(current.value) ? current.value : fallback),
        set: (value) => {
            const next = tabs().includes(value) ? value : fallback;
            current.value = next;

            // Inertia keeps its own page object in `history.state`; handing it back unchanged
            // keeps Back and Forward restoring this page.
            window.history.replaceState(
                window.history.state,
                '',
                `${window.location.pathname}${withTab(window.location.search, next, fallback)}${window.location.hash}`,
            );
        },
    });
}
