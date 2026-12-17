<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REMOVE_DOMAIN_PAGE_FAILED, removeDomainPageDialog } from '../domains';

/**
 * The domain removal question (V47). The index owns `open` and keeps `target` set while the
 * dialog closes. The words live in their own ref, taken when the dialog opens, so the dialog never
 * blanks during the close animation. A validation error or a 403 or 5xx is said in the dialog,
 * which stays open.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; hostname: string; registry: string | null } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const busy = ref(false);
const error = ref<string | null>(null);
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
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && busy.value) {
        return;
    }
    emit('update:open', value);
}

function confirm() {
    if (props.target === null || busy.value) {
        return;
    }

    error.value = null;
    router.delete(route('admin.domains.destroy', props.target.id), {
        preserveScroll: true,
        onStart: () => (busy.value = true),
        onSuccess: () => emit('update:open', false),
        onError: () => (error.value = REMOVE_DOMAIN_PAGE_FAILED),
        onHttpException: (response) => {
            if (response.status === 403 || response.status >= 500) {
                error.value = REMOVE_DOMAIN_PAGE_FAILED;
                return false;
            }
        },
        onFinish: () => (busy.value = false),
    });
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
