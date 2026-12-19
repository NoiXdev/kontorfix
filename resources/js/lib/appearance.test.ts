import { describe, expect, it } from 'vitest';

import { migrateLegacyAppearance, progressColour } from './appearance';

function fakeStorage(initial: Record<string, string>) {
    const map = new Map(Object.entries(initial));
    return {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => void map.set(key, value),
        removeItem: (key: string) => void map.delete(key),
    };
}

function throwingStorage() {
    const fail = () => {
        throw new Error('storage disabled');
    };
    return { getItem: fail, setItem: fail, removeItem: fail };
}

describe('migrateLegacyAppearance', () => {
    it('carries a legacy mode over to kontorfix.mode and drops the old key', () => {
        const s = fakeStorage({ appearance: 'dark' });
        migrateLegacyAppearance(s);
        expect(s.getItem('kontorfix.mode')).toBe('dark');
        expect(s.getItem('appearance')).toBeNull();
    });

    it('keeps an existing kontorfix.mode over the legacy key', () => {
        const s = fakeStorage({ appearance: 'dark', 'kontorfix.mode': 'light' });
        migrateLegacyAppearance(s);
        expect(s.getItem('kontorfix.mode')).toBe('light');
        expect(s.getItem('appearance')).toBeNull();
    });

    it('drops a legacy value that is no mode', () => {
        const s = fakeStorage({ appearance: 'sepia' });
        migrateLegacyAppearance(s);
        expect(s.getItem('kontorfix.mode')).toBeNull();
        expect(s.getItem('appearance')).toBeNull();
    });

    it('does nothing without a legacy key', () => {
        const s = fakeStorage({});
        migrateLegacyAppearance(s);
        expect(s.getItem('kontorfix.mode')).toBeNull();
    });

    it('survives a storage that throws', () => {
        expect(() => migrateLegacyAppearance(throwingStorage())).not.toThrow();
    });
});

describe('progressColour', () => {
    it('returns the trimmed brand value', () => {
        expect(progressColour(() => ' #d07a45 ')).toBe('#d07a45');
        expect(progressColour(() => ' #112233 ')).toBe('#112233');
    });

    it('falls back when the read is blank', () => {
        expect(progressColour(() => '')).toBe('#d07a45');
    });

    it('falls back when the read throws', () => {
        expect(
            progressColour(() => {
                throw new Error('no document');
            }),
        ).toBe('#d07a45');
    });
});
