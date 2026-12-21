/**
 * The class a settings form gives its `SaveBar` while the form is clean.
 *
 * The bar's root and its `role="status"` line stay rendered in every state (a live region announces
 * only a change inside a region that was already there), and an empty root still takes a line of
 * height plus the form's `gap-4` above it. While clean the bar therefore takes the gap back
 * (`-mt-4`) and no height of its own, and keeps its content hidden from the eye, not from the
 * accessibility tree. Once the bar is drawn the class is gone and it sits in the gap as designed.
 * The forms on „Allgemein“, „E-Mail“, „Speicher“, an organization's „Einstellungen“ tab and the
 * profile use it, so the five read alike. It assumes the form is `flex flex-col gap-4`; a form with
 * another gap needs its own class.
 */
export const CLEAN_SAVE_BAR_CLASS = '-mt-4 h-0 overflow-hidden';

export function saveBarClass(state: 'clean' | 'dirty' | 'saving' | 'saved' | 'error'): string | undefined {
    return state === 'clean' ? CLEAN_SAVE_BAR_CLASS : undefined;
}

/** The headings a form's own cards and sections draw; the last one sits right above the bar. */
export const SAVE_BAR_FOCUS_HEADINGS = 'h2, h3';

/**
 * Where the focus goes when a collapsed `SaveBar` cannot keep it (its `focus-lost`, after Discard or
 * once a save is through): the form's last heading, the card or section right above the bar, so a
 * keyboard user stays where they were instead of landing on the page's start. The heading takes
 * `tabindex="-1"` (script focus only, no tab stop) unless it already has a tabindex. Returns
 * whether it focused anything.
 */
export function focusLastHeading(form: Element | null | undefined): boolean {
    const headings = form ? [...form.querySelectorAll<HTMLElement>(SAVE_BAR_FOCUS_HEADINGS)] : [];
    const target = headings.at(-1);
    if (!target) {
        return false;
    }
    if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
    }
    // Scroll only as far as needed: the bar sits below the heading, so the default focus scroll
    // could jump to the top of a tall card.
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });

    return true;
}
