import { describe, expect, it } from 'vitest';
import { formatBytes } from './bytes';

describe('formatBytes', () => {
    it('uses IEC units with a German decimal comma', () => {
        expect(formatBytes(19_293_798)).toBe('18,4 MiB');
        expect(formatBytes(1024)).toBe('1,0 KiB');
        expect(formatBytes(1024 ** 3)).toBe('1,0 GiB');
        expect(formatBytes(1024 ** 4)).toBe('1,0 TiB');
        expect(formatBytes(1024 ** 5)).toBe('1024,0 TiB');
    });

    it('prints plain bytes without a decimal', () => {
        expect(formatBytes(512)).toBe('512 B');
        expect(formatBytes(0)).toBe('0 B');
    });

    it('prints a dash for a missing size', () => {
        expect(formatBytes(null)).toBe('—');
        expect(formatBytes(undefined)).toBe('—');
    });
});
