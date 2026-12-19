import { describe, expect, it, vi } from 'vitest';
import { downloadTextFile, groupSecret, PASSKEY_COPY, passkeyErrorMessage, passkeyMeta, passkeyNameError, recoveryCodesText, twoFactorState, type PasskeyRow } from './security';

const setup = { otpauthUrl: 'otpauth://x', secret: 'K5QWIZLO', recoveryCodes: ['a', 'b'] };

describe('twoFactorState', () => {
    it('is off when two-factor is not enabled', () => {
        expect(twoFactorState({ enabled: false, confirmed: false, setup: null })).toBe('off');
    });

    it('is setup while enabled, unconfirmed and a setup is sent', () => {
        expect(twoFactorState({ enabled: true, confirmed: false, setup })).toBe('setup');
    });

    it('is active once confirmed', () => {
        expect(twoFactorState({ enabled: true, confirmed: true, setup: null })).toBe('active');
    });

    it('is off again after a cancel (start, setup, confirm, active, cancel, off)', () => {
        expect(twoFactorState({ enabled: false, confirmed: false, setup: null })).toBe('off');
        expect(twoFactorState({ enabled: true, confirmed: false, setup })).toBe('setup');
        expect(twoFactorState({ enabled: true, confirmed: true, setup: null })).toBe('active');
        expect(twoFactorState({ enabled: false, confirmed: false, setup: null })).toBe('off');
    });

    it('is off when enabled and unconfirmed but no setup is sent', () => {
        expect(twoFactorState({ enabled: true, confirmed: false, setup: null })).toBe('off');
    });
});

describe('groupSecret', () => {
    it('groups in fours', () => {
        expect(groupSecret('K5QWIZLONFXGQ3DPMVZXGZLTOR2G')).toBe('K5QW IZLO NFXG Q3DP MVZX GZLT OR2G');
        expect(groupSecret('K5QWIZLO')).toBe('K5QW IZLO');
    });

    it('keeps the rest as the last group', () => {
        expect(groupSecret('K5QWIZ')).toBe('K5QW IZ');
        expect(groupSecret('AB')).toBe('AB');
    });
});

describe('recoveryCodesText', () => {
    it('is one code per line with a trailing newline', () => {
        expect(recoveryCodesText(['a', 'b'])).toBe('a\nb\n');
    });
});

const passkey: PasskeyRow = {
    id: '1',
    name: 'Mac',
    authenticator: 'Touch ID',
    last_used_at: 'vor 2 Tagen',
    created_at: 'vor 1 Monat',
    last_used_at_iso: '2026-12-16T10:00:00+00:00',
    created_at_iso: '2026-11-18T10:00:00+00:00',
};

describe('passkeyNameError', () => {
    it('refuses a blank name', () => {
        expect(passkeyNameError('  ')).toBe(PASSKEY_COPY.nameMissing);
    });

    it('accepts a name', () => {
        expect(passkeyNameError('Mac')).toBeNull();
    });
});

describe('passkeyErrorMessage', () => {
    it('words a cancelled prompt', () => {
        expect(passkeyErrorMessage(Object.assign(new Error('x'), { name: 'NotAllowedError' }))).toBe(PASSKEY_COPY.cancelled);
    });

    it('words anything else as a failure', () => {
        expect(passkeyErrorMessage(new Error('x'))).toBe(PASSKEY_COPY.failed);
        expect(passkeyErrorMessage('x')).toBe(PASSKEY_COPY.failed);
    });
});

describe('passkeyMeta', () => {
    it('prefers the last use', () => {
        expect(passkeyMeta(passkey)).toEqual({ prefix: 'Touch ID', word: 'zuletzt', iso: '2026-12-16T10:00:00+00:00' });
    });

    it('returns the iso string of the last use, ready for a datetime attribute', () => {
        const { iso } = passkeyMeta(passkey);
        expect(typeof iso).toBe('string');
        expect(iso?.length).toBeGreaterThan(0);
    });

    it('falls back to the creation time', () => {
        expect(passkeyMeta({ ...passkey, last_used_at_iso: null, authenticator: null })).toEqual({
            prefix: null,
            word: 'hinzugefügt',
            iso: '2026-11-18T10:00:00+00:00',
        });
    });
});

describe('PASSKEY_COPY.removeDialog', () => {
    it('has a failure sentence for the remove dialog', () => {
        expect(PASSKEY_COPY.removeDialog.failed).toBe('Der Passkey konnte nicht entfernt werden.');
    });
});

describe('downloadTextFile', () => {
    it('revokes the download url only after the click', () => {
        vi.useFakeTimers();
        try {
            const link = { click: vi.fn(), remove: vi.fn(), href: '', download: '' };
            const url = { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() };
            const doc = { createElement: vi.fn(() => link), body: { appendChild: vi.fn() } };

            downloadTextFile('a\n', 'f.txt', {
                url,
                document: doc as unknown as Document,
                defer: (run) => void setTimeout(run, 0),
            });

            expect(link.click).toHaveBeenCalledTimes(1);
            expect(link.href).toBe('blob:x');
            expect(link.download).toBe('f.txt');
            expect(url.revokeObjectURL).not.toHaveBeenCalled();

            vi.runAllTimers();
            expect(url.revokeObjectURL).toHaveBeenCalledTimes(1);
            expect(url.revokeObjectURL).toHaveBeenCalledWith('blob:x');
        } finally {
            vi.useRealTimers();
        }
    });
});
