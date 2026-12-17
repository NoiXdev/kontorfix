<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import { Button, Callout, CopyField } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import { REVEAL_COPY } from '../webhooks';

/**
 * The one-time reveal of a new or regenerated incoming secret (V56). The index holds the value
 * (`useHeldFlash`) and clears it on „Schließen“. The secret is masked and still copies; the URL is
 * plain. `show()` scrolls the reveal into view and moves the focus to its heading, so a secret
 * regenerated far down the table is not shown out of sight.
 */
const props = defineProps<{
    secret: string;
    url: string;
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
                <span ref="heading" tabindex="-1" class="outline-none">{{ REVEAL_COPY.title }}</span>
            </template>
            <LabelScope :labels="COPY_LABELS_DE">
                <div class="flex flex-col gap-3">
                    <div class="flex flex-col gap-1">
                        <span class="text-xs text-muted-foreground">{{ REVEAL_COPY.url }}</span>
                        <CopyField :value="props.url" :label="REVEAL_COPY.copyUrl" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <span class="text-xs text-muted-foreground">{{ REVEAL_COPY.secret }}</span>
                        <CopyField :value="props.secret" :label="REVEAL_COPY.copySecret" masked once>
                            <template #warning>{{ REVEAL_COPY.note }}</template>
                        </CopyField>
                    </div>
                </div>
            </LabelScope>
            <template #actions>
                <Button variant="ghost" size="sm" @click="emit('close')">{{ REVEAL_COPY.dismiss }}</Button>
            </template>
        </Callout>
    </div>
</template>
