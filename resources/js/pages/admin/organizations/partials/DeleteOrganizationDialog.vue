<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_ORGANIZATION_FAILED, deleteOrganizationDialog } from '../organizations';

/**
 * The customer delete question (V75). The index owns `open` and keeps `target` set while the
 * dialog closes. The words live in their own ref, taken when the dialog opens. The server's refusal
 * (what is still in the way) arrives under the `organization` error key and is said in the dialog,
 * which stays open (`useConfirmVisit`).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; slug: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_ORGANIZATION_FAILED,
    errorKeys: ['organization'],
    onSuccess: () => emit('update:open', false),
});
const words = ref(deleteOrganizationDialog({ name: '', slug: '' }));

watch(
    () => props.open,
    (open) => {
        if (open) {
            words.value = deleteOrganizationDialog({ name: props.target?.name ?? '', slug: props.target?.slug ?? '' });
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

    submit((callbacks) => router.delete(route('admin.organizations.destroy', target.id), callbacks));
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
