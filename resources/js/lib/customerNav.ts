/**
 * The customer header's tabs, decided here so they can be measured.
 *
 * The header draws the portal's three areas as brix tabs. Which area is current, and what a
 * page without a portal offers instead, are decisions rather than markup, so they live in a
 * module the node test environment can reach.
 */

import type { TabItem } from '@noix-dev/brix-vue';
import type { PortalContext } from '@/types';
import { portalAreaLinks } from '@/components/kontorfix/portalHeader';

/** The tabs of the customer header and the value of the tab in the current area. */
export interface CustomerTabs {
    items: TabItem[];
    /** The value of the current area's tab, or '' when no area is current. */
    active: string;
}

/**
 * The customer header's tabs for the current address.
 *
 * With a portal: the portal's areas (Pakete, Registries, Einrichtung), each linked to its
 * server-built path, the current one active. Without one, on settings pages, a single "Portal"
 * tab leads back to `portalHome` and nothing is active.
 *
 * The tab value is the area's href: stable for the life of the page and unique per area.
 */
export function customerTabs(portal: PortalContext | null, currentUrl: string, portalHome: string): CustomerTabs {
    if (portal === null) {
        return { items: [{ value: 'portal', label: 'Portal', to: portalHome }], active: '' };
    }

    const links = portalAreaLinks(portal.areas, currentUrl);
    const items: TabItem[] = links.map((link) => ({ value: link.href, label: link.label, to: link.href }));
    const current = links.find((link) => link.current);

    return { items, active: current?.href ?? '' };
}
