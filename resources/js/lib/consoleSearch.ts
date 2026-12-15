import type { ResultSection } from '@noix-dev/brix-vue';
import { Boxes, Building2, Package } from 'lucide-vue-next';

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
