import { describe, expect, it } from 'vitest';
import { CLEAN_SAVE_BAR_CLASS, saveBarClass } from './saveBar';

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
