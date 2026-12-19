import { effectScope, nextTick, reactive } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmDeadline, useConfirmFreshness } from './useConfirmFreshness';

const visit = vi.hoisted(() => vi.fn());
const holder = vi.hoisted(() => ({ page: null as unknown as { props: { auth: { confirmSecondsLeft: number } } } }));
vi.mock('@inertiajs/vue3', () => ({ router: { visit }, usePage: () => holder.page }));

function mount() {
    const scope = effectScope();
    const result = scope.run(() => useConfirmFreshness())!;
    return { ...result, scope };
}

beforeEach(() => {
    holder.page = reactive({ props: { auth: { confirmSecondsLeft: 120 } } });
    vi.useFakeTimers();
    visit.mockReset();
    vi.stubGlobal('route', (name: string, params: { return: string }) => `/${name}?return=${encodeURIComponent(params.return)}`);
    vi.stubGlobal('window', { location: { pathname: '/c/acme/registries/5', search: '?tab=tokens' } });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('confirmDeadline', () => {
    it('leaves a margin before the server would refuse', () => {
        expect(confirmDeadline(900, 1_000, 60_000)).toBe(841_000);
    });

    it('is already past when less than the margin is left', () => {
        expect(confirmDeadline(30, 0)).toBe(-30_000);
    });
});

describe('useConfirmFreshness', () => {
    it('turns stale at the deadline without a reload', () => {
        const { fresh } = mount();
        expect(fresh.value).toBe(true);
        vi.advanceTimersByTime(59_000);
        expect(fresh.value).toBe(true);
        vi.advanceTimersByTime(2_000);
        expect(fresh.value).toBe(false);
    });

    it('is stale at once when never confirmed', () => {
        holder.page.props.auth.confirmSecondsLeft = 0;
        expect(mount().fresh.value).toBe(false);
    });

    it('turns fresh again when the prop is refreshed', async () => {
        const { fresh } = mount();
        vi.advanceTimersByTime(61_000);
        expect(fresh.value).toBe(false);
        holder.page.props.auth.confirmSecondsLeft = 900;
        await nextTick();
        expect(fresh.value).toBe(true);
    });

    it('stops its timer with the scope', () => {
        const { fresh, scope } = mount();
        scope.stop();
        vi.advanceTimersByTime(120_000);
        expect(fresh.value).toBe(true);
    });

    it('sends the user to confirm with the current path and query', () => {
        mount().confirmFirst();
        expect(visit).toHaveBeenCalledWith('/password.confirm?return=%2Fc%2Facme%2Fregistries%2F5%3Ftab%3Dtokens');
    });

    it('returns to a given target instead', () => {
        mount().confirmFirst('/admin/robots?key=r1');
        expect(visit).toHaveBeenCalledWith('/password.confirm?return=%2Fadmin%2Frobots%3Fkey%3Dr1');
    });
});
