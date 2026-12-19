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
 *
 * The deadline is wall-clock time. A timer alone is not enough: a sleeping laptop or a background
 * tab fires it late, so `fresh` would still read true past the deadline. `isFresh()` checks the
 * clock itself and is what every opener asks at click time; `fresh` is re-checked whenever the tab
 * comes back into view or focus.
 */
export function useConfirmFreshness(): {
    fresh: Readonly<Ref<boolean>>;
    isFresh: () => boolean;
    whenFresh: (open: () => void, returnTo?: string) => void;
    confirmFirst: (returnTo?: string) => void;
} {
    const page = usePage<SharedData>();
    const fresh = ref(true);
    let deadline = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    function clear() {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
    }

    /** Asks the clock, and turns `fresh` off once the deadline has passed. */
    function isFresh(): boolean {
        const now = Date.now() < deadline;
        if (!now && fresh.value) {
            fresh.value = false;
            clear();
        }
        return now;
    }

    watch(
        () => page.props.auth?.confirmSecondsLeft ?? 0,
        (secondsLeft) => {
            clear();
            deadline = confirmDeadline(secondsLeft, Date.now());
            const remaining = deadline - Date.now();
            fresh.value = remaining > 0;
            if (fresh.value) {
                timer = setTimeout(() => {
                    timer = null;
                    isFresh();
                }, remaining);
            }
        },
        { immediate: true },
    );

    // Timers stall while the machine sleeps or the tab is hidden; check again on the way back.
    const recheck = () => {
        isFresh();
    };
    const canListen = typeof window !== 'undefined' && typeof document !== 'undefined';
    if (canListen) {
        document.addEventListener('visibilitychange', recheck);
        window.addEventListener('focus', recheck);
    }

    onScopeDispose(() => {
        clear();
        if (canListen) {
            document.removeEventListener('visibilitychange', recheck);
            window.removeEventListener('focus', recheck);
        }
    });

    function confirmFirst(returnTo?: string) {
        const back = returnTo ?? window.location.pathname + window.location.search;
        router.visit(route('password.confirm', { return: back }));
    }

    /** Runs `open` while the confirmation is fresh; otherwise goes to confirm first. */
    function whenFresh(open: () => void, returnTo?: string) {
        if (isFresh()) {
            open();
            return;
        }
        confirmFirst(returnTo);
    }

    return { fresh: readonly(fresh), isFresh, whenFresh, confirmFirst };
}
