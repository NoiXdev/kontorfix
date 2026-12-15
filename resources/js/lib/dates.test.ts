import { describe, expect, it } from 'vitest';
import { formatDay, formatDayOrDash } from './dates';

describe('formatDay', () => {
    it('writes a day the German way', () => {
        expect(formatDay('2026-12-31')).toBe('31.12.2026');
    });

    it('cuts a timestamp to its day without a timezone shift', () => {
        expect(formatDay('2026-12-31T23:59:59+00:00')).toBe('31.12.2026');
    });

    it('returns anything that is not a day unchanged', () => {
        expect(formatDay('bald')).toBe('bald');
    });
});

describe('formatDayOrDash', () => {
    it('writes a day like formatDay', () => {
        expect(formatDayOrDash('2026-01-05')).toBe('05.01.2026');
    });

    it('returns a dash for null', () => {
        expect(formatDayOrDash(null)).toBe('—');
    });
});
