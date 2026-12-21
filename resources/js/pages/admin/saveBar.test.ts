import { describe, expect, it } from 'vitest';
import { CLEAN_SAVE_BAR_CLASS, SAVE_BAR_FOCUS_HEADINGS, focusLastHeading, saveBarClass } from './saveBar';

describe('saveBarClass', () => {
    it('takes the form gap back and the height away while clean', () => {
        expect(saveBarClass('clean')).toBe(CLEAN_SAVE_BAR_CLASS);
    });

    it('adds nothing while the bar is drawn', () => {
        for (const state of ['dirty', 'saving', 'saved', 'error'] as const) {
            expect(saveBarClass(state)).toBeUndefined();
        }
    });
});

interface FakeHeading {
    name: string;
    attrs: Record<string, string>;
    focused: number;
    scrolled: ScrollIntoViewOptions[];
    focusOptions: FocusOptions[];
    hasAttribute(name: string): boolean;
    setAttribute(name: string, value: string): void;
    focus(options?: FocusOptions): void;
    scrollIntoView(options?: ScrollIntoViewOptions): void;
}

function heading(name: string, attrs: Record<string, string> = {}): FakeHeading {
    return {
        name,
        attrs: { ...attrs },
        focused: 0,
        scrolled: [],
        focusOptions: [],
        hasAttribute(n) {
            return n in this.attrs;
        },
        setAttribute(n, v) {
            this.attrs[n] = v;
        },
        focus(options) {
            this.focused += 1;
            this.focusOptions.push(options ?? {});
        },
        scrollIntoView(options) {
            this.scrolled.push(options ?? {});
        },
    };
}

function form(headings: FakeHeading[]): Element {
    return { querySelectorAll: (selector: string) => (selector === SAVE_BAR_FOCUS_HEADINGS ? headings : []) } as unknown as Element;
}

describe('focusLastHeading', () => {
    it('focuses the last heading of the form, the one right above the bar', () => {
        const first = heading('Zugang');
        const last = heading('Freigabe');
        expect(focusLastHeading(form([first, last]))).toBe(true);
        expect(last.focused).toBe(1);
        expect(first.focused).toBe(0);
    });

    it('scrolls only as far as needed, not to the top of a tall card', () => {
        const only = heading('Freigabe');
        focusLastHeading(form([only]));
        expect(only.focusOptions).toEqual([{ preventScroll: true }]);
        expect(only.scrolled).toEqual([{ block: 'nearest' }]);
    });

    it('makes the heading focusable by script only', () => {
        const only = heading('Absender');
        focusLastHeading(form([only]));
        expect(only.attrs.tabindex).toBe('-1');
    });

    it('keeps a tabindex the heading already has', () => {
        const only = heading('Absender', { tabindex: '0' });
        focusLastHeading(form([only]));
        expect(only.attrs.tabindex).toBe('0');
    });

    it('does nothing without a form or a heading', () => {
        expect(focusLastHeading(null)).toBe(false);
        expect(focusLastHeading(undefined)).toBe(false);
        expect(focusLastHeading(form([]))).toBe(false);
    });
});
