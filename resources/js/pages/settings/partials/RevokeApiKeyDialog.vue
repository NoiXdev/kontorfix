<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { API_KEYS_COPY, revokeKeyWords, type ApiKeyRow, type RevokeWords } from '../access';

/**
 * The revoke question for a personal API key. The page owns `open` and keeps `target` set while
 * the dialog closes. The words live in their own ref, taken when the dialog opens, so the dialog
 * never blanks during the close animation. The route has no password gate: a refusal (403) or a
 * lost connection is said in the dialog, which stays open (`useConfirmVisit`). The visit keeps
 * the page's state, so a held one-time reveal survives revoking another row.
 */
type Target = Pick<ApiKeyRow, 'id' | 'name' | 'permission'>;

const props = defineProps<{
    open: boolean;
    target: Target | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: API_KEYS_COPY.revokeFailed,
    onSuccess: () => emit('update:open', false),
});

const words = ref<RevokeWords>(revokeKeyWords({ name: '', permission: 'read' }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = revokeKeyWords(props.target);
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

    submit((callbacks) => router.delete(route('api-keys.destroy', target.id), { ...callbacks, preserveState: true }));
}
</script>

<template>
    <ConfirmDialog
        :open="props.open"
        tone="danger"
        :title="words.title"
        :subject="`${words.subject} · ${words.detail}`"
        :description="words.body"
        :confirm-label="words.confirmLabel"
        :busy="busy"
        :error="error"
        @update:open="onOpen"
        @confirm="confirm"
    />
</template>
