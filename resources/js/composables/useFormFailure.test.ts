import { describe, expect, it } from 'vitest';
import { useFormFailure } from './useFormFailure';

describe('useFormFailure', () => {
    it('sets the message and suppresses the default on an HTTP exception', () => {
        const failure = useFormFailure('X');
        expect(failure.callbacks.onHttpException({ status: 403 })).toBe(false);
        expect(failure.error.value).toBe('X');
    });

    it('sets the message and suppresses the default on a network error', () => {
        const failure = useFormFailure('X');
        expect(failure.callbacks.onNetworkError()).toBe(false);
        expect(failure.error.value).toBe('X');
    });

    it('leaves a 422 to the form: no onError, and reset clears the message', () => {
        const failure = useFormFailure('X');
        expect('onError' in failure.callbacks).toBe(false);
        failure.callbacks.onNetworkError();
        failure.reset();
        expect(failure.error.value).toBeNull();
    });
});
