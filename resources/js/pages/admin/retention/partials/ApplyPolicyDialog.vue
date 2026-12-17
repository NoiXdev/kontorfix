<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { APPLY_FAILED, APPLY_RETRY_LABELS, applyPolicyDialog } from '../retentionPages';

/**
 * The apply question of the dry run (V50). The apply POST is synchronous: it removes the tags and
 * comes back with the counts flash, which the toasts show. While it runs the dialog stays open
 * with an indeterminate bar. A 5xx or a lost connection is a page Inertia cannot show, so the
 * sentence goes into the dialog, which stays open with nothing lost. The words are taken when the
 * dialog opens, so the reload after a success does not change them while it closes.
 */
const props = defineProps<{
    open: boolean;
    policy: { id: string; name: string };
    removed: number;
    truncated: number;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const busy = ref(false);
const error = ref<string | null>(null);
const words = ref(applyPolicyDialog(props.policy.name, props.removed, props.truncated));

watch(
    () => props.open,
    (open) => {
        if (open) {
            words.value = applyPolicyDialog(props.policy.name, props.removed, props.truncated);
            error.value = null;
        }
    },
);

function onOpen(value: boolean) {
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && busy.value) {
        return;
    }
    emit('update:open', value);
}

function confirm() {
    if (busy.value) {
        return;
    }

    error.value = null;
    // Set before the request goes out, so a second click cannot post twice.
    busy.value = true;
    router.post(
        route('admin.retention-policies.apply', props.policy.id),
        {},
        {
            preserveScroll: true,
            onSuccess: () => emit('update:open', false),
            onHttpException: (response) => {
                if (response.status >= 500) {
                    error.value = APPLY_FAILED;
                    return false;
                }
            },
            onNetworkError: () => {
                error.value = APPLY_FAILED;
                return false;
            },
            onFinish: () => (busy.value = false),
        },
    );
}
</script>

<template>
    <ConfirmDialog
        :open="props.open"
        tone="danger"
        :title="words.title"
        :description="words.description"
        :warning="words.warning"
        :confirm-label="error ? APPLY_RETRY_LABELS.confirm : words.confirmLabel"
        :cancel-label="error ? APPLY_RETRY_LABELS.cancel : words.cancelLabel"
        :busy="busy"
        :progress="null"
        :error="error"
        @update:open="onOpen"
        @confirm="confirm"
    />
</template>
