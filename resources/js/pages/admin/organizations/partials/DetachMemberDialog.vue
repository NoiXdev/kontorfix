<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { REVOKE_ACCESS_FAILED, revokeAccessDialog } from '@/pages/admin/users/memberships';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';

/**
 * The detach question (V75): it names the person and says what happens to their personal tokens.
 * The members tab owns `open` and keeps `target` set while the dialog closes; the words live in
 * their own ref, taken when the dialog opens. A failure of any kind is said in the dialog.
 */
const props = defineProps<{
    open: boolean;
    organizationId: string;
    organizationName: string;
    target: { id: string; name: string; email: string | null; role?: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REVOKE_ACCESS_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(revokeAccessDialog({ person: '', email: null, role: 'member', organization: '' }));

watch(
    () => props.open,
    (open) => {
        if (open) {
            const target = props.target;
            words.value = revokeAccessDialog({
                person: target?.name ?? '',
                email: target?.email ?? null,
                role: target?.role ?? 'member',
                organization: props.organizationName,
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

    submit((callbacks) => router.delete(route('admin.organizations.members.destroy', [props.organizationId, target.id]), callbacks));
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
