<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { TRUST_FAILED, trustDialog } from '../oidc';

/**
 * The e-mail trust question (V85), asked in both directions. The index owns `open` and keeps
 * `target` set while the dialog closes; `target.next` is the value the switch asked for. The words
 * live in their own ref, taken when the dialog opens. A failure is said in the dialog, which stays
 * open (`useConfirmVisit`); the switch itself stays on the server's value until the visit lands.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; issuer: string; next: boolean } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: TRUST_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(trustDialog({ name: '', issuer: '', next: false }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = trustDialog(props.target);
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

    submit((callbacks) => router.patch(route('admin.oidc.trust', target.id), { trusts_email_claim: target.next }, callbacks));
}
</script>

<template>
    <ConfirmDialog
        :open="props.open"
        :tone="words.tone"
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
