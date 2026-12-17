<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REDELIVER_DISABLED, REDELIVER_FAILED, redeliverDialog } from '../webhooks';

/**
 * The redelivery question of a failed delivery (V53), naming the redacted URL. The tab owns `open`
 * and keeps `target` set while the dialog closes; the words live in their own ref, taken when the
 * dialog opens. A disabled webhook answers 409 and says so in the dialog, which stays open
 * (`useConfirmVisit`). The visit keeps the page's state, so a held secret reveal survives (V56).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; url: string; event: string; firstAt: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REDELIVER_FAILED,
    statusSentences: { 409: REDELIVER_DISABLED },
    onSuccess: () => emit('update:open', false),
});
const words = ref(redeliverDialog({ url: '', event: '', firstAt: '' }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = redeliverDialog(props.target);
            error.value = null;
        }
    },
    { immediate: true },
);

function onOpen(value: boolean) {
    guardOpen(value, (open) => emit('update:open', open));
}

function confirm() {
    const target = props.target;
    if (target === null) {
        return;
    }

    submit((callbacks) => router.post(route('admin.webhook-deliveries.redeliver', target.id), {}, { ...callbacks, preserveState: true }));
}
</script>

<template>
    <ConfirmDialog
        :open="props.open"
        tone="default"
        :title="words.title"
        :subject="words.subject"
        :description="words.description"
        :confirm-label="words.confirmLabel"
        :cancel-label="words.cancelLabel"
        :busy="busy"
        :error="error"
        @update:open="onOpen"
        @confirm="confirm"
    />
</template>
