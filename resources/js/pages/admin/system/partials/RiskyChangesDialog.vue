<script setup lang="ts">
import { Button, Dialog } from '@noix-dev/brix-vue';
import { SYSTEM_COPY } from '../system';

/**
 * The risk check before a save on „Allgemein“ (W2, V107): lists what the save turns off or widens
 * for every organization, in place of a browser dialog. It sends nothing itself: „Trotzdem
 * speichern“ emits `confirm`, „Abbrechen“ only closes. The owner keeps `sentences` set while the
 * dialog closes, so the words do not flicker out.
 */
const props = defineProps<{
    open: boolean;
    sentences: string[];
    busy: boolean;
    // Whether the save also carries changes the sentences do not name (`hasUncoveredChanges`).
    rest: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    (e: 'confirm'): void;
}>();
</script>

<template>
    <Dialog
        :open="props.open"
        :title="SYSTEM_COPY.dialog.title"
        size="md"
        :persistent="props.busy"
        @update:open="emit('update:open', $event)"
    >
        <div class="flex flex-col gap-3 text-sm">
            <ul class="flex list-disc flex-col gap-1.5 ps-5">
                <li v-for="sentence in props.sentences" :key="sentence" class="min-w-0 [overflow-wrap:break-word]">{{ sentence }}</li>
            </ul>
            <p v-if="props.rest" class="text-muted-foreground">{{ SYSTEM_COPY.dialog.rest }}</p>
        </div>
        <template #footer>
            <Button variant="ghost" :disabled="props.busy" @click="emit('update:open', false)">{{ SYSTEM_COPY.dialog.cancel }}</Button>
            <Button variant="warning" :loading="props.busy" @click="emit('confirm')">{{ SYSTEM_COPY.dialog.confirm }}</Button>
        </template>
    </Dialog>
</template>
