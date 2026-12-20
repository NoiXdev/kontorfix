import type { BreadcrumbItemType } from '@/types';
import type { BreadcrumbItem } from '@noix-dev/brix-vue';

// Pages build their crumbs with `route(...)`, which gives absolute URLs. brix hands an address
// with a scheme to a plain anchor, so an address on our own origin is cut to its path (with query
// and fragment) to stay an Inertia visit. Another origin is left as it is.
function inApp(href: string, origin: string): string {
    if (origin === '' || !href.startsWith(origin)) {
        return href;
    }
    const rest = href.slice(origin.length);
    if (rest === '') {
        return '/';
    }

    return /^[/?#]/.test(rest) ? (rest.startsWith('/') ? rest : `/${rest}`) : href;
}

// `@routes` emits `const Ziggy = {…}`: a top-level lexical binding, not a property of `globalThis`.
// Read it the way ziggy-js does, so a page without it (or without a window) still works.
declare const Ziggy: { url?: string } | undefined;

/** The application's own origin: Ziggy's `url`, else the window's, else nothing (no window). */
export function appBase(): string {
    const url = typeof Ziggy !== 'undefined' ? Ziggy?.url : undefined;
    if (url) {
        try {
            return new URL(url).origin;
        } catch {
            // fall through to the window
        }
    }

    return typeof window === 'undefined' ? '' : window.location.origin;
}

/**
 * The pages' breadcrumbs (`{ title, href }`) as brix `Breadcrumbs` items. The last one is the
 * page you are on, so it carries no link. `origin` is the application's own (`appBase()`).
 */
export function toBreadcrumbs(items: readonly BreadcrumbItemType[], origin = ''): BreadcrumbItem[] {
    return items.map((item, index) => (index === items.length - 1 ? { label: item.title } : { label: item.title, to: inApp(item.href, origin) }));
}
