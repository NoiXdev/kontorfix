/**
 * When the portal shows a flash message as a toast.
 *
 * Inertia replaces the shared `flash` object on every response and keeps the same object across a
 * partial reload that does not carry it. So the object's identity is the visit: a new object is a
 * new delivery (even with the same text twice in a row), the same object is a re-render or an
 * echoed partial reload and shows nothing. The shell remounts on each visit, so the last delivered
 * object is held by the caller at module level, not per component.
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
