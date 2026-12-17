<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_CREDENTIAL_FAILED, deleteCredentialDialog } from '../gitCredentials';

/**
 * The git token delete question (V57). The index owns `open` and keeps `target` set while the
 * dialog closes. The words live in their own ref, taken when the dialog opens, so the dialog never
 * blanks during the close animation. A failure of any kind is said in the dialog, which stays
 * open (`useConfirmVisit`).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; providerLabel: string; host: string | null; packagesCount: number } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_CREDENTIAL_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(deleteCredentialDialog({ name: '', providerLabel: '', host: null, packagesCount: 0 }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = deleteCredentialDialog(props.target);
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

    submit((callbacks) => router.delete(route('admin.git-credentials.destroy', target.id), callbacks));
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
