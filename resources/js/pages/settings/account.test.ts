import { describe, expect, it } from 'vitest';
import { DELETE_COPY, deleteRow, emailChanged, passwordErrorPlan, proofPayload } from './account';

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

describe('passwordErrorPlan', () => {
    it('resets the new password pair and focuses the new password on a password error', () => {
        expect(passwordErrorPlan({ password: 'x' })).toEqual({ reset: ['password', 'password_confirmation'], focus: 'password' });
    });

    it('treats a confirmation error like a password error', () => {
        expect(passwordErrorPlan({ password_confirmation: 'x' })).toEqual({ reset: ['password', 'password_confirmation'], focus: 'password' });
    });

    it('resets and focuses the current password on its own error', () => {
        expect(passwordErrorPlan({ current_password: 'x' })).toEqual({ reset: ['current_password'], focus: 'current_password' });
    });

    it('resets all three and focuses the current password when both fail', () => {
        expect(passwordErrorPlan({ current_password: 'x', password: 'y' })).toEqual({
            reset: ['current_password', 'password', 'password_confirmation'],
            focus: 'current_password',
        });
    });

    it('does nothing without errors', () => {
        expect(passwordErrorPlan({})).toEqual({ reset: [], focus: null });
    });
});

describe('deleteRow', () => {
    it('disables the row and shows the refusal for the last super-admin', () => {
        expect(deleteRow(true)).toEqual({ disabled: true, hint: 'Der letzte Super-Admin kann nicht gelöscht werden.' });
        expect(deleteRow(true).hint).toBe(DELETE_COPY.lastSuperAdmin);
    });

    it('keeps the row open for everyone else', () => {
        expect(deleteRow(false)).toEqual({ disabled: false, hint: DELETE_COPY.rowHint });
    });
});
