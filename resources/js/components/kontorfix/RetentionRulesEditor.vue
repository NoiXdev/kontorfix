<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { mergeRules, NEW_KEEP_RULE, NEW_SHIELD, splitRules, type RetentionRule, type RetentionRuleType } from '@/lib/retentionRules';
import { KEEP_RULES_OR, NO_KEEP_RULES, NO_SHIELDS, PATTERN_HELP, SHIELD_EXPLANATION, UNTAGGED_EXPLANATION } from '@/pages/admin/retention/policies';
import { formatLabel } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { Button, Callout, FormField, Input, RepeatableRows, SelectField, type RepeatableRowsColumn } from '@noix-dev/brix-vue';
import { Shield, Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

/**
 * The three rule groups (keep rules, shields, the untagged window) as one editable unit, modelling
 * the merged rule array the server stores. The split, the normalising and the merge live in
 * `lib/retentionRules.ts`, which mirrors `pages/admin/retention/Form.vue`.
 *
 * Host-neutral: DockerTags embeds it `compact` with the default `idPrefix` ('inline'), and the
 * policy form adopts it in 5c with `headingLevel` 2 and its own prefix. Until then that page
 * keeps its own copy of this markup.
 *
 * It holds its own rows, so a half-typed number stays as typed, and emits the merged, normalised
 * set on every change. A `modelValue` the host sets that differs from the last emitted set (a
 * reset after „Eigene Regeln entfernen“, say) replaces the rows.
 */

const props = withDefaults(
    defineProps<{
        modelValue: RetentionRule[];
        ruleTypes: RetentionRuleType[];
        /** Compact spacing for embedding in a card rather than a full page. */
        compact?: boolean;
        /** The sections' heading level: 3 inside a tab or card, 2 on the policy form. */
        headingLevel?: 2 | 3;
        /** Prefixes every control id, so two editors on one page never share one. */
        idPrefix?: string;
    }>(),
    { compact: false, headingLevel: 3, idPrefix: 'inline' },
);

const emit = defineEmits<{ 'update:modelValue': [rules: RetentionRule[]] }>();

const initial = splitRules(props.modelValue, props.ruleTypes);
const keepRules = ref<RetentionRule[]>(initial.keep);
const shields = ref<RetentionRule[]>(initial.shields);
const untaggedDays = ref<number | string>(initial.untaggedDays);

const merged = computed(() => mergeRules({ keep: keepRules.value, shields: shields.value, untaggedDays: untaggedDays.value }));

watch(merged, (rules) => emit('update:modelValue', rules), { deep: true });

watch(
    () => props.modelValue,
    (rules) => {
        if (JSON.stringify(rules) === JSON.stringify(merged.value)) {
            return;
        }
        const parts = splitRules(rules, props.ruleTypes);
        keepRules.value = parts.keep;
        shields.value = parts.shields;
        untaggedDays.value = parts.untaggedDays;
    },
);

const keepTypeOptions = computed(() => props.ruleTypes.filter((t) => !t.shield && !t.untagged).map((t) => ({ value: t.value, label: t.label })));

const keepColumns: RepeatableRowsColumn[] = [
    { key: 'type', label: 'Regel', width: '14rem' },
    { key: 'value', label: 'Wert' },
];
const shieldColumns: RepeatableRowsColumn[] = [{ key: 'pattern', label: 'Muster' }];

// RepeatableRows has no props for its buttons' words; the scope gives each list its own.
const keepLabels = { repeatableRowsAdd: 'Regel', repeatableRowsRemove: 'Regel entfernen' };
const shieldLabels = { repeatableRowsAdd: 'Schutz', repeatableRowsRemove: 'Schutz entfernen' };

const newKeepRule = (): RetentionRule => ({ ...NEW_KEEP_RULE });
const newShield = (): RetentionRule => ({ ...NEW_SHIELD });

/** The value column's control for the row's type: a count, days or a pattern. */
function valueKind(type: string): 'count' | 'days' | 'pattern' {
    if (type === 'keep_last') {
        return 'count';
    }

    return type === 'keep_newer_than_days' ? 'days' : 'pattern';
}

const VALUE_LABEL = { count: 'Anzahl', days: 'Tage', pattern: 'Muster' } as const;

// The value column holds a different field per type, so its control is named after the field
// rather than after the column, in the rows' own "{column}, row {index}" form. The wording comes
// from the German catalogue the app installs, not from the labels in force read through brix,
// which would pull brix's English table into the entry chunk.
const valueName = (type: string, index: number) =>
    formatLabel(de.repeatableRowsFieldName, { column: VALUE_LABEL[valueKind(type)], index: index + 1 });

const heading = computed(() => (props.headingLevel === 2 ? 'h2' : 'h3'));
const headingClass = computed(() => (props.headingLevel === 2 ? 'font-medium' : 'text-sm font-medium'));
const sectionClass = computed(() => ['space-y-3 rounded-xl border border-border', props.compact ? 'p-4' : 'p-6']);
const hintClass = computed(() => ['mt-1 text-muted-foreground', props.compact ? 'text-xs' : 'text-sm']);
</script>

<template>
    <div :class="props.compact ? 'space-y-3' : 'space-y-6'">
        <!-- Keep rules: the OR is stated at the point where rules are added. -->
        <section :class="sectionClass">
            <div>
                <component :is="heading" :class="headingClass">Behalte-Regeln</component>
                <p :class="hintClass">{{ KEEP_RULES_OR }}</p>
            </div>
            <LabelScope :labels="keepLabels">
                <RepeatableRows
                    :model-value="keepRules"
                    :create="newKeepRule"
                    :columns="keepColumns"
                    label="Behalte-Regeln"
                    :empty-text="NO_KEEP_RULES"
                    @update:model-value="keepRules = $event"
                >
                    <template #row="{ row, index, update, field }">
                        <SelectField
                            v-bind="field('type')"
                            :id="`${props.idPrefix}-keep-type-${index}`"
                            :model-value="row.type"
                            :options="keepTypeOptions"
                            @update:model-value="update({ ...row, type: $event })"
                        />
                        <Input
                            v-if="valueKind(row.type) === 'count'"
                            v-bind="field('value')"
                            :id="`${props.idPrefix}-keep-count-${index}`"
                            :aria-label="valueName(row.type, index)"
                            :model-value="row.count"
                            type="number"
                            min="1"
                            @update:model-value="update({ ...row, count: $event })"
                        />
                        <Input
                            v-else-if="valueKind(row.type) === 'days'"
                            v-bind="field('value')"
                            :id="`${props.idPrefix}-keep-days-${index}`"
                            :aria-label="valueName(row.type, index)"
                            :model-value="row.days"
                            type="number"
                            min="1"
                            @update:model-value="update({ ...row, days: $event })"
                        />
                        <Input
                            v-else
                            v-bind="field('value')"
                            :id="`${props.idPrefix}-keep-pattern-${index}`"
                            :aria-label="valueName(row.type, index)"
                            :model-value="row.pattern"
                            type="text"
                            :placeholder="PATTERN_HELP"
                            @update:model-value="update({ ...row, pattern: String($event) })"
                        />
                    </template>
                </RepeatableRows>
            </LabelScope>
        </section>

        <!-- The shield: mechanically apart from the keep rules, so visually apart. -->
        <Callout tone="info" :title-as="heading" :class="props.compact ? undefined : 'px-6 py-5'">
            <template #icon><Shield /></template>
            <template #title>Nie löschen</template>
            <p>{{ SHIELD_EXPLANATION }}</p>
            <LabelScope :labels="shieldLabels">
                <RepeatableRows
                    :model-value="shields"
                    :create="newShield"
                    :columns="shieldColumns"
                    label="Nie löschen"
                    :empty-text="NO_SHIELDS"
                    class="mt-3"
                    @update:model-value="shields = $event"
                >
                    <template #row="{ row, index, update, field }">
                        <Input
                            v-bind="field('pattern')"
                            :id="`${props.idPrefix}-shield-pattern-${index}`"
                            :model-value="row.pattern"
                            type="text"
                            :placeholder="PATTERN_HELP"
                            @update:model-value="update({ ...row, pattern: String($event) })"
                        />
                    </template>
                </RepeatableRows>
            </LabelScope>
        </Callout>

        <!-- Untagged images: decides MANIFESTS, not tags. -->
        <section :class="sectionClass">
            <div>
                <component :is="heading" :class="headingClass">Ungetaggte Images</component>
                <p :class="hintClass">{{ UNTAGGED_EXPLANATION }}</p>
            </div>
            <div class="flex items-end gap-3">
                <FormField v-slot="{ attrs }" label="Tage" :id="`${props.idPrefix}-untagged-days`" class="w-28">
                    <Input v-bind="attrs" v-model="untaggedDays" type="number" min="1" placeholder="—" />
                </FormField>
                <Button v-if="untaggedDays !== ''" type="button" variant="ghost" size="icon" aria-label="Regel entfernen" @click="untaggedDays = ''">
                    <Trash2 />
                </Button>
            </div>
        </section>
    </div>
</template>
