<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_POLICY_FAILED, DELETE_POLICY_REFUSED, deletePolicyDialog } from '../retentionPages';

/**
 * The policy delete question (V48). The index owns `open` and keeps `target` set while the dialog
 * closes. The words live in their own ref, taken when the dialog opens, so the dialog never blanks
 * during the close animation. A failure of any kind is said in the dialog, which stays open
 * (`useConfirmVisit`); a 409 (the instance default) has a sentence of its own.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_POLICY_FAILED,
    statusSentences: { 409: DELETE_POLICY_REFUSED },
    onSuccess: () => emit('update:open', false),
});
const words = ref(deletePolicyDialog(''));

watch(
    () => props.open,
    (open) => {
        if (open) {
            words.value = deletePolicyDialog(props.target?.name ?? '');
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

    submit((callbacks) => router.delete(route('admin.retention-policies.destroy', target.id), callbacks));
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
