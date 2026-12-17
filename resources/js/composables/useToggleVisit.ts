import { toast } from '@noix-dev/brix-core';
import { ref, type Ref } from 'vue';

/** The visit options an instant toggle hands to `router.patch` / `router.post`. */
export interface ToggleVisitCallbacks {
    preserveScroll: true;
    preserveState: true;
    onError: () => void;
    onHttpException: (response: { status: number }) => false;
    onNetworkError: () => false;
    onFinish: () => void;
}

/**
 * The request behind an instant switch (no dialog). The ids in `pending` can show a busy switch;
 * a second toggle for a pending id sends nothing. Every failure, an HTTP error of any status, a
 * lost connection or an answer with errors, says the `failed` sentence through `notify`, an error
 * toast by default. Returning `false` keeps Inertia's error page off the screen.
 */
export function useToggleVisit(
    failed: string,
    notify: (message: string) => void = (message) => toast.error(message),
): {
    pending: Ref<ReadonlySet<string>>;
    toggle: (id: string, send: (callbacks: ToggleVisitCallbacks) => void) => void;
} {
    const pending = ref<ReadonlySet<string>>(new Set());

    function toggle(id: string, send: (callbacks: ToggleVisitCallbacks) => void): void {
        if (pending.value.has(id)) {
            return;
        }

        pending.value = new Set(pending.value).add(id);
        send({
            preserveScroll: true,
            preserveState: true,
            onError: () => notify(failed),
            onHttpException: () => {
                notify(failed);
                return false;
            },
            onNetworkError: () => {
                notify(failed);
                return false;
            },
            onFinish: () => {
                const next = new Set(pending.value);
                next.delete(id);
                pending.value = next;
            },
        });
    }

    return { pending, toggle };
}
