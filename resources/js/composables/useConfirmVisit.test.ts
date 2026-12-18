import { describe, expect, it, vi } from 'vitest';
import { type ConfirmVisitCallbacks, useConfirmVisit } from './useConfirmVisit';

const FAILED = 'Das hat nicht geklappt.';

/** Runs `submit` and hands back the callbacks the page would pass to the router. */
function submitted(visit: ReturnType<typeof useConfirmVisit>): ConfirmVisitCallbacks {
    let callbacks: ConfirmVisitCallbacks | null = null;
    visit.submit((c) => (callbacks = c));
    expect(callbacks, 'submit never sent the request').not.toBeNull();
    return callbacks as unknown as ConfirmVisitCallbacks;
}

describe('useConfirmVisit', () => {
    it('is busy from the moment the request goes out until it finishes', () => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });
        const send = vi.fn((c: ConfirmVisitCallbacks) => {
            // Busy before the router gets the call, so a second click cannot post twice.
            expect(visit.busy.value).toBe(true);
            return c;
        });

        visit.submit(send);
        expect(visit.busy.value).toBe(true);

        send.mock.calls[0][0].onFinish();
        expect(visit.busy.value).toBe(false);
    });

    it('sends nothing while a request is still running', () => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });
        const send = vi.fn();

        visit.submit(send);
        visit.submit(send);

        expect(send).toHaveBeenCalledTimes(1);
    });

    it('keeps the scroll position and clears an earlier failure when it sends again', () => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });
        visit.error.value = FAILED;

        const callbacks = submitted(visit);

        expect(callbacks.preserveScroll).toBe(true);
        expect(visit.error.value).toBeNull();
    });

    it('hands a success to the caller', () => {
        const onSuccess = vi.fn();
        const visit = useConfirmVisit({ failed: FAILED, onSuccess });

        submitted(visit).onSuccess();

        expect(onSuccess).toHaveBeenCalledOnce();
        expect(visit.error.value).toBeNull();
    });

    it.each([403, 404, 409, 419, 429, 500, 503])('says the failure sentence for a %i and keeps the dialog open', (status) => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });

        // `false` tells Inertia not to show its own error page over the dialog.
        expect(submitted(visit).onHttpException({ status })).toBe(false);
        expect(visit.error.value).toBe(FAILED);
    });

    it('says a status of its own where the caller maps one', () => {
        const visit = useConfirmVisit({ failed: FAILED, statusSentences: { 409: 'Die Standard-Policy bleibt.' }, onSuccess: vi.fn() });

        const callbacks = submitted(visit);
        expect(callbacks.onHttpException({ status: 409 })).toBe(false);
        expect(visit.error.value).toBe('Die Standard-Policy bleibt.');

        callbacks.onHttpException({ status: 500 });
        expect(visit.error.value).toBe(FAILED);
    });

    it('says the failure sentence on a lost connection and keeps the dialog open', () => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });

        expect(submitted(visit).onNetworkError()).toBe(false);
        expect(visit.error.value).toBe(FAILED);
    });

    it('says the failure sentence when the answer carries errors', () => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });

        submitted(visit).onError({ field: 'x' });

        expect(visit.error.value).toBe(FAILED);
    });

    it('refuses a dismissal while busy and passes every other change on', () => {
        const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });
        const setOpen = vi.fn();

        visit.guardOpen(false, setOpen);
        visit.guardOpen(true, setOpen);
        expect(setOpen.mock.calls).toEqual([[false], [true]]);

        setOpen.mockClear();
        visit.submit(vi.fn());
        visit.guardOpen(false, setOpen);
        expect(setOpen).not.toHaveBeenCalled();
    });

    describe('errorKeys', () => {
        it('puts the first message under a named key into the dialog', () => {
            const visit = useConfirmVisit({ failed: FAILED, errorKeys: ['organization'], onSuccess: vi.fn() });

            submitted(visit).onError({ organization: 'Diese Organisation hat noch Mitglieder.' });

            expect(visit.error.value).toBe('Diese Organisation hat noch Mitglieder.');
        });

        it('says the failure sentence for an error under another key', () => {
            const visit = useConfirmVisit({ failed: FAILED, errorKeys: ['organization'], onSuccess: vi.fn() });

            submitted(visit).onError({ other: 'Etwas anderes.' });

            expect(visit.error.value).toBe(FAILED);
        });

        it('says the failure sentence for an error bag when no keys are named', () => {
            const visit = useConfirmVisit({ failed: FAILED, onSuccess: vi.fn() });

            submitted(visit).onError({ organization: 'X' });

            expect(visit.error.value).toBe(FAILED);
        });
    });
});
