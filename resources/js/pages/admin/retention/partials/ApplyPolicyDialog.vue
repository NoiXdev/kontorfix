<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { APPLY_FAILED, APPLY_RETRY_LABELS, applyPolicyDialog } from '../retentionPages';

/**
 * The apply question of the dry run (V50). The apply POST is synchronous: it removes the tags and
 * comes back with the counts flash, which the toasts show. While it runs the dialog stays open
 * with an indeterminate bar. A failure of any kind, a lost connection included, is said in the
 * dialog, which stays open with nothing lost and offers a retry (`useConfirmVisit`). The words are
 * taken when the dialog opens, so the reload after a success does not change them while it closes.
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

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: APPLY_FAILED,
    onSuccess: () => emit('update:open', false),
});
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
    guardOpen(value, (open) => emit('update:open', open));
}

function confirm() {
    submit((callbacks) => router.post(route('admin.retention-policies.apply', props.policy.id), {}, callbacks));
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
