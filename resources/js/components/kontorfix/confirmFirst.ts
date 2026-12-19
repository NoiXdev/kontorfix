/**
 * What `ConfirmFirst` draws, given whether the password confirmation is fresh and whether the
 * slotted form holds typed input.
 *
 * Fresh: the form alone. Stale and clean: the button alone, as before. Stale and dirty: the
 * form stays mounted (G9-6, unmounting it dropped what was typed) and the button is drawn above
 * it; the form's submit is still guarded, so it cannot send unconfirmed.
 */
export function confirmFirstView(fresh: boolean, dirty: boolean): { slot: boolean; button: boolean } {
    return { slot: fresh || dirty, button: !fresh };
}
