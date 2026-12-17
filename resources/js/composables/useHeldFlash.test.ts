import { nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { useHeldFlash } from './useHeldFlash';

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
});
