import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postJson, type JsonPostResult } from './previewTransport';
import { useSettingsProbe } from './useSettingsProbe';

vi.mock('./previewTransport', () => ({ postJson: vi.fn() }));

const mockedPost = vi.mocked(postJson);

/** A pending request whose answer the test controls. */
function pending(): { resolve: (result: JsonPostResult) => void } {
    let resolve!: (result: JsonPostResult) => void;
    mockedPost.mockReturnValueOnce(new Promise<JsonPostResult>((res) => (resolve = res)));

    return { resolve };
}

beforeEach(() => mockedPost.mockReset());

describe('useSettingsProbe', () => {
    it('is running while the request is out, then sets the outcome', async () => {
        const request = pending();
        const probe = useSettingsProbe('Fehlgeschlagen');

        const done = probe.run('/test', { a: 1 });
        expect(probe.running.value).toBe(true);
        expect(mockedPost).toHaveBeenCalledWith('/test', { a: 1 });

        request.resolve({ kind: 'ok', data: { ok: true, message: 'Fertig.' } });
        await done;

        expect(probe.running.value).toBe(false);
        expect(probe.outcome.value).toMatchObject({ tone: 'success', title: 'Fertig.' });
    });

    it('drops the answer of a request that was cleared while pending', async () => {
        const request = pending();
        const probe = useSettingsProbe('Fehlgeschlagen');

        const done = probe.run('/test', {});
        probe.clear();
        expect(probe.running.value).toBe(true);

        request.resolve({ kind: 'ok', data: { ok: true, message: 'Fertig.' } });
        await done;

        expect(probe.outcome.value).toBeNull();
        expect(probe.running.value).toBe(false);
    });

    it('empties an existing outcome on clear', async () => {
        mockedPost.mockResolvedValueOnce({ kind: 'failed' });
        const probe = useSettingsProbe('Fehlgeschlagen');

        await probe.run('/test', {});
        expect(probe.outcome.value?.title).toBe('Fehlgeschlagen');

        probe.clear();
        expect(probe.outcome.value).toBeNull();
    });

    it('empties the previous outcome when a new run starts', async () => {
        mockedPost.mockResolvedValueOnce({ kind: 'failed' });
        const probe = useSettingsProbe('Fehlgeschlagen');
        await probe.run('/test', {});
        expect(probe.outcome.value).not.toBeNull();

        const request = pending();
        const done = probe.run('/test', {});
        expect(probe.outcome.value).toBeNull();

        request.resolve({ kind: 'ok', data: { ok: true, message: 'Fertig.' } });
        await done;
        expect(probe.outcome.value?.title).toBe('Fertig.');
    });

    it('sends nothing for a second run while one is pending', async () => {
        const request = pending();
        const probe = useSettingsProbe('Fehlgeschlagen');

        const first = probe.run('/test', {});
        await probe.run('/test', {});
        expect(mockedPost).toHaveBeenCalledTimes(1);

        request.resolve({ kind: 'failed' });
        await first;
    });
});
