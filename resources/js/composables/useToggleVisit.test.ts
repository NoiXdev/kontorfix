import { describe, expect, it, vi } from 'vitest';
import { type ToggleVisitCallbacks, useToggleVisit } from './useToggleVisit';

const FAILED = 'Das hat nicht geklappt.';

describe('useToggleVisit', () => {
    it('keeps the id pending while the request runs and clears it on finish', () => {
        const visit = useToggleVisit(FAILED, vi.fn());
        const send = vi.fn();

        visit.toggle('a', send);
        expect(visit.pending.value.has('a')).toBe(true);

        send.mock.calls[0][0].onFinish();
        expect(visit.pending.value.has('a')).toBe(false);
    });

    it('keeps the scroll position and the page state', () => {
        const visit = useToggleVisit(FAILED, vi.fn());
        const send = vi.fn();

        visit.toggle('a', send);

        const callbacks: ToggleVisitCallbacks = send.mock.calls[0][0];
        expect(callbacks.preserveScroll).toBe(true);
        expect(callbacks.preserveState).toBe(true);
    });

    it('tells the failure sentence on an error, an HTTP 500 and a lost connection', () => {
        const notify = vi.fn();
        const visit = useToggleVisit(FAILED, notify);
        const send = vi.fn();
        visit.toggle('a', send);
        const callbacks: ToggleVisitCallbacks = send.mock.calls[0][0];

        callbacks.onError();
        expect(callbacks.onHttpException({ status: 500 })).toBe(false);
        expect(callbacks.onNetworkError()).toBe(false);

        expect(notify).toHaveBeenCalledTimes(3);
        expect(notify).toHaveBeenCalledWith(FAILED);
    });

    it('sends nothing for an id that is still pending', () => {
        const visit = useToggleVisit(FAILED, vi.fn());
        const send = vi.fn();

        visit.toggle('a', send);
        visit.toggle('a', send);
        expect(send).toHaveBeenCalledTimes(1);

        visit.toggle('b', send);
        expect(send).toHaveBeenCalledTimes(2);
    });
});
