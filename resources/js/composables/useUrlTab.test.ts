import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { useUrlTab } from './useUrlTab';

const state = { page: 'inertia' };
const replaceState = vi.fn();

function stubWindow(search: string, hash = '') {
    vi.stubGlobal('window', {
        location: { pathname: '/admin/packages/1', search, hash },
        history: { state, replaceState },
    });
}

describe('useUrlTab', () => {
    beforeEach(() => replaceState.mockReset());
    afterEach(() => vi.unstubAllGlobals());

    it('reads the initial tab from the query', () => {
        stubWindow('?tab=b');

        expect(useUrlTab(() => ['a', 'b'] as const, 'a').value).toBe('b');
    });

    it('writes the tab with the old history state and keeps other keys and the hash', () => {
        stubWindow('?pkg_sort=name', '#x');
        const tab = useUrlTab(() => ['a', 'b'] as const, 'a');

        tab.value = 'b';

        expect(tab.value).toBe('b');
        expect(replaceState).toHaveBeenCalledWith(state, '', '/admin/packages/1?pkg_sort=name&tab=b#x');
    });

    it('drops the query for the fallback tab', () => {
        stubWindow('?tab=b');
        const tab = useUrlTab(() => ['a', 'b'] as const, 'a');

        tab.value = 'a';

        expect(replaceState).toHaveBeenCalledWith(state, '', '/admin/packages/1');
    });

    it('falls back when the tab is missing from tabs()', () => {
        stubWindow('?tab=b');
        const visible = ref<readonly string[]>(['a', 'b']);
        const tab = useUrlTab(() => visible.value, 'a');
        expect(tab.value).toBe('b');

        visible.value = ['a'];

        expect(tab.value).toBe('a');
    });

    it('opens on the fallback when the query names a hidden tab', () => {
        stubWindow('?tab=verwaltung');

        expect(useUrlTab(() => ['a', 'b'] as const, 'a').value).toBe('a');
    });
});
