/**
 * The retention rule set as the editor holds it: three groups (keep rules, shields, the untagged
 * window) that the server stores as one merged array. Which type belongs to which group is the
 * server's fact (`RetentionRuleType::options()` flags `shield` and `untagged`), never restated
 * here from the type names.
 *
 * The one copy of this logic: the shared `RetentionRulesEditor` uses it, and both hosts of that
 * editor (`pages/admin/retention/Form.vue`, `pages/admin/packages/DockerTags.vue`) go through it.
 */

/** One rule as the form holds it: inputs may still be strings until the rule is normalised. */
export interface RetentionRule {
    type: string;
    count?: number | string;
    days?: number | string;
    pattern?: string;
}

/** One entry of `RetentionRuleType::options()`. */
export interface RetentionRuleType {
    value: string;
    label: string;
    shield: boolean;
    untagged: boolean;
}

/** The three groups the editor draws apart. At most one untagged window, so it is a value. */
export interface RetentionRuleParts {
    keep: RetentionRule[];
    shields: RetentionRule[];
    untaggedDays: number | string;
}

/** What „Regel“ adds. */
export const NEW_KEEP_RULE: Readonly<RetentionRule> = Object.freeze({ type: 'keep_last', count: 10 });

/** What „Schutz“ adds. */
export const NEW_SHIELD: Readonly<RetentionRule> = Object.freeze({ type: 'never_delete', pattern: '' });

function flagged(types: readonly RetentionRuleType[], flag: 'shield' | 'untagged'): Set<string> {
    return new Set(types.filter((t) => t[flag]).map((t) => t.value));
}

/** Splits a stored rule set into the editor's three groups. */
export function splitRules(rules: readonly RetentionRule[], types: readonly RetentionRuleType[]): RetentionRuleParts {
    const shieldTypes = flagged(types, 'shield');
    const untaggedTypes = flagged(types, 'untagged');

    return {
        keep: rules.filter((r) => !shieldTypes.has(r.type) && !untaggedTypes.has(r.type)),
        shields: rules.filter((r) => shieldTypes.has(r.type)),
        untaggedDays: rules.find((r) => untaggedTypes.has(r.type))?.days ?? '',
    };
}

/** Only the fields the chosen type actually carries: stray keys are not stored. */
export function normaliseRule(rule: RetentionRule): RetentionRule {
    if (rule.type === 'keep_last') {
        return { type: rule.type, count: Number(rule.count) };
    }
    if (rule.type === 'keep_newer_than_days' || rule.type === 'keep_untagged') {
        return { type: rule.type, days: Number(rule.days) };
    }

    return { type: rule.type, pattern: rule.pattern ?? '' };
}

/** The merged rule set as the server stores it: keep rules, then shields, then the window. */
export function mergeRules(parts: RetentionRuleParts): RetentionRule[] {
    return [
        ...parts.keep.map(normaliseRule),
        ...parts.shields.map(normaliseRule),
        ...(parts.untaggedDays !== '' ? [normaliseRule({ type: 'keep_untagged', days: parts.untaggedDays })] : []),
    ];
}

/**
 * A keep rule or the untagged window: both do something real, shields alone do not. The same
 * reading the server's validation enforces.
 */
export function hasRequiredRule(rules: readonly RetentionRule[], types: readonly RetentionRuleType[]): boolean {
    const { keep, untaggedDays } = splitRules(rules, types);

    return keep.length > 0 || untaggedDays !== '';
}
