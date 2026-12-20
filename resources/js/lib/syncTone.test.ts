import { describe, expect, it } from 'vitest';
import { syncTone } from './syncTone';

describe('syncTone', () => {
    it.each([
        ['synced', 'success'],
        ['syncing', 'info'],
        ['pending', 'neutral'],
        ['failed', 'danger'],
        ['weird', 'neutral'],
        ['', 'neutral'],
    ])('maps %j to %s', (status, tone) => {
        expect(syncTone(status)).toBe(tone);
    });
});
