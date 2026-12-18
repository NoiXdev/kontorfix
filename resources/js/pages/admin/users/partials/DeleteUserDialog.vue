<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_USER_FAILED, deleteUserDialog } from '../users';

/**
 * The user delete question (V75). The list owns `open` and keeps `target` set while the dialog
 * closes. The words live in their own ref, taken when the dialog opens. The server's two refusals
 * (oneself, the last super-admin) arrive under the `user` error key and are said in the dialog,
 * which stays open (`useConfirmVisit`).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; email: string | null; organization: string | null; memberships: string[] } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_USER_FAILED,
    errorKeys: ['user'],
    onSuccess: () => emit('update:open', false),
});
const words = ref(deleteUserDialog({ name: '', email: null, organization: null, memberships: [] }));

watch(
    () => props.open,
    (open) => {
        if (open) {
            words.value = deleteUserDialog({
                name: props.target?.name ?? '',
                email: props.target?.email ?? null,
                organization: props.target?.organization ?? null,
                memberships: props.target?.memberships ?? [],
            });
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

    submit((callbacks) => router.delete(route('admin.users.destroy', target.id), callbacks));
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
