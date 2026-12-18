import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLicencePreview } from './useLicencePreview';

const PREVIEW = { affected: 3 };
const URL_ = '/admin/organizations/1/licences/preview';

function answer(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Lets the pending promise chain run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('useLicencePreview', () => {
    beforeEach(() => {
        vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=tok%3D' });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('stores a 200 body and sends the CSRF token', async () => {
        const fetchMock = vi.fn().mockResolvedValue(answer(200, PREVIEW));
        vi.stubGlobal('fetch', fetchMock);
        const { preview, request } = useLicencePreview();

        request(URL_, { package_id: 'p' });
        await settle();

        expect(preview.value).toEqual(PREVIEW);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(URL_);
        expect(init.headers['X-XSRF-TOKEN']).toBe('tok=');
        expect(JSON.parse(init.body)).toEqual({ package_id: 'p' });
    });

    it('clears the preview when a new request goes out', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(answer(200, PREVIEW)).mockReturnValue(new Promise(() => {})));
        const { preview, request } = useLicencePreview();
        request(URL_, {});
        await settle();
        expect(preview.value).not.toBeNull();

        request(URL_, {});

        expect(preview.value).toBeNull();
    });

    it('aborts the previous request and ignores its late answer', async () => {
        const signals: AbortSignal[] = [];
        const resolvers: Array<(r: Response) => void> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn((_url: string, init: RequestInit) => {
                signals.push(init.signal as AbortSignal);
                return new Promise<Response>((resolve) => resolvers.push(resolve));
            }),
        );
        const { preview, request } = useLicencePreview();

        request(URL_, { n: 1 });
        request(URL_, { n: 2 });
        expect(signals[0].aborted).toBe(true);
        expect(signals[1].aborted).toBe(false);

        resolvers[1](answer(200, { affected: 2 }));
        await settle();
        resolvers[0](answer(200, { affected: 1 }));
        await settle();

        expect(preview.value).toEqual({ affected: 2 });
    });

    it('cancel aborts the request and leaves nothing', async () => {
        const signals: AbortSignal[] = [];
        vi.stubGlobal(
            'fetch',
            vi.fn((_url: string, init: RequestInit) => {
                signals.push(init.signal as AbortSignal);
                return new Promise<Response>(() => {});
            }),
        );
        const { preview, cancel, request } = useLicencePreview();

        request(URL_, {});
        cancel();

        expect(signals[0].aborted).toBe(true);
        expect(preview.value).toBeNull();
    });

    it.each([500, 429, 422])('leaves null for a %i', async (status) => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(status, { message: 'no' })));
        const { preview, request } = useLicencePreview();

        request(URL_, {});
        await settle();

        expect(preview.value).toBeNull();
    });

    it('leaves null for a rejected fetch', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
        const { preview, request } = useLicencePreview();

        request(URL_, {});
        await settle();

        expect(preview.value).toBeNull();
    });
});
