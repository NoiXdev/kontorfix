import { describe, expect, it } from 'vitest';
import { emailChanged, proofPayload } from './account';

describe('emailChanged', () => {
    it('ignores case and surrounding spaces, like ConfirmPasswordOnEmailChange', () => {
        expect(emailChanged('a@b.de', ' A@B.de ')).toBe(false);
    });

    it('is true for another address', () => {
        expect(emailChanged('a@b.de', 'c@b.de')).toBe(true);
    });
});

describe('proofPayload', () => {
    it('sends an empty field as an empty string, never undefined', () => {
        expect(proofPayload('')).toEqual({ password: '' });
    });

    it('keeps the password as typed, spaces included', () => {
        expect(proofPayload(' x ')).toEqual({ password: ' x ' });
    });
});
