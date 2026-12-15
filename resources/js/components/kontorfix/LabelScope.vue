<script setup lang="ts">
import type { UiLabels } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { provideUiLabels } from '@noix-dev/brix-vue';

/**
 * Replaces a few brix labels for the components inside it, keeping every other label the
 * application provides. A nested `provideUiLabels` lays its labels over brix's English defaults,
 * not over the application's, so this lays them over the German catalogue the app installs
 * (`app.ts`) instead. It spreads that catalogue rather than reading the labels in force through
 * brix, which would pull brix's whole English table into the entry chunk.
 *
 * Used where one family needs its own words in one place only: `RepeatableRows` has no prop for
 * its add and remove buttons' words, which the retention rules editor needs as „Regel“ and
 * „Regel entfernen“.
 */
const props = defineProps<{ labels: Partial<UiLabels> }>();

provideUiLabels(() => ({ ...de, ...props.labels }));
</script>

<template>
    <slot />
</template>
