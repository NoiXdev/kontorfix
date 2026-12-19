import { describe, expect, it } from 'vitest';
import { confirmFirstView } from './confirmFirst';

describe('confirmFirstView', () => {
    it('shows the form alone while the confirmation is fresh', () => {
        expect(confirmFirstView(true, false)).toEqual({ slot: true, button: false });
        expect(confirmFirstView(true, true)).toEqual({ slot: true, button: false });
    });

    it('keeps a dirty form past the deadline, with the button above it', () => {
        // G9-6: unmounting the slot here dropped what the person had typed.
        expect(confirmFirstView(false, true)).toEqual({ slot: true, button: true });
    });

    it('swaps a clean form for the button past the deadline', () => {
        expect(confirmFirstView(false, false)).toEqual({ slot: false, button: true });
    });
});
