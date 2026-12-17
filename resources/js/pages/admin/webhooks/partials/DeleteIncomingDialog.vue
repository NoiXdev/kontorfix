<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_INCOMING_FAILED, deleteIncomingDialog } from '../webhooks';

/**
 * The delete question of an incoming endpoint (V57). The tab owns `open` and keeps `target` set
 * while the dialog closes; the words live in their own ref, taken when the dialog opens. A failure
 * is said in the dialog, which stays open (`useConfirmVisit`). The visit keeps the page's state, so
 * a held secret reveal survives the delete (V56).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; providerLabel: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_INCOMING_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(deleteIncomingDialog({ name: '', providerLabel: '' }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = deleteIncomingDialog(props.target);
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

    submit((callbacks) => router.delete(route('admin.incoming-webhooks.destroy', target.id), { ...callbacks, preserveState: true }));
}
</script>

<template>
    <ConfirmDialog
        :open="props.open"
        tone="danger"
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
