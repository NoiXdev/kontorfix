<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { ConfirmDialog } from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
import { DELETE_LABELS, DELETE_REFUSED, deleteRegistryDialog } from '../registries';

/**
 * The registry delete question (V35, V36). The index owns `open` and keeps `target` set while the
 * dialog closes, so the words never blank during the close animation.
 *
 * While the registry carries assignments the viewer may not drop (`shared_locked_count`), the
 * server refuses the delete, so the warning band says so up front and „Löschen“ stays shut.
 * „Abbrechen“ keeps working. Should the server refuse all the same (the count was stale), the
 * refusal is shown in place and the dialog stays open.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string; url_path: string; shared_locked_count: number } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const busy = ref(false);
const error = ref<string | null>(null);
const words = computed(() => deleteRegistryDialog(props.target?.name ?? '', props.target?.url_path ?? '', props.target?.shared_locked_count ?? 0));

// A refusal belongs to the attempt that drew it, not to the next registry asked about.
watch(
    () => props.open,
    (open) => {
        if (open) {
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

/**
 * brix gap: ConfirmDialog can only lock both buttons (`busy`), not the confirming one alone. Once
 * the panel is up, a blocked dialog disables its confirm button, found by brix's own hook; the
 * content is mounted afresh on every open, so nothing carries over to the next one. `confirm()`
 * refuses a blocked delete as well, so the request is never sent even if the hook moved.
 */
function onOpenAutoFocus(event: Event) {
    if (!words.value.blocked || !(event.target instanceof HTMLElement)) {
        return;
    }
    event.target.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.setAttribute('disabled', '');
}

function confirm() {
    if (props.target === null || busy.value || words.value.blocked) {
        return;
    }

    error.value = null;
    router.delete(route('admin.groups.destroy', props.target.id), {
        preserveScroll: true,
        onStart: () => (busy.value = true),
        onSuccess: () => emit('update:open', false),
        // The guard (V36) answers 403, a page Inertia cannot show: say it here. Any other HTTP
        // error keeps Inertia's default handling (returning nothing leaves it alone).
        onHttpException: (response) => {
            if (response.status === 403) {
                error.value = DELETE_REFUSED;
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
        :confirm-label="DELETE_LABELS.confirm"
        :cancel-label="DELETE_LABELS.cancel"
        :busy="busy"
        :error="error"
        @update:open="onOpen"
        @open-auto-focus="onOpenAutoFocus"
        @confirm="confirm"
    />
</template>
