<script setup lang="ts">
import type { UiLabels } from '@noix-dev/brix-core';
import { provideUiLabels, useUiLabels } from '@noix-dev/brix-vue';

/**
 * Replaces a few brix labels for the components inside it, keeping every other label the
 * application provides. A nested `provideUiLabels` lays its labels over brix's English defaults,
 * not over the application's, so this lays them over the labels in force above it instead.
 *
 * Used where one family needs its own words in one place only: `RepeatableRows` has no prop for
 * its add and remove buttons' words, which the retention rules editor needs as „Regel“ and
 * „Regel entfernen“.
 */
const props = defineProps<{ labels: Partial<UiLabels> }>();

const inForce = useUiLabels();
provideUiLabels(() => ({ ...inForce.value, ...props.labels }));
</script>

<template>
    <slot />
</template>
