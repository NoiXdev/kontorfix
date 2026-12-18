<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import { Button, Callout, CopyField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

/**
 * The one-time reveal of a secret that can never be read again: a success callout with the value
 * in a `CopyField` (shown-once strip = `note`), an optional detail line and a dismiss button. The
 * host holds the value and clears it on `close`. `show()` scrolls the reveal into view and moves
 * the focus to its heading, so a secret created far down the page is not shown out of sight (the
 * same hand-off as `WebhookReveal.vue`). No page words live in here.
 */
const props = defineProps<{
    title: string;
    value: string;
    note: string;
    copyLabel: string;
    detail?: string | null;
    dismissLabel: string;
}>();

const emit = defineEmits<{
    (e: 'close'): void;
}>();

const root = ref<HTMLElement | null>(null);
const heading = ref<HTMLElement | null>(null);

function show(): void {
    root.value?.scrollIntoView({ block: 'start' });
    heading.value?.focus({ preventScroll: true });
}

defineExpose({ show });
</script>

<template>
    <div ref="root" class="scroll-mt-4">
        <Callout tone="success" title-as="h2">
            <template #title>
                <span ref="heading" tabindex="-1" class="outline-none">{{ props.title }}</span>
            </template>
            <LabelScope :labels="COPY_LABELS_DE">
                <div class="flex flex-col gap-3">
                    <CopyField :value="props.value" :label="props.copyLabel" once>
                        <template #warning>{{ props.note }}</template>
                    </CopyField>
                    <p v-if="props.detail" class="text-xs text-muted-foreground">{{ props.detail }}</p>
                </div>
            </LabelScope>
            <template #actions>
                <Button variant="ghost" size="sm" @click="emit('close')">{{ props.dismissLabel }}</Button>
            </template>
        </Callout>
    </div>
</template>
