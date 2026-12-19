import { initAppearance } from '@noix-dev/brix-core';

export const APPEARANCE_PREFIX = 'kontorfix';

const LEGACY_KEY = 'appearance';
const MODES = ['light', 'dark', 'system'];

/**
 * Carry the mode the old appearance composable stored under `appearance` over to
 * `kontorfix.mode`, where brix reads it. An existing `kontorfix.mode` wins; the
 * legacy key is always removed. Storage that throws is ignored.
 */
export function migrateLegacyAppearance(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): void {
    try {
        const legacy = storage.getItem(LEGACY_KEY);
        if (legacy === null) return;

        const modeKey = `${APPEARANCE_PREFIX}.mode`;
        if (MODES.includes(legacy) && storage.getItem(modeKey) === null) {
            storage.setItem(modeKey, legacy);
        }
        storage.removeItem(LEGACY_KEY);
    } catch {
        // Storage disabled: nothing to migrate.
    }
}

/** Migrate the legacy key, then let brix read and apply the stored appearance. */
export function bootAppearance(): void {
    try {
        migrateLegacyAppearance(window.localStorage);
    } catch {
        // window.localStorage itself can throw when storage is blocked.
    }
    initAppearance(APPEARANCE_PREFIX, 'kontorfix', ['kontorfix'], { defaultMode: 'system' });
}

const cssVar = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name);

/** The brand colour for the page-load progress bar: `--brand` as the document resolves it. */
export function progressColour(read: (name: string) => string = cssVar, fallback = '#d07a45'): string {
    try {
        return read('--brand').trim() || fallback;
    } catch {
        return fallback;
    }
}
