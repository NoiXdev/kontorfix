import { describe, expect, it } from 'vitest';
import { tabFromQuery, tabQuery, withTab } from './urlTabs';

const TABS = ['a', 'b', 'c'] as const;

describe('tabFromQuery', () => {
    it('reads a known tab', () => {
        expect(tabFromQuery('?tab=b', TABS, 'a')).toBe('b');
    });

    it('falls back for an unknown or missing tab', () => {
        expect(tabFromQuery('?tab=foo', TABS, 'a')).toBe('a');
        expect(tabFromQuery('', TABS, 'a')).toBe('a');
    });
});

describe('tabQuery', () => {
    it('is empty for the fallback and names any other tab', () => {
        expect(tabQuery('a', 'a')).toBe('');
        expect(tabQuery('b', 'a')).toBe('?tab=b');
    });
});

describe('withTab', () => {
    it('removes the tab for the fallback and keeps other keys', () => {
        expect(withTab('?pkg_sort=name&tab=b', 'a', 'a')).toBe('?pkg_sort=name');
    });

    it('sets the tab and keeps other keys', () => {
        expect(withTab('?pkg_sort=name', 'b', 'a')).toBe('?pkg_sort=name&tab=b');
        expect(withTab('?tab=c&x=1', 'b', 'a')).toBe('?x=1&tab=b');
    });

    it('is empty when nothing is left', () => {
        expect(withTab('?tab=b', 'a', 'a')).toBe('');
    });
});
