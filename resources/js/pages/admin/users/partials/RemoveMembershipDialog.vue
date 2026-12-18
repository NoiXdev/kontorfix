<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REVOKE_ACCESS_FAILED, revokeAccessDialog } from '../memberships';

/**
 * Removes one membership from a user's side (V75, V81): the same words as the customer page's
 * detach (`revokeAccessDialog`). It assumes no host page: the caller owns `open` and passes the
 * person, the organization and the role in it, and keeps `target` set while the dialog closes.
 * A failure of any kind is said in the dialog.
 */
const props = defineProps<{
    open: boolean;
    target: { userId: string; name: string; email: string | null; organizationId: string; organizationName: string; role: string } | null;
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
                organization: target?.organizationName ?? '',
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

    submit((callbacks) => router.delete(route('admin.users.organizations.destroy', [target.userId, target.organizationId]), callbacks));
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
