import { describe, expect, it } from 'vitest';
import { shots, validateShots } from './shots.mjs';

const valid = { name: 'dashboard', as: 'admin', url: '/dashboard' };

describe('validateShots', () => {
    it('accepts the real shot list', () => {
        expect(validateShots(shots)).toEqual([]);
    });

    it('reports a duplicate name', () => {
        const errors = validateShots([valid, { ...valid, url: '/admin/packages' }]);

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain('dashboard');
    });

    it('reports a url without a leading slash', () => {
        const errors = validateShots([{ ...valid, url: 'dashboard' }]);

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain('url');
    });

    it('reports a role other than admin or customer', () => {
        const errors = validateShots([{ ...valid, as: 'guest' }]);

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain('guest');
    });

    it('reports a name that is not kebab-case', () => {
        expect(validateShots([{ ...valid, name: 'Dashboard_Main' }])).toHaveLength(1);
    });

    it('reports an unknown step', () => {
        expect(validateShots([{ ...valid, steps: [{ hover: 'button' }] }])).toHaveLength(1);
    });

    it('has at least one customer shot in the portal', () => {
        const portal = shots.filter((shot) => shot.as === 'customer' && shot.url.startsWith('/portal'));

        expect(portal.length).toBeGreaterThanOrEqual(1);
    });
});
