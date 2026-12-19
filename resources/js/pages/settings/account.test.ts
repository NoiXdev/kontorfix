import { describe, expect, it } from 'vitest';
import { DELETE_COPY, deleteRow, emailChanged, PASSWORD_COPY, passwordErrorPlan, PROFILE_EMAIL_NOTE_ID, proofPayload, shouldRefocus } from './account';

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

describe('shouldRefocus', () => {
    it('is true when a request finished and the open dialog shows an error', () => {
        expect(shouldRefocus({ busy: true }, { busy: false, open: true, error: 'Falsch' })).toBe(true);
    });

    it('is true for the same error on a second finish (the repeat)', () => {
        expect(shouldRefocus({ busy: true }, { busy: false, open: true, error: 'Falsch' })).toBe(true);
        expect(shouldRefocus({ busy: true }, { busy: false, open: true, error: 'Falsch' })).toBe(true);
    });

    it('is true for a refusal without an error', () => {
        expect(shouldRefocus({ busy: true }, { busy: false, open: true, refusal: 'Nicht gelöscht' })).toBe(true);
    });

    it('is false while the dialog is closed', () => {
        expect(shouldRefocus({ busy: true }, { busy: false, open: false, error: 'Falsch' })).toBe(false);
    });

    it('is false without an error and without a refusal', () => {
        expect(shouldRefocus({ busy: true }, { busy: false, open: true })).toBe(false);
        expect(shouldRefocus({ busy: true }, { busy: false, open: true, error: '', refusal: null })).toBe(false);
    });

    it('is false when no request was running', () => {
        expect(shouldRefocus({ busy: false }, { busy: false, open: true, error: 'Falsch' })).toBe(false);
    });

    it('is false while a request still runs', () => {
        expect(shouldRefocus({ busy: true }, { busy: true, open: true, error: 'Falsch' })).toBe(false);
    });
});

describe('PROFILE_EMAIL_NOTE_ID', () => {
    it('is the id the email note carries', () => {
        expect(PROFILE_EMAIL_NOTE_ID).toBe('profile-email-note');
    });
});

describe('PASSWORD_COPY', () => {
    it('keeps its keys', () => {
        expect(Object.keys(PASSWORD_COPY)).toMatchInlineSnapshot(`
          [
            "title",
            "card",
            "lead",
            "current",
            "next",
            "nextHint",
            "confirm",
            "sessions",
            "save",
          ]
        `);
    });
});
