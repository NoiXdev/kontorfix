<script setup lang="ts">
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { Badge, Callout, Checkbox } from '@noix-dev/brix-vue';
import { computed } from 'vue';
import { REGISTRY_TYPES_COPY, registryTypesState, shownTypesState } from '../organizations';

/**
 * The registry types a customer offers, inside the instance's ceiling (V77). The state is read live
 * from the boxes with the server's own rule: every allowed type checked inherits (the server stores
 * `null`), none serves nothing, anything between restricts.
 */
const props = defineProps<{
    modelValue: string[];
    global: string[];
    /** The boxes at load; while they are unchanged the server's `overridden` names the state. */
    initial: string[];
    overridden: boolean;
    errors: string[];
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', value: string[]): void;
}>();

const { label } = useRegistryTypes();

const touched = computed(() => props.modelValue.length !== props.initial.length || !props.modelValue.every((type) => props.initial.includes(type)));
const state = computed(() => shownTypesState(registryTypesState(props.modelValue, props.global), touched.value, props.overridden));
const checkedCount = computed(() => props.global.filter((type) => props.modelValue.includes(type)).length);

function toggle(type: string, on: boolean) {
    const next = on ? [...new Set([...props.modelValue, type])] : props.modelValue.filter((entry) => entry !== type);
    emit('update:modelValue', next);
}
</script>

<template>
    <div class="flex flex-col gap-3">
        <p v-if="state === 'empty-ceiling'" class="text-sm text-muted-foreground">{{ REGISTRY_TYPES_COPY.emptyCeiling }}</p>
        <template v-else>
            <div v-if="state === 'inherits' || state === 'restricted'" class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Badge :tone="state === 'inherits' ? 'info' : 'warning'">
                    {{ state === 'inherits' ? REGISTRY_TYPES_COPY.inherits : REGISTRY_TYPES_COPY.restricted }}
                </Badge>
                <span class="text-sm text-muted-foreground">
                    {{
                        state === 'inherits'
                            ? REGISTRY_TYPES_COPY.inheritsHint
                            : REGISTRY_TYPES_COPY.restrictedHint(checkedCount, props.global.length)
                    }}
                </span>
            </div>

            <div class="flex flex-wrap gap-x-6 gap-y-2" role="group" :aria-label="REGISTRY_TYPES_COPY.groupLabel">
                <div v-for="type in props.global" :key="type" class="flex items-center gap-2">
                    <Checkbox :id="`org-type-${type}`" :model-value="props.modelValue.includes(type)" @update:model-value="toggle(type, $event)" />
                    <label :for="`org-type-${type}`" class="text-sm">{{ label(type) }}</label>
                </div>
            </div>

            <Callout v-if="state === 'none'" tone="warning">{{ REGISTRY_TYPES_COPY.none }}</Callout>
            <p class="text-sm text-muted-foreground">{{ REGISTRY_TYPES_COPY.hint }}</p>
        </template>

        <p v-for="message in props.errors" :key="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
    </div>
</template>
