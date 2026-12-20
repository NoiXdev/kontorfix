import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { scrubFlash, useHeldFlash } from './useHeldFlash';

type ReplaceOptions = {
    url: string;
    preserveScroll: boolean;
    preserveState: boolean;
    props: (current: Record<string, unknown>) => Record<string, unknown>;
};

const { replace, on, fire } = vi.hoisted(() => {
    const handlers = new Map<string, Set<() => void>>();

    return {
        replace: vi.fn<(options: ReplaceOptions) => void>(),
        on: (type: string, handler: () => void) => {
            const set = handlers.get(type) ?? new Set<() => void>();
            set.add(handler);
            handlers.set(type, set);

            return () => set.delete(handler);
        },
        /** Fires a router event the way Inertia does: every handler, once. */
        fire: (type: string) => [...(handlers.get(type) ?? [])].forEach((handler) => handler()),
    };
});
vi.mock('@inertiajs/vue3', () => ({ router: { replace, on } }));

beforeEach(() => {
    replace.mockReset();
    // The browser's URL after `useUrlParam` stripped `?key=`; Inertia's page.url still has it.
    vi.stubGlobal('window', { location: { pathname: '/admin/robots', search: '?q=ci', hash: '#keys' } });
});

afterEach(() => vi.unstubAllGlobals());

/** The flash the scrub leaves behind, applied to a page that had `flash`. */
function scrubbed(flash: Record<string, unknown>): unknown {
    return replace.mock.calls[0][0].props({ name: 'x', flash }).flash;
}

describe('useHeldFlash', () => {
    it('holds the value that is there at the start', () => {
        const source = ref<string | null>('abc');
        expect(useHeldFlash(() => source.value).held.value).toBe('abc');
    });

    it('keeps the value when the source goes to null', async () => {
        const source = ref<string | null>('abc');
        const { held } = useHeldFlash(() => source.value);

        source.value = null;
        await nextTick();

        expect(held.value).toBe('abc');
    });

    it('replaces the value with a new one', async () => {
        const source = ref<string | null>('abc');
        const { held } = useHeldFlash(() => source.value);

        source.value = 'def';
        await nextTick();

        expect(held.value).toBe('def');
    });

    it('empties on clear and stays empty while the source is null', async () => {
        const source = ref<string | null>('abc');
        const { held, clear } = useHeldFlash(() => source.value);

        clear();
        expect(held.value).toBeNull();

        source.value = null;
        await nextTick();
        expect(held.value).toBeNull();
    });

    describe('scrub option', () => {
        it('scrubs the named keys after it holds a value', async () => {
            const source = ref<string | null>('tok');
            const { held } = useHeldFlash(() => source.value, { scrub: ['plainTextToken'] });

            await nextTick();
            await nextTick();

            expect(replace).toHaveBeenCalledOnce();
            expect(scrubbed({ plainTextToken: 'tok', success: 'ok' })).toEqual({ plainTextToken: null, success: 'ok' });

            source.value = null;
            await nextTick();
            expect(held.value).toBe('tok');
        });

        it('scrubs when the value arrives later', async () => {
            const source = ref<string | null>(null);
            useHeldFlash(() => source.value, { scrub: ['plainApiKey'] });
            await nextTick();
            expect(replace).not.toHaveBeenCalled();

            source.value = 'key';
            await nextTick();
            await nextTick();

            expect(scrubbed({ plainApiKey: 'key' })).toEqual({ plainApiKey: null });
        });

        it('scrubs every key of a pair', async () => {
            const source = ref<string | null>('s');
            useHeldFlash(() => source.value, { scrub: ['incomingWebhookSecret', 'incomingWebhookUrl'] });

            await nextTick();
            await nextTick();

            expect(replace).toHaveBeenCalledOnce();
            expect(scrubbed({ incomingWebhookSecret: 's', incomingWebhookUrl: 'u' })).toEqual({
                incomingWebhookSecret: null,
                incomingWebhookUrl: null,
            });
        });

        it('writes the browser URL, not the page URL, with scroll and state kept', async () => {
            // Inertia's page.url is still `/admin/robots?key=r1`; writing it back would undo the
            // strip and Back would reopen an empty issue dialog.
            useHeldFlash(() => 'tok', { scrub: ['apiKeyIssued'] });

            await nextTick();
            await nextTick();

            expect(replace).toHaveBeenCalledWith(
                expect.objectContaining({ url: '/admin/robots?q=ci#keys', preserveScroll: true, preserveState: true }),
            );
        });

        it('waits for the visit in flight to finish before it reads the URL', async () => {
            // The flash lands inside a server visit; the dialog's onSuccess strips `?key=` only
            // after the page is set, and Inertia fires `finish` after onSuccess.
            vi.stubGlobal('window', { location: { pathname: '/admin/robots', search: '?key=r1', hash: '' } });
            const source = ref<string | null>(null);
            useHeldFlash(() => source.value, { scrub: ['apiKeyIssued'] });
            fire('start');
            source.value = 'tok';

            await nextTick();
            await nextTick();
            expect(replace).not.toHaveBeenCalled();

            window.location.search = '';
            fire('finish');
            await nextTick();

            expect(replace).toHaveBeenCalledOnce();
            expect(replace).toHaveBeenCalledWith(expect.objectContaining({ url: '/admin/robots' }));
        });

        it('leaves the other props alone', async () => {
            useHeldFlash(() => 'tok', { scrub: ['plainTextToken'] });

            await nextTick();
            await nextTick();

            expect(replace.mock.calls[0][0].props({ name: 'x', flash: { plainTextToken: 'tok' } })).toEqual({
                name: 'x',
                flash: { plainTextToken: null },
            });
        });

        it('does not scrub without the option', async () => {
            const source = ref<string | null>('tok');
            useHeldFlash(() => source.value);

            await nextTick();
            await nextTick();

            expect(replace).not.toHaveBeenCalled();
        });

        it('lets two holders of one flash both keep it', async () => {
            const source = ref<string | null>(null);
            replace.mockImplementation(() => {
                source.value = null;
            });
            const a = useHeldFlash(() => source.value, { scrub: ['plainTextToken'] });
            const b = useHeldFlash(() => source.value, { scrub: ['plainTextToken'] });

            source.value = 'tok';
            await nextTick();
            await nextTick();
            await nextTick();

            expect(source.value).toBeNull();
            expect(a.held.value).toBe('tok');
            expect(b.held.value).toBe('tok');
        });
    });
});

describe('scrubFlash without a window', () => {
    it('returns at once and writes no history entry', async () => {
        vi.stubGlobal('window', undefined);
        replace.mockClear();

        await expect(scrubFlash(['plainTextToken'])).resolves.toBeUndefined();
        expect(replace).not.toHaveBeenCalled();
    });
});
