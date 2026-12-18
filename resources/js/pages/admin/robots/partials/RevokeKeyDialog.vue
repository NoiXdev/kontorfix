<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REVOKE_KEY_FAILED, revokeKeyDialog } from '../robots';

/**
 * The key revoke question (V72). The index owns `open` and keeps `target` set while the dialog
 * closes. The words live in their own ref, taken when the dialog opens. A failure is said in the
 * dialog, which stays open (`useConfirmVisit`). The visit keeps the page's state, so a key still
 * held in the reveal survives the revoke (V56).
 */
const props = defineProps<{
    open: boolean;
    target: { robotId: string; keyId: string; key: string; robot: string; permission: string; lastUsed: string | null } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REVOKE_KEY_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(revokeKeyDialog({ key: '', robot: '', permission: '', lastUsed: null }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = revokeKeyDialog(props.target);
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

    submit((callbacks) => router.delete(route('admin.robots.keys.destroy', [target.robotId, target.keyId]), { ...callbacks, preserveState: true }));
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
