import { type SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { onScopeDispose, readonly, ref, watch, type Ref } from 'vue';

/** Stale a minute early, so a form sent right at the edge is not refused by the server. */
const MARGIN_MS = 60_000;

/** The moment (ms since epoch) the password confirmation stops counting as fresh for the client. */
export function confirmDeadline(secondsLeft: number, receivedAt: number, marginMs = MARGIN_MS): number {
    return receivedAt + secondsLeft * 1000 - marginMs;
}

/**
 * Tracks whether the password confirmation is still fresh, so a create form is only offered while
 * the server would accept it. Without it a person types a whole form and loses it to the
 * `password.confirm` detour. `confirmFirst()` goes to the confirmation screen and returns to the
 * current page (or `returnTo`).
 */
export function useConfirmFreshness(): { fresh: Readonly<Ref<boolean>>; confirmFirst: (returnTo?: string) => void } {
    const page = usePage<SharedData>();
    const fresh = ref(true);
    let timer: ReturnType<typeof setTimeout> | null = null;

    function clear() {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
    }

    watch(
        () => page.props.auth?.confirmSecondsLeft ?? 0,
        (secondsLeft) => {
            clear();
            const remaining = confirmDeadline(secondsLeft, Date.now()) - Date.now();
            fresh.value = remaining > 0;
            if (fresh.value) {
                timer = setTimeout(() => {
                    fresh.value = false;
                    timer = null;
                }, remaining);
            }
        },
        { immediate: true },
    );

    onScopeDispose(clear);

    function confirmFirst(returnTo?: string) {
        const back = returnTo ?? window.location.pathname + window.location.search;
        router.visit(route('password.confirm', { return: back }));
    }

    return { fresh: readonly(fresh), confirmFirst };
}
