<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_ROBOT_FAILED, deleteRobotDialog } from '../robots';

/**
 * The robot delete question (V75): names the robot and how many live keys stop working. The index
 * owns `open` and keeps `target` set while the dialog closes. The words live in their own ref,
 * taken when the dialog opens. A failure is said in the dialog, which stays open
 * (`useConfirmVisit`). The visit keeps the page's state, so a key still held in the reveal
 * survives the delete (V56).
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; role: string; organization: string | null; activeKeys: number } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: DELETE_ROBOT_FAILED,
    onSuccess: () => emit('update:open', false),
});
const words = ref(deleteRobotDialog({ name: '', role: '', organization: null, activeKeys: 0 }));

watch(
    () => props.open,
    (open) => {
        if (open && props.target !== null) {
            words.value = deleteRobotDialog(props.target);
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

    submit((callbacks) => router.delete(route('admin.robots.destroy', target.id), { ...callbacks, preserveState: true }));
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
