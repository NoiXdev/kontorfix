/**
 * The class a settings form gives its `SaveBar` while the form is clean.
 *
 * The bar's root and its `role="status"` line stay rendered in every state (a live region announces
 * only a change inside a region that was already there), and an empty root still takes a line of
 * height plus the form's `gap-4` above it. While clean the bar therefore takes the gap back
 * (`-mt-4`) and no height of its own, and keeps its content hidden from the eye, not from the
 * accessibility tree. Once the bar is drawn the class is gone and it sits in the gap as designed.
 * The forms on „Allgemein“, „E-Mail“ and „Speicher“ all use it, so the three read alike.
 */
export const CLEAN_SAVE_BAR_CLASS = '-mt-4 h-0 overflow-hidden';

export function saveBarClass(state: 'clean' | 'dirty' | 'saving' | 'saved' | 'error'): string | undefined {
    return state === 'clean' ? CLEAN_SAVE_BAR_CLASS : undefined;
}
