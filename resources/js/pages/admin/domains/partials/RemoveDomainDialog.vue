<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REMOVE_DOMAIN_PAGE_FAILED, removeDomainPageDialog } from '../domains';

/**
 * The domain removal question (V47). The index owns `open` and keeps `target` set while the
 * dialog closes. The words live in their own ref, taken when the dialog opens, so the dialog never
 * blanks during the close animation. A failure of any kind is said in the dialog, which stays
 * open (`useConfirmVisit`).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; hostname: string; registry: string | null } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REMOVE_DOMAIN_PAGE_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(removeDomainPageDialog('', null));

watch(
    () => props.open,
    (open) => {
        if (open) {
            words.value = removeDomainPageDialog(props.target?.hostname ?? '', props.target?.registry ?? null);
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

    submit((callbacks) => router.delete(route('admin.domains.destroy', target.id), callbacks));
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
