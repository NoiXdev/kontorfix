import { describe, expect, it } from 'vitest';
import { deliverFlash } from './portalToasts';

describe('deliverFlash', () => {
    it('toasts a flash it has not delivered yet', () => {
        const flash = { success: 'Token ci-server erstellt.' };

        expect(deliverFlash(null, flash)).toEqual({ delivered: flash, message: 'Token ci-server erstellt.' });
    });

    it('toasts the same text again when a new visit brings a new flash object', () => {
        const first = { success: 'Token widerrufen.' };
        const second = { success: 'Token widerrufen.' };
        const afterFirst = deliverFlash(null, first);

        expect(deliverFlash(afterFirst.delivered, second).message).toBe('Token widerrufen.');
    });

    it('shows nothing for a re-render or a partial reload that kept the same flash object', () => {
        const flash = { success: 'Token widerrufen.' };
        const afterFirst = deliverFlash(null, flash);

        expect(deliverFlash(afterFirst.delivered, flash)).toEqual({ delivered: flash, message: null });
    });

    it('shows nothing for an empty or absent flash, and still remembers the object', () => {
        const empty = { success: null };

        expect(deliverFlash(null, empty)).toEqual({ delivered: empty, message: null });
        expect(deliverFlash(null, { success: '' }).message).toBeNull();
        expect(deliverFlash(null, undefined)).toEqual({ delivered: null, message: null });
    });
});
