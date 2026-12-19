import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDay, formatDayOrDash } from './dates';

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

describe('formatDateTime', () => {
    it('writes date and minutes the German way', () => {
        expect(formatDateTime('2026-12-17T09:14:07+00:00', { timeZone: 'UTC' })).toBe('17.12.2026, 09:14');
    });

    it('adds the seconds on request', () => {
        expect(formatDateTime('2026-12-17T09:14:07+00:00', { seconds: true, timeZone: 'UTC' })).toBe(
            '17.12.2026, 09:14:07',
        );
    });

    it('writes the first hour after midnight as 00, not 24', () => {
        expect(formatDateTime('2026-12-19T23:05:00Z', { timeZone: 'UTC' })).toContain('23:05');
        expect(formatDateTime('2026-12-20T00:05:00Z', { timeZone: 'UTC' })).toContain('00:05');
        expect(formatDateTime('2026-12-20T00:05:00Z', { timeZone: 'UTC' })).not.toContain('24:05');
    });
});
