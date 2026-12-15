<script setup lang="ts">
import { router, usePage } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import { deletePackageDialog, keepsScrollAfterDelete } from '../adminPackages';

/**
 * The one way to delete a package (V22), for every host: the index row, the package page and
 * the Docker repository page. The host owns `open` and keeps `target` set while the dialog
 * closes, so the words never blank during the close animation.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const page = usePage();
const busy = ref(false);
const words = computed(() => deletePackageDialog(props.target?.name ?? ''));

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

    // The index keeps its scroll; a delete from the package page lands on the index, which
    // opens at the top rather than at the deleted page's scroll position.
    const from = page.component;
    router.delete(route('admin.packages.destroy', props.target.id), {
        preserveScroll: (next) => keepsScrollAfterDelete(from, next.component),
        onStart: () => (busy.value = true),
        onSuccess: () => emit('update:open', false),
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
        @update:open="onOpen"
        @confirm="confirm"
    />
</template>
