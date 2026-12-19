/// <reference types="node" />
import { appearanceBootScript } from '@noix-dev/brix-core';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { migrateLegacyAppearance } from './appearance';
import { APPEARANCE_BOOT_OPTIONS, appearanceBootPartial, LEGACY_MIGRATION_SCRIPT } from './appearanceBoot';

const PARTIAL = 'resources/views/partials/appearance-boot.blade.php';

describe('appearanceBootPartial', () => {
    it('holds the legacy migration and the brix boot script once, verbatim, in one nonce script', () => {
        const partial = appearanceBootPartial();
        const body = '@verbatim' + LEGACY_MIGRATION_SCRIPT + appearanceBootScript(APPEARANCE_BOOT_OPTIONS) + '@endverbatim';

        expect(partial.split(body)).toHaveLength(2);
        expect(partial.match(/<script\b/g)).toHaveLength(1);
        expect(partial).toContain('<script nonce="{{ \\Illuminate\\Support\\Facades\\Vite::cspNonce() }}">' + body + '</script>');
    });

    it('is what the committed partial says (run `npm run appearance:boot` after a brix update)', () => {
        expect(readFileSync(PARTIAL, 'utf8')).toBe(appearanceBootPartial());
    });
});

describe('LEGACY_MIGRATION_SCRIPT', () => {
    it('has no `<`, so it can never end the script element', () => {
        expect(LEGACY_MIGRATION_SCRIPT).not.toContain('<');
    });

    function storage(initial: Record<string, string>) {
        const map = new Map(Object.entries(initial));
        return {
            map,
            getItem: (key: string) => map.get(key) ?? null,
            setItem: (key: string, value: string) => void map.set(key, value),
            removeItem: (key: string) => void map.delete(key),
        };
    }

    // The inline ES5 copy and the bundled function must not drift: run both over the same seed.
    it.each([
        ['legacy light only', { appearance: 'light' }],
        ['legacy dark only', { appearance: 'dark' }],
        ['legacy system only', { appearance: 'system' }],
        ['new key only', { 'kontorfix.mode': 'dark' }],
        ['both keys', { appearance: 'dark', 'kontorfix.mode': 'light' }],
        ['neither key', { other: 'x' }],
        ['invalid legacy value', { appearance: 'sepia' }],
    ])('migrates %s as migrateLegacyAppearance does', (_name, seed: Record<string, string>) => {
        const inline = storage(seed);
        new Function('window', LEGACY_MIGRATION_SCRIPT)({ localStorage: inline });

        const bundled = storage(seed);
        migrateLegacyAppearance(bundled);

        expect(Object.fromEntries(inline.map)).toEqual(Object.fromEntries(bundled.map));
    });

    it('swallows a storage that throws, as migrateLegacyAppearance does', () => {
        const fail = () => {
            throw new Error('storage disabled');
        };
        const run = () => new Function('window', LEGACY_MIGRATION_SCRIPT)({ localStorage: { getItem: fail, setItem: fail, removeItem: fail } });
        expect(run).not.toThrow();
    });
});
