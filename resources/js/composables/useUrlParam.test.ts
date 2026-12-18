import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUrlParam } from './useUrlParam';

const state = { page: 'inertia' };
const replaceState = vi.fn();

function stubWindow(search: string, hash = '') {
    vi.stubGlobal('window', {
        location: { pathname: '/admin/robots', search, hash },
        history: { state, replaceState },
    });
}

describe('useUrlParam', () => {
    beforeEach(() => replaceState.mockReset());
    afterEach(() => vi.unstubAllGlobals());

    it('reads the key from the query', () => {
        stubWindow('?key=abc');

        expect(useUrlParam('key').value).toBe('abc');
    });

    it('is null when the key is missing', () => {
        stubWindow('?tab=b');

        expect(useUrlParam('key').value).toBeNull();
    });

    it('writes the key, keeps the other keys and passes the history state back unchanged', () => {
        stubWindow('?tab=b', '#x');
        const param = useUrlParam('key');

        param.value = 'x';

        expect(param.value).toBe('x');
        expect(replaceState).toHaveBeenCalledWith(state, '', '/admin/robots?tab=b&key=x#x');
    });

    it('removes only its own key for null', () => {
        stubWindow('?tab=b&key=abc');
        const param = useUrlParam('key');

        param.value = null;

        expect(param.value).toBeNull();
        expect(replaceState).toHaveBeenCalledWith(state, '', '/admin/robots?tab=b');
    });

    it('drops the query when the last key goes', () => {
        stubWindow('?key=abc');

        useUrlParam('key').value = null;

        expect(replaceState).toHaveBeenCalledWith(state, '', '/admin/robots');
    });
});
