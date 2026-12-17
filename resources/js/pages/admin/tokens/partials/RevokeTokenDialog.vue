<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { type TokenAbilityChoice } from '@/pages/portal/portalTokens';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REVOKE_TOKEN_FAILED, REVOKE_TOKEN_FORBIDDEN, revokeTokenDialog } from '../tokens';

/**
 * The token revoke question (V57). The index owns `open` and keeps `target` set while the dialog
 * closes. The words live in their own ref, taken when the dialog opens, so the dialog never blanks
 * during the close animation. A refusal is said in the dialog, which stays open (`useConfirmVisit`).
 * The visit keeps the page's state, so the one-time token reveal survives the revoke (V56).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; organization: string | null; group: string | null; ability: TokenAbilityChoice } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REVOKE_TOKEN_FAILED,
    statusSentences: { 403: REVOKE_TOKEN_FORBIDDEN },
    onSuccess: () => emit('update:open', false),
});
const words = ref(revokeTokenDialog({ name: '', organization: null, group: null, ability: 'read' }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = revokeTokenDialog(props.target);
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

    submit((callbacks) => router.delete(route('admin.tokens.destroy', target.id), { ...callbacks, preserveState: true }));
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
