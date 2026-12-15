import { describe, expect, it } from 'vitest';
import type { PortalContext } from '@/types';
import { customerTabs } from './customerNav';

const portalFixture: PortalContext = {
    organization: { name: 'Acme GmbH', slug: 'acme' },
    areas: { packages: '/c/acme', registries: '/c/acme/registries', setup: '/c/acme/setup' },
    switchable: [{ name: 'Acme GmbH', slug: 'acme' }],
    viewing_as_operator: false,
    may_mint_tokens: true,
    may_publish_tokens: false,
};

describe('customerTabs', () => {
    it('draws the three portal areas with the current one active', () => {
        const { items, active } = customerTabs(portalFixture, '/c/acme/registries', '/portal');

        expect(items.map((i) => i.label)).toEqual(['Pakete', 'Registries', 'Einrichtung']);
        expect(items.map((i) => i.to)).toEqual(['/c/acme', '/c/acme/registries', '/c/acme/setup']);
        expect(active).toBe(items[1].value);
    });

    it('offers the way back to the portal where no portal is in hand', () => {
        expect(customerTabs(null, '/settings/profile', '/portal')).toEqual({
            items: [{ value: 'portal', label: 'Portal', to: '/portal' }],
            active: '',
        });
    });
});
