/**
 * When the console shell and the portal shell show a flash message as a toast.
 *
 * Only a server response delivers one: Inertia's `success` event on a visit, and the first paint of
 * a fresh load. A page restored from the browser history (Back/Forward) carries the old
 * `flash.success` text in its props, since Inertia empties only the top-level `flash` of the history
 * entry, so it must never toast again; `success` does not fire for it, and the first load is skipped
 * when the browser reports a back/forward navigation.
 *
 * Inertia replaces the shared `flash` object on every response and keeps the same object across a
 * partial reload that does not carry it. So the object's identity is the delivery: a new object is a
 * new delivery (even with the same text twice in a row), the same object shows nothing. The caller
 * holds the last delivered object at module level, because the shell may remount between visits.
 */

export interface FlashLike {
    success?: string | null;
}

export interface FlashDelivery {
    /** What to remember as delivered, to hand back on the next call. */
    delivered: object | null;
    /** The text to toast now, or null. */
    message: string | null;
}

export function deliverFlash(delivered: object | null, flash: FlashLike | null | undefined): FlashDelivery {
    if (flash === null || flash === undefined) {
        return { delivered, message: null };
    }

    if (flash === delivered) {
        return { delivered, message: null };
    }

    const text = flash.success;

    return { delivered: flash, message: typeof text === 'string' && text !== '' ? text : null };
}

/** Which shell hosts the toasts: the console shows them on every page, the portal only on a portal or settings page. */
export type ToastAudience = 'console' | 'portal';

/** The page props a visit response carries, as far as the toast needs them. */
export interface ShellPageLike {
    portal?: object | null;
    /** The visit's URL (path, query, fragment), to tell a settings page from another one. */
    url?: string;
    flash?: FlashLike | null;
}

/** Whether the URL's path part (before `?` and `#`) is `/settings` or lies below it. */
export function isSettingsPath(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0];

    return path === '/settings' || path.startsWith('/settings/');
}

/**
 * A visit response: the console toasts on every page, the portal only where a portal is addressed
 * or on a settings page, which the customer shell hosts without one.
 */
export function deliverVisit(delivered: object | null, props: ShellPageLike, audience: ToastAudience): FlashDelivery {
    const noPortal = props.portal === null || props.portal === undefined;

    if (audience === 'portal' && noPortal && !isSettingsPath(props.url ?? '')) {
        return { delivered, message: null };
    }

    return deliverFlash(delivered, props.flash);
}

/**
 * Whether the first paint's flash may toast: not when the document was loaded by Back/Forward,
 * where the props come from the history entry and the text was shown before.
 */
export function mayDeliverFirstLoad(navigationType: string | undefined): boolean {
    return navigationType !== 'back_forward';
}
