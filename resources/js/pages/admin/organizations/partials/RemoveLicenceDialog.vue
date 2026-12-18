<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { REMOVE_LICENCE_FAILED, removeLicenceDialog } from '../organizations';

/**
 * The licence remove question (V75). The licences tab owns `open` and keeps `target` set while the
 * dialog closes; the words live in their own ref, taken when the dialog opens, so the dialog never
 * blanks during the close animation. A failure of any kind is said in the dialog, which stays open.
 */
const props = defineProps<{
    open: boolean;
    organizationId: string;
    organizationName: string;
    target: {
        package_id: string;
        package_name: string;
        version_min: string | null;
        version_max: string | null;
        available_until: string | null;
    } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REMOVE_LICENCE_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(removeLicenceDialog({ pkg: '', organization: '', min: null, max: null, until: null }));

watch(
    () => props.open,
    (open) => {
        if (open) {
            const target = props.target;
            words.value = removeLicenceDialog({
                pkg: target?.package_name ?? '',
                organization: props.organizationName,
                min: target?.version_min ?? null,
                max: target?.version_max ?? null,
                until: target?.available_until ?? null,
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

    submit((callbacks) => router.delete(route('admin.organizations.licences.destroy', [props.organizationId, target.package_id]), callbacks));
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
