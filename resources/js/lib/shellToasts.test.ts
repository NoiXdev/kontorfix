import { describe, expect, it } from 'vitest';
import { deliverFlash, deliverVisit, isSettingsPath, mayDeliverFirstLoad } from './shellToasts';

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

describe('deliverVisit', () => {
    it('toasts a flash on a portal page for the portal audience', () => {
        const flash = { success: 'Token ci-server erstellt.' };

        expect(deliverVisit(null, { portal: {}, flash }, 'portal').message).toBe('Token ci-server erstellt.');
    });

    it('shows nothing on a page without a portal for the portal audience, and keeps what was delivered', () => {
        const before = {};

        expect(deliverVisit(before, { portal: null, flash: { success: 'Gespeichert.' } }, 'portal')).toEqual({
            delivered: before,
            message: null,
        });
        expect(deliverVisit(null, { flash: { success: 'Gespeichert.' } }, 'portal').message).toBeNull();
    });

    it('toasts a flash on a console page without a portal for the console audience', () => {
        const flash = { success: 'Gespeichert.' };

        expect(deliverVisit(null, { portal: null, flash }, 'console')).toEqual({ delivered: flash, message: 'Gespeichert.' });
        expect(deliverVisit(null, { flash }, 'console').message).toBe('Gespeichert.');
    });

    it('toasts a flash on a portal page for the console audience too', () => {
        const flash = { success: 'Token widerrufen.' };

        expect(deliverVisit(null, { portal: {}, flash }, 'console').message).toBe('Token widerrufen.');
    });

    it('does not deliver the same console flash object twice', () => {
        const flash = { success: 'Gespeichert.' };
        const first = deliverVisit(null, { flash }, 'console');

        expect(deliverVisit(first.delivered, { flash }, 'console').message).toBeNull();
    });
});

describe('settings pages for the portal audience', () => {
    it('delivers on a settings page without a portal', () => {
        const flash = { success: 'Profil gespeichert.' };

        expect(deliverVisit(null, { portal: null, url: '/settings/profile?x=1', flash }, 'portal').message).toBe('Profil gespeichert.');
    });

    it('delivers nothing on other pages without a portal', () => {
        const flash = { success: 'Gespeichert.' };

        expect(deliverVisit(null, { portal: null, url: '/dashboard', flash }, 'portal').message).toBeNull();
        expect(deliverVisit(null, { portal: null, url: '/settingsfoo', flash }, 'portal').message).toBeNull();
    });

    it('recognises the settings path by its path part only', () => {
        expect(isSettingsPath('/settings')).toBe(true);
        expect(isSettingsPath('/settings/')).toBe(true);
        expect(isSettingsPath('/settings?a=1')).toBe(true);
        expect(isSettingsPath('/settings#top')).toBe(true);
        expect(isSettingsPath('/settings/tokens')).toBe(true);
        expect(isSettingsPath('/settingsfoo')).toBe(false);
        expect(isSettingsPath('/x?next=/settings/profile')).toBe(false);
        expect(isSettingsPath('')).toBe(false);
    });

    it('does not deliver the same flash object twice on a settings page', () => {
        const flash = { success: 'Profil gespeichert.' };
        const first = deliverVisit(null, { portal: null, url: '/settings/profile', flash }, 'portal');

        expect(first.message).toBe('Profil gespeichert.');
        expect(deliverVisit(first.delivered, { portal: null, url: '/settings/profile', flash }, 'portal').message).toBeNull();
    });
});

describe('history restore', () => {
    it('is not a delivery: a restored page never reaches deliverVisit, and a back/forward load is skipped', () => {
        // Back/Forward fires no `success` event, so the history entry's old text (a new object
        // after structured clone) is never offered; the only other way in is the first load.
        expect(mayDeliverFirstLoad('back_forward')).toBe(false);
        expect(mayDeliverFirstLoad('navigate')).toBe(true);
        expect(mayDeliverFirstLoad('reload')).toBe(true);
        expect(mayDeliverFirstLoad(undefined)).toBe(true);
    });
});
