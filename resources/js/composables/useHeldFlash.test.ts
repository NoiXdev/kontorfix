import { nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useHeldFlash } from './useHeldFlash';

const replaceProp = vi.hoisted(() => vi.fn());
vi.mock('@inertiajs/vue3', () => ({ router: { replaceProp } }));

beforeEach(() => replaceProp.mockReset());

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

            expect(replaceProp).toHaveBeenCalledWith('flash.plainTextToken', null);

            source.value = null;
            await nextTick();
            expect(held.value).toBe('tok');
        });

        it('scrubs when the value arrives later', async () => {
            const source = ref<string | null>(null);
            useHeldFlash(() => source.value, { scrub: ['plainApiKey'] });
            await nextTick();
            expect(replaceProp).not.toHaveBeenCalled();

            source.value = 'key';
            await nextTick();
            await nextTick();

            expect(replaceProp).toHaveBeenCalledWith('flash.plainApiKey', null);
        });

        it('scrubs every key of a pair', async () => {
            const source = ref<string | null>('s');
            useHeldFlash(() => source.value, { scrub: ['incomingWebhookSecret', 'incomingWebhookUrl'] });

            await nextTick();
            await nextTick();

            expect(replaceProp).toHaveBeenCalledTimes(2);
            expect(replaceProp).toHaveBeenCalledWith('flash.incomingWebhookSecret', null);
            expect(replaceProp).toHaveBeenCalledWith('flash.incomingWebhookUrl', null);
        });

        it('does not scrub without the option', async () => {
            const source = ref<string | null>('tok');
            useHeldFlash(() => source.value);

            await nextTick();
            await nextTick();

            expect(replaceProp).not.toHaveBeenCalled();
        });

        it('lets two holders of one flash both keep it', async () => {
            const source = ref<string | null>(null);
            replaceProp.mockImplementation(() => {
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
