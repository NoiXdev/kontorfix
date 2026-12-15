<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DETACH_FAILED, detachDialog, type NameHolding } from '../packageAssignment';

/**
 * The question before a package leaves the registry (V42). Removing an assignment is the act
 * that may release the name to the upstream, so it no longer happens on one press.
 *
 * The host owns `open` and keeps `target` set while the dialog closes. The words live in their
 * own ref, taken when the dialog opens, so they never blank or change mid-close.
 */
const props = defineProps<{
    open: boolean;
    groupId: string;
    target: { id: string; name: string; holding: NameHolding } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const busy = ref(false);
const error = ref<string | null>(null);
const words = ref(detachDialog('', { ownedByRegistryOrg: false, type: '', typeLabel: '' }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = detachDialog(props.target.name, props.target.holding);
            // A refusal belongs to the attempt that drew it, not to the next package asked about.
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
    router.delete(route('admin.groups.packages.destroy', [props.groupId, props.target.id]), {
        preserveScroll: true,
        onStart: () => (busy.value = true),
        onSuccess: () => emit('update:open', false),
        // A refusal is said in the dialog, which stays open: a validation error, or the shared-
        // assignment guard's 403, a page Inertia cannot show. Any other HTTP error keeps
        // Inertia's default handling (returning nothing leaves it alone).
        onError: () => (error.value = DETACH_FAILED),
        onHttpException: (response) => {
            if (response.status === 403) {
                error.value = DETACH_FAILED;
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
        :warning="words.warning"
        :confirm-label="words.confirmLabel"
        :cancel-label="words.cancelLabel"
        :busy="busy"
        :error="error"
        @update:open="onOpen"
        @confirm="confirm"
    />
</template>
