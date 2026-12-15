import { describe, expect, it } from 'vitest';
import { userMenuItems } from './userMenu';

describe('userMenuItems', () => {
    it('offers settings and logout, in that order', () => {
        expect(userMenuItems().map((i) => i.id)).toEqual(['settings', 'logout']);
    });

    it('links the settings to the profile page', () => {
        expect(userMenuItems()[0]).toMatchObject({ kind: 'link', label: 'Einstellungen', to: '/settings/profile' });
    });

    it('makes logout an action', () => {
        expect(userMenuItems()[1]).toMatchObject({ kind: 'action', label: 'Abmelden' });
    });
});
