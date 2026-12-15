/** The tab a `?tab=` query names; anything not in `tabs` gives `fallback`. */
export function tabFromQuery<T extends string>(search: string, tabs: readonly T[], fallback: T): T {
    const tab = new URLSearchParams(search).get('tab');

    return tabs.find((known) => known === tab) ?? fallback;
}

/** The query that reopens `tab`; the fallback tab needs none. */
export function tabQuery<T extends string>(tab: T, fallback: T): string {
    return tab === fallback ? '' : `?tab=${tab}`;
}

/**
 * `search` (a location's query string) with `tab` set, or removed for the fallback tab.
 * Every other key stays, so a page's own table state is not lost on a switch.
 */
export function withTab<T extends string>(search: string, tab: T, fallback: T): string {
    const params = new URLSearchParams(search);
    params.delete('tab');

    const wanted = new URLSearchParams(tabQuery(tab, fallback)).get('tab');
    if (wanted !== null) {
        params.set('tab', wanted);
    }

    const query = params.toString();

    return query === '' ? '' : `?${query}`;
}
