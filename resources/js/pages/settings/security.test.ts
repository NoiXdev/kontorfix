import { describe, expect, it } from 'vitest';
import { groupSecret, recoveryCodesText, twoFactorState } from './security';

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
