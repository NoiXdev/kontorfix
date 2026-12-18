import { describe, expect, it } from 'vitest';
import { API_KEY_PERMISSIONS, ROLE_OPTIONS, permissionLabel, roleLabel } from './roles';

describe('roles', () => {
    it('lists the roles in the mockups order', () => {
        expect(ROLE_OPTIONS).toEqual([
            { value: 'member', label: 'Member' },
            { value: 'maintainer', label: 'Maintainer' },
            { value: 'admin', label: 'Admin' },
        ]);
    });

    it('labels a role and falls back to the raw value', () => {
        expect(roleLabel('maintainer')).toBe('Maintainer');
        expect(roleLabel('owner')).toBe('owner');
    });

    it('labels the API key permissions', () => {
        expect(API_KEY_PERMISSIONS).toEqual([
            { value: 'read', label: 'Lesen' },
            { value: 'write', label: 'Schreiben' },
        ]);
        expect(permissionLabel('write')).toBe('Schreiben');
        expect(permissionLabel('admin')).toBe('admin');
    });
});
