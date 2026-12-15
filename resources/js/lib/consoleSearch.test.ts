import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchSearch, hitDestination, searchSections, type SearchResults } from './consoleSearch';

const pkg = { id: 'p1', name: 'acme/tool', type: 'composer' as const };
const reg = { id: 'r1', name: 'Main', slug: 'main', url_path: '/acme/main' };
const cust = { id: 'c1', name: 'Acme', is_operator: false };

describe('searchSections', () => {
    it('leaves out empty sections', () => {
        expect(searchSections({ packages: [], registries: [], customers: [] })).toEqual([]);
    });

    it('orders packages, registries, customers', () => {
        const s = searchSections({ packages: [pkg], registries: [reg], customers: [cust] });
        expect(s.map((x) => x.heading)).toEqual(['Pakete', 'Registries', 'Kunden']);
    });

    it('keys each row by what it opens', () => {
        const s = searchSections({ packages: [pkg], registries: [reg], customers: [cust] });
        expect(s.map((x) => x.rows[0].opens)).toEqual(['package:p1', 'registry:r1', 'customer:c1']);
    });

    it('carries the extra info the old palette showed', () => {
        const s = searchSections({ packages: [pkg], registries: [reg], customers: [{ ...cust, is_operator: true }] });
        expect(s[0].rows[0].trailing).toBe('composer');
        expect(s[1].rows[0].secondary).toBe('/acme/main');
        expect(s[2].rows[0].trailing).toBe('Betreiber');
        expect(searchSections({ packages: [], registries: [], customers: [cust] })[0].rows[0].trailing).toBe('Kunde');
    });
});

describe('hitDestination', () => {
    it('opens a registry by id on the group page, not by its url path', () => {
        expect(hitDestination('registry:abc')).toEqual({ name: 'admin.groups.show', id: 'abc' });
    });

    it('opens packages and customers', () => {
        expect(hitDestination('package:1')).toEqual({ name: 'admin.packages.show', id: '1' });
        expect(hitDestination('customer:2')).toEqual({ name: 'admin.organizations.show', id: '2' });
    });

    it('opens nothing for an unknown row', () => {
        expect(hitDestination('nope')).toBeNull();
        expect(hitDestination('other:1')).toBeNull();
    });
});

describe('fetchSearch', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('sends the query with the XSRF header and returns the results', async () => {
        const body: SearchResults = { packages: [pkg], registries: [], customers: [] };
        const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => body });
        vi.stubGlobal('fetch', fetchMock);
        vi.stubGlobal('document', { cookie: 'a=b; XSRF-TOKEN=tok%3D' });
        const signal = new AbortController().signal;

        await expect(fetchSearch('/admin/search', 'a b', signal)).resolves.toEqual(body);
        expect(fetchMock).toHaveBeenCalledWith('/admin/search?q=a%20b', {
            headers: { Accept: 'application/json', 'X-XSRF-TOKEN': 'tok=' },
            credentials: 'same-origin',
            signal,
        });
    });

    it('throws on a non-OK response', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
        vi.stubGlobal('document', { cookie: '' });
        await expect(fetchSearch('/admin/search', 'x')).rejects.toThrow();
    });
});
