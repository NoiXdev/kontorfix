import { describe, expect, it } from 'vitest';
import { hasRequiredRule, mergeRules, NEW_KEEP_RULE, NEW_SHIELD, normaliseRule, splitRules, type RetentionRuleType } from './retentionRules';

// The rule types as RetentionRuleType::options() sends them: which types are shields or the
// untagged window is the server's fact, read from the flags, never from the type names.
const TYPES: RetentionRuleType[] = [
    { value: 'keep_last', label: 'Die neuesten N Tags', shield: false, untagged: false },
    { value: 'keep_newer_than_days', label: 'Jünger als N Tage', shield: false, untagged: false },
    { value: 'keep_matching', label: 'Tags nach Muster', shield: false, untagged: false },
    { value: 'never_delete', label: 'Nie löschen', shield: true, untagged: false },
    { value: 'keep_untagged', label: 'Ungetaggte Images', shield: false, untagged: true },
];

describe('normaliseRule (mirrors retention/Form.vue normalise)', () => {
    it('keeps only a number count on keep_last, as Form.vue normalise does', () => {
        expect(normaliseRule({ type: 'keep_last', count: '5', days: 3 })).toEqual({ type: 'keep_last', count: 5 });
    });

    it('keeps only number days on keep_newer_than_days, as Form.vue normalise does', () => {
        expect(normaliseRule({ type: 'keep_newer_than_days', days: '30', count: 4 })).toEqual({ type: 'keep_newer_than_days', days: 30 });
    });

    it('keeps only number days on keep_untagged, as Form.vue normalise does', () => {
        expect(normaliseRule({ type: 'keep_untagged', days: '7' })).toEqual({ type: 'keep_untagged', days: 7 });
    });

    it('keeps only the pattern on the pattern types, as Form.vue normalise does', () => {
        expect(normaliseRule({ type: 'keep_matching', pattern: 'v*', count: 2, days: 1 })).toEqual({ type: 'keep_matching', pattern: 'v*' });
        expect(normaliseRule({ type: 'never_delete', pattern: 'release-*', count: 2 })).toEqual({ type: 'never_delete', pattern: 'release-*' });
    });

    it('sends an empty pattern rather than none, as Form.vue normalise does', () => {
        expect(normaliseRule({ type: 'never_delete' })).toEqual({ type: 'never_delete', pattern: '' });
    });
});

describe('splitRules and mergeRules (mirror retention/Form.vue split and mergedRules)', () => {
    const stored = [
        { type: 'never_delete', pattern: 'release-*' },
        { type: 'keep_last', count: 10 },
        { type: 'keep_untagged', days: 7 },
        { type: 'keep_newer_than_days', days: 30 },
    ];

    it('splits by the shield and untagged flags, as Form.vue does', () => {
        expect(splitRules(stored, TYPES)).toEqual({
            keep: [
                { type: 'keep_last', count: 10 },
                { type: 'keep_newer_than_days', days: 30 },
            ],
            shields: [{ type: 'never_delete', pattern: 'release-*' }],
            untaggedDays: 7,
        });
    });

    it('starts empty with no untagged window', () => {
        expect(splitRules([], TYPES)).toEqual({ keep: [], shields: [], untaggedDays: '' });
    });

    it('merges keep first, then shields, then the untagged window, as Form.vue mergedRules does', () => {
        expect(mergeRules(splitRules(stored, TYPES))).toEqual([
            { type: 'keep_last', count: 10 },
            { type: 'keep_newer_than_days', days: 30 },
            { type: 'never_delete', pattern: 'release-*' },
            { type: 'keep_untagged', days: 7 },
        ]);
    });

    it('round-trips a merged set unchanged', () => {
        const merged = mergeRules(splitRules(stored, TYPES));

        expect(mergeRules(splitRules(merged, TYPES))).toEqual(merged);
    });

    it('drops the untagged window when its days are empty, as Form.vue mergedRules does', () => {
        expect(mergeRules({ keep: [{ type: 'keep_last', count: 3 }], shields: [], untaggedDays: '' })).toEqual([{ type: 'keep_last', count: 3 }]);
    });

    it('normalises every part on merge, as Form.vue mergedRules does', () => {
        expect(
            mergeRules({
                keep: [{ type: 'keep_last', count: '4', pattern: 'x' }],
                shields: [{ type: 'never_delete', pattern: 'v*', days: 2 }],
                untaggedDays: '9',
            }),
        ).toEqual([
            { type: 'keep_last', count: 4 },
            { type: 'never_delete', pattern: 'v*' },
            { type: 'keep_untagged', days: 9 },
        ]);
    });
});

describe('hasRequiredRule (mirrors retention/Form.vue canSave)', () => {
    it('is false for no rules, as Form.vue canSave is', () => {
        expect(hasRequiredRule([], TYPES)).toBe(false);
    });

    it('is false for shields alone, as Form.vue canSave is', () => {
        expect(hasRequiredRule([{ type: 'never_delete', pattern: 'release-*' }], TYPES)).toBe(false);
    });

    it('is true with a keep rule, as Form.vue canSave is', () => {
        expect(
            hasRequiredRule(
                [
                    { type: 'never_delete', pattern: 'v*' },
                    { type: 'keep_last', count: 1 },
                ],
                TYPES,
            ),
        ).toBe(true);
    });

    it('is true with the untagged window alone, as Form.vue canSave is', () => {
        expect(hasRequiredRule([{ type: 'keep_untagged', days: 7 }], TYPES)).toBe(true);
    });
});

describe('new rows', () => {
    it('adds keep_last 10 and an empty shield, as Form.vue addKeepRule and addShield do', () => {
        expect(NEW_KEEP_RULE).toEqual({ type: 'keep_last', count: 10 });
        expect(NEW_SHIELD).toEqual({ type: 'never_delete', pattern: '' });
    });
});
