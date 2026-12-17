<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_POLICY_FAILED, DELETE_POLICY_REFUSED, deletePolicyDialog } from '../retentionPages';

/**
 * The policy delete question (V48). The index owns `open` and keeps `target` set while the dialog
 * closes. The words live in their own ref, taken when the dialog opens, so the dialog never blanks
 * during the close animation. A 409 (the instance default) or another error is a page Inertia
 * cannot show: the sentence goes into the dialog, which stays open.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const busy = ref(false);
const error = ref<string | null>(null);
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
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && busy.value) {
        return;
    }
    emit('update:open', value);
}

function confirm() {
    if (props.target === null || busy.value) {
        return;
    }

    error.value = null;
    router.delete(route('admin.retention-policies.destroy', props.target.id), {
        preserveScroll: true,
        onStart: () => (busy.value = true),
        onSuccess: () => emit('update:open', false),
        onHttpException: (response) => {
            error.value = response.status === 409 ? DELETE_POLICY_REFUSED : DELETE_POLICY_FAILED;
            return false;
        },
        onError: () => (error.value = DELETE_POLICY_FAILED),
        onFinish: () => (busy.value = false),
    });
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
