<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { inject, onBeforeUnmount, ref, watch } from 'vue';
import { revealHandoffKey } from '@/composables/revealHandoff';
import { REGENERATE_FAILED, regenerateDialog } from '../webhooks';

/**
 * The regenerate question of an incoming endpoint (V57). The tab owns `open` and keeps `target`
 * set while the dialog closes; the words live in their own ref, taken when the dialog opens. A
 * failure is said in the dialog, which stays open (`useConfirmVisit`). The visit keeps the page's
 * state, so a reveal already held survives, and the new secret arrives as a flash the page holds.
 * That flash lands before `onSuccess` closes the dialog, so the page's reveal is held back
 * (`revealHandoff`) until the dialog is gone: `close-auto-focus` then cancels the return focus to
 * the row's button and lets the reveal scroll into view and take the focus.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; providerLabel: string; lastReceived: string | null } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: REGENERATE_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(regenerateDialog({ name: '', providerLabel: '', lastReceived: null }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = regenerateDialog(props.target);
            error.value = null;
        }
    },
    { immediate: true },
);

const handoff = inject(revealHandoffKey, null);
onBeforeUnmount(() => handoff?.release());

function onClosed(event: Event) {
    handoff?.release(event);
}

function onOpen(value: boolean) {
    guardOpen(value, (open) => emit('update:open', open));
}

function confirm() {
    const target = props.target;
    if (target === null) {
        return;
    }

    handoff?.hold();
    submit((callbacks) => router.post(route('admin.incoming-webhooks.regenerate', target.id), {}, { ...callbacks, preserveState: true }));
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
        @close-auto-focus="onClosed"
    />
</template>
