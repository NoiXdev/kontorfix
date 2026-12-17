import type { InjectionKey } from 'vue';

/**
 * Orders the reveal's scroll-and-focus after a dialog that produced the secret (review fix, V56).
 *
 * Inertia sets the new page, and with it the flash, before `onSuccess` closes the dialog. Focusing
 * the reveal then would lose to the dialog's focus trap, and the dialog's return focus would pull
 * the page back to the row's button. So a dialog `hold()`s before it sends; a new secret arriving
 * meanwhile is only marked due by `request()`. The dialog's `close-auto-focus` calls `release()`
 * once it is gone: a due reveal cancels the return focus (`preventDefault`) and is shown then.
 */
export interface RevealHandoff {
    hold: () => void;
    request: () => void;
    release: (event?: { preventDefault: () => void }) => void;
}

export function createRevealHandoff(show: () => void): RevealHandoff {
    let holding = false;
    let due = false;

    return {
        hold() {
            holding = true;
        },
        request() {
            if (holding) {
                due = true;
                return;
            }
            show();
        },
        release(event) {
            holding = false;
            if (!due) {
                return;
            }
            due = false;
            event?.preventDefault();
            show();
        },
    };
}

export const revealHandoffKey: InjectionKey<RevealHandoff> = Symbol('webhook-reveal-handoff');
