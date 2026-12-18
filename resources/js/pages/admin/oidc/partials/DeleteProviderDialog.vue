<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_PROVIDER_FAILED, deleteProviderDialog } from '../oidc';

/**
 * The OIDC provider delete question (V75): names the SSO links that go with the provider and the
 * milder choice. The index owns `open` and keeps `target` set while the dialog closes. The words
 * live in their own ref, taken when the dialog opens. A failure is said in the dialog, which stays
 * open (`useConfirmVisit`).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; slug: string; issuer: string; identities: number } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_PROVIDER_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(deleteProviderDialog({ name: '', slug: '', issuer: '', identities: 0 }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = deleteProviderDialog(props.target);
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

    submit((callbacks) => router.delete(route('admin.oidc.destroy', target.id), callbacks));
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
