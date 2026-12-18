<script setup lang="ts">
import { Button, DescriptionList, Dialog } from '@noix-dev/brix-vue';
import { computed } from 'vue';
import { SLUG_DIALOG, type SlugChange } from '../organizations';

/**
 * „Slug ändern?“ (V76): the question before a slug change is sent, in place of a browser dialog.
 * It sends nothing itself: „Slug ändern“ emits `confirm`, „Abbrechen“ only closes. The owner keeps
 * `change` set while the dialog closes, so the words do not flicker out.
 */
const props = defineProps<{
    open: boolean;
    change: SlugChange;
    busy: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    (e: 'confirm'): void;
}>();

const registryRows = computed(() => [
    { label: SLUG_DIALOG.before, value: props.change.registryBefore },
    { label: SLUG_DIALOG.after, value: props.change.registryAfter },
]);
const portalRows = computed(() => [
    { label: SLUG_DIALOG.before, value: props.change.portalBefore },
    { label: SLUG_DIALOG.after, value: props.change.portalAfter },
]);
</script>

<template>
    <Dialog :open="props.open" :title="SLUG_DIALOG.title" :description="props.change.dialog[0]" size="md" @update:open="emit('update:open', $event)">
        <div class="flex flex-col gap-4 text-sm">
            <div class="flex flex-col gap-1.5">
                <p class="font-semibold">{{ SLUG_DIALOG.registryAddress }}</p>
                <DescriptionList :items="registryRows" layout="columns">
                    <template #value="{ item }"
                        ><code class="font-mono text-xs">{{ item.value }}</code></template
                    >
                </DescriptionList>
            </div>
            <div class="flex flex-col gap-1.5">
                <p class="font-semibold">{{ SLUG_DIALOG.portalAddress }}</p>
                <DescriptionList :items="portalRows" layout="columns">
                    <template #value="{ item }"
                        ><code class="font-mono text-xs">{{ item.value }}</code></template
                    >
                </DescriptionList>
            </div>
            <p v-for="(sentence, index) in props.change.dialog" :key="index" :class="index === 0 ? 'text-foreground' : 'text-muted-foreground'">
                {{ sentence }}
            </p>
        </div>
        <template #footer>
            <Button variant="ghost" :disabled="props.busy" @click="emit('update:open', false)">{{ SLUG_DIALOG.cancel }}</Button>
            <Button :loading="props.busy" @click="emit('confirm')">{{ SLUG_DIALOG.confirm }}</Button>
        </template>
    </Dialog>
</template>
