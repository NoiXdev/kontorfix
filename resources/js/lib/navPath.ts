import type { NavNode } from '@noix-dev/brix-vue';

/**
 * Path helpers for deciding which sidebar section holds the page you are on.
 *
 * Extracted from the component so the boundary cases can be tested: there is no frontend
 * runner for components, and the in-app browser cannot load this application, so logic left
 * inside a `.vue` file is logic nothing verifies.
 */

/**
 * Reduce a URL to a comparable path: no query string, no fragment, no trailing slash.
 *
 * Inertia's `page.url` carries the query string, and the listings put their sort and filter
 * state there. Comparing the raw value meant `/admin/packages?sort=name` stopped matching
 * `/admin/packages`, so a section quietly failed to recognise itself as active.
 */
export function normalisePath(url: string): string {
    const path = url.split('?')[0]?.split('#')[0] ?? '/';
    const trimmed = path.replace(/\/+$/, '');

    return trimmed === '' ? '/' : trimmed;
}

/**
 * Is `current` the same page as `href`, or one nested beneath it?
 *
 * The comparison runs on segment boundaries, so `/admin/packages/01a0…` counts as living
 * under `/admin/packages`, while `/dashboard-archive` does NOT count as living under
 * `/dashboard` — a plain `startsWith` would get that wrong.
 */
export function isWithin(current: string, href: string): boolean {
    const a = normalisePath(current);
    const b = normalisePath(href);

    // Root is only ever itself; treating it as a prefix would match every page.
    if (b === '/') {
        return a === '/';
    }

    return a === b || a.startsWith(`${b}/`);
}

/**
 * The `to` of the navigation row that holds the page at `url`, for `NavSidebar`'s `current`.
 *
 * brix matches `current` against a row's `to` exactly, so handing it `page.url` would light no
 * row on a filtered listing (`/admin/packages?sort=name`) or a detail page
 * (`/admin/packages/01a0…`). This picks the row whose path the page lives within, the longest
 * one when several do, so `/admin/oci/sweeper` never loses to a shorter neighbour. Only string
 * paths take part: an absolute address (another origin) matches nothing.
 */
export function navCurrent(nodes: readonly NavNode[], url: string): string | undefined {
    let best: string | undefined;

    const visit = (list: readonly NavNode[]): void => {
        for (const node of list) {
            if ('section' in node) {
                visit(node.children);
            } else if (node.children?.length) {
                visit(node.children);
            } else if (typeof node.to === 'string' && node.to.startsWith('/') && isWithin(url, node.to)) {
                if (best === undefined || normalisePath(node.to).length > normalisePath(best).length) {
                    best = node.to;
                }
            }
        }
    };

    visit(nodes);

    return best;
}
