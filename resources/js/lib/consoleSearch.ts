import type { ResultSection } from '@noix-dev/brix-vue';
import { Boxes, Building2, Package } from 'lucide-vue-next';

// The search window's placeholder: it names the three sections the search returns, as the old palette hint did.
export const CONSOLE_SEARCH_PLACEHOLDER = 'Pakete, Registries, Kunden suchen…';

export interface PackageHit {
    id: string;
    name: string;
    type: 'composer' | 'npm';
}

export interface RegistryHit {
    id: string;
    name: string;
    slug: string;
    // The registry's path, supplied by the search endpoint from RegistryUrl. Rebuilding it
    // from `slug` here would drop the organization segment and render a URL that 404s.
    url_path: string;
}

export interface CustomerHit {
    id: string;
    name: string;
    is_operator: boolean;
}

export interface SearchResults {
    packages: PackageHit[];
    registries: RegistryHit[];
    customers: CustomerHit[];
}

// Packages → registries → customers; sections without hits are left out.
export function searchSections(results: SearchResults): ResultSection[] {
    const sections: ResultSection[] = [
        {
            key: 'packages',
            heading: 'Pakete',
            rows: results.packages.map((hit) => ({
                id: `package-${hit.id}`,
                label: hit.name,
                opens: `package:${hit.id}`,
                leading: { kind: 'icon', icon: Package },
                trailing: hit.type,
            })),
        },
        {
            key: 'registries',
            heading: 'Registries',
            rows: results.registries.map((hit) => ({
                id: `registry-${hit.id}`,
                label: hit.name,
                secondary: hit.url_path,
                opens: `registry:${hit.id}`,
                leading: { kind: 'icon', icon: Boxes },
            })),
        },
        {
            key: 'customers',
            heading: 'Kunden',
            rows: results.customers.map((hit) => ({
                id: `customer-${hit.id}`,
                label: hit.name,
                opens: `customer:${hit.id}`,
                leading: { kind: 'icon', icon: Building2 },
                trailing: hit.is_operator ? 'Betreiber' : 'Kunde',
            })),
        },
    ];

    return sections.filter((section) => section.rows.length > 0);
}

// The route to visit for a chosen row. The caller resolves `name` with `route()`; a registry opens
// on its group page by id, never by its url path.
export function hitDestination(opens: string): { name: 'admin.packages.show' | 'admin.groups.show' | 'admin.organizations.show'; id: string } | null {
    const separator = opens.indexOf(':');
    const kind = opens.slice(0, separator);
    const id = opens.slice(separator + 1);
    if (separator < 0 || id === '') {
        return null;
    }

    switch (kind) {
        case 'package':
            return { name: 'admin.packages.show', id };
        case 'registry':
            return { name: 'admin.groups.show', id };
        case 'customer':
            return { name: 'admin.organizations.show', id };
        default:
            return null;
    }
}

// Laravel expects the decrypted CSRF token as an X-XSRF-TOKEN header
// (analogous to PackagePicker.vue and lib/passkeys.ts).
function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export async function fetchSearch(url: string, query: string, signal?: AbortSignal): Promise<SearchResults> {
    const response = await fetch(`${url}?q=${encodeURIComponent(query)}`, {
        headers: {
            Accept: 'application/json',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        credentials: 'same-origin',
        signal,
    });

    if (!response.ok) {
        throw new Error(`Search failed with status ${response.status}`);
    }

    return (await response.json()) as SearchResults;
}

// What the search window draws while a query runs. The caller hands in a reactive object.
export interface SearchState {
    sections: ResultSection[];
    pending: boolean;
    failed: boolean;
}

export type SearchFetcher = (query: string, signal: AbortSignal) => Promise<SearchResults>;

export interface SearchRunner {
    // Runs `query`, aborting the one before it; '' clears the rows without a request.
    run(query: string): Promise<void>;
    // Runs the last query again (the window's "Try again").
    retry(): Promise<void>;
    // Aborts what runs and clears the state, for a closed window or an unmounted shell.
    reset(): void;
}

// One request at a time: a newer query aborts the older one. An aborted request (or one that
// resolves after it was superseded) touches nothing, so it neither flips `failed` nor clears the
// newer request's `pending`; only a real failure of the request still running sets `failed`.
export function createSearchRunner(fetcher: SearchFetcher, state: SearchState): SearchRunner {
    let running: AbortController | undefined;
    let last = '';

    function stop(): void {
        running?.abort();
        running = undefined;
    }

    async function run(query: string): Promise<void> {
        stop();
        last = query;

        if (query === '') {
            state.sections = [];
            state.pending = false;
            state.failed = false;
            return;
        }

        const controller = new AbortController();
        running = controller;
        state.pending = true;

        try {
            const results = await fetcher(query, controller.signal);
            if (running !== controller) {
                return;
            }
            state.sections = searchSections(results);
            state.failed = false;
        } catch {
            if (controller.signal.aborted || running !== controller) {
                return;
            }
            state.sections = [];
            state.failed = true;
        } finally {
            if (running === controller) {
                running = undefined;
                state.pending = false;
            }
        }
    }

    return {
        run,
        retry: () => run(last),
        reset() {
            stop();
            last = '';
            state.sections = [];
            state.pending = false;
            state.failed = false;
        },
    };
}

// ⌘K on macOS, Ctrl+K elsewhere; a held key does not toggle the window again and again. `key` is
// optional because Chrome's autofill dispatches a keydown without one.
export function isSearchShortcut(event: { key?: string; metaKey: boolean; ctrlKey: boolean; repeat: boolean }): boolean {
    return event.key?.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.repeat;
}

// The keycaps the search trigger shows for the platform's modifier.
export function searchShortcutKeys(platform: string): string[] {
    return /Mac|iPhone|iPad/.test(platform) ? ['⌘', 'K'] : ['Ctrl', 'K'];
}
