import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    CONSOLE_SEARCH_PLACEHOLDER,
    createSearchRunner,
    fetchSearch,
    hitDestination,
    isSearchShortcut,
    searchSections,
    searchShortcutKeys,
    type SearchResults,
    type SearchState,
} from './consoleSearch';

const pkg = { id: 'p1', name: 'acme/tool', type: 'composer' as const };
const reg = { id: 'r1', name: 'Main', slug: 'main', url_path: '/acme/main' };
const cust = { id: 'c1', name: 'Acme', is_operator: false };

describe('CONSOLE_SEARCH_PLACEHOLDER (G1-14)', () => {
    it('names what the search finds, in the old palette hint', () => {
        expect(CONSOLE_SEARCH_PLACEHOLDER).toBe('Pakete, Registries, Kunden suchen\u2026');
    });

    it('names each section heading the search returns', () => {
        expect(CONSOLE_SEARCH_PLACEHOLDER).toContain('Pakete');
        expect(CONSOLE_SEARCH_PLACEHOLDER).toContain('Registries');
        expect(CONSOLE_SEARCH_PLACEHOLDER).toContain('Kunden');
    });

    it('is handed to the result window through a LabelScope in ConsoleSearch.vue', () => {
        const source = readFileSync('resources/js/components/kontorfix/ConsoleSearch.vue', 'utf8');
        expect(source).toMatch(/<LabelScope[^>]*:labels="\{ resultWindowPlaceholder: CONSOLE_SEARCH_PLACEHOLDER \}"/);
    });
});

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

// A fetcher whose answers the test settles by hand, rejecting with an AbortError on abort the way
// `fetch` does.
function controlledFetcher() {
    const calls: { query: string; signal: AbortSignal; resolve: (r: SearchResults) => void; reject: (e: unknown) => void }[] = [];
    const fetcher = (query: string, signal: AbortSignal) =>
        new Promise<SearchResults>((resolve, reject) => {
            calls.push({ query, signal, resolve, reject });
            signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        });
    return { calls, fetcher };
}

const freshState = (): SearchState => ({ sections: [], pending: false, failed: false });
const hits: SearchResults = { packages: [pkg], registries: [], customers: [] };

describe('createSearchRunner', () => {
    it('sets pending while a query runs and the sections when it answers', async () => {
        const { calls, fetcher } = controlledFetcher();
        const state = freshState();
        const runner = createSearchRunner(fetcher, state);

        const done = runner.run('acme');
        expect(state.pending).toBe(true);
        calls[0].resolve(hits);
        await done;

        expect(state).toEqual({ sections: searchSections(hits), pending: false, failed: false });
    });

    it('aborts the previous request; its AbortError neither fails nor clears the newer pending', async () => {
        const { calls, fetcher } = controlledFetcher();
        const state = freshState();
        const runner = createSearchRunner(fetcher, state);

        const first = runner.run('ac');
        const second = runner.run('acme');
        await first;

        expect(calls[0].signal.aborted).toBe(true);
        expect(state.failed).toBe(false);
        expect(state.pending).toBe(true);

        calls[1].resolve(hits);
        await second;
        expect(state).toEqual({ sections: searchSections(hits), pending: false, failed: false });
    });

    it('ignores an answer that arrives after it was superseded', async () => {
        const state = freshState();
        const answers: ((r: SearchResults) => void)[] = [];
        // A fetcher that does not honour the signal.
        const runner = createSearchRunner(() => new Promise<SearchResults>((resolve) => answers.push(resolve)), state);

        const first = runner.run('ac');
        const second = runner.run('acme');
        answers[0]({ packages: [], registries: [], customers: [{ id: 'x', name: 'Old', is_operator: true }] });
        await first;
        expect(state.sections).toEqual([]);
        expect(state.pending).toBe(true);

        answers[1](hits);
        await second;
        expect(state.sections).toEqual(searchSections(hits));
    });

    it('marks a thrown request as failed, and a retry runs the same query again', async () => {
        const { calls, fetcher } = controlledFetcher();
        const state = freshState();
        const runner = createSearchRunner(fetcher, state);

        const done = runner.run('acme');
        calls[0].reject(new Error('Search failed with status 500'));
        await done;
        expect(state).toEqual({ sections: [], pending: false, failed: true });

        const again = runner.retry();
        expect(calls[1].query).toBe('acme');
        calls[1].resolve(hits);
        await again;
        expect(state.failed).toBe(false);
    });

    it('clears the rows for an empty query without a request', async () => {
        const { calls, fetcher } = controlledFetcher();
        const state: SearchState = { sections: searchSections(hits), pending: false, failed: true };
        await createSearchRunner(fetcher, state).run('');

        expect(calls).toHaveLength(0);
        expect(state).toEqual({ sections: [], pending: false, failed: false });
    });

    it('reset aborts what runs and clears the state', async () => {
        const { calls, fetcher } = controlledFetcher();
        const state = freshState();
        const runner = createSearchRunner(fetcher, state);

        const done = runner.run('acme');
        runner.reset();
        await done;

        expect(calls[0].signal.aborted).toBe(true);
        expect(state).toEqual({ sections: [], pending: false, failed: false });
    });
});

describe('isSearchShortcut', () => {
    const key = (over: Partial<KeyboardEvent>) => ({ key: 'k', metaKey: false, ctrlKey: false, repeat: false, ...over });

    it('takes Cmd+K and Ctrl+K, in either case', () => {
        expect(isSearchShortcut(key({ metaKey: true }))).toBe(true);
        expect(isSearchShortcut(key({ ctrlKey: true, key: 'K' }))).toBe(true);
    });

    it('ignores a plain K, another key and a held key', () => {
        expect(isSearchShortcut(key({}))).toBe(false);
        expect(isSearchShortcut(key({ metaKey: true, key: 'j' }))).toBe(false);
        expect(isSearchShortcut(key({ metaKey: true, repeat: true }))).toBe(false);
    });

    it('ignores a keydown without a key, as Chrome autofill sends', () => {
        expect(isSearchShortcut({ metaKey: true, ctrlKey: false, repeat: false })).toBe(false);
        expect(isSearchShortcut({ key: undefined, metaKey: false, ctrlKey: true, repeat: false })).toBe(false);
    });
});

describe('searchShortcutKeys', () => {
    it('shows the command key on Apple platforms and Ctrl elsewhere', () => {
        expect(searchShortcutKeys('MacIntel')).toEqual(['⌘', 'K']);
        expect(searchShortcutKeys('Win32')).toEqual(['Ctrl', 'K']);
    });
});
