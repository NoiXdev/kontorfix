<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { Button, Callout, ConfirmDialog, Dialog } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { DELETE_LABELS, DELETE_REFUSED, deleteRegistryDialog } from '../registries';

/**
 * The registry delete question (V35, V36). The index owns `open` and keeps `target` set while the
 * dialog closes, so the words never blank during the close animation.
 *
 * While the registry carries assignments the viewer may not drop (`shared_locked_count`), the
 * server refuses the delete, so the dialog says so up front and „Löschen“ stays shut while
 * „Abbrechen“ keeps working. brix's ConfirmDialog can only lock both buttons (`busy`), so that
 * case is a plain brix `Dialog` with the same words, the refusal in a danger Callout and a
 * disabled „Löschen“. Should the server refuse all the same (the count was stale), the refusal is
 * shown in place and the dialog stays open.
 *
 * The words live in their own ref, taken when the dialog opens, and `open` is a separate boolean:
 * the dialog never blanks while it closes, and `blocked` never flips mid-close, so the dialog
 * drawn stays the one shown.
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
const words = ref(deleteRegistryDialog('', '', 0));

// Each opening takes the target's words; a refusal belongs to the attempt that drew it, not to
// the next registry asked about.
watch(
    () => props.open,
    (open) => {
        if (open) {
            words.value = deleteRegistryDialog(props.target?.name ?? '', props.target?.url_path ?? '', props.target?.shared_locked_count ?? 0);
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
    <Dialog
        v-if="words.blocked"
        :open="props.open"
        :title="words.title"
        :description="words.description"
        hide-close
        size="md"
        role="alertdialog"
        @update:open="onOpen"
    >
        <div class="flex flex-col gap-2.5">
            <p class="text-sm text-muted-foreground">{{ words.description }}</p>
            <p class="rounded-[10px] border border-border bg-muted/30 px-2.5 py-2 text-sm font-semibold">{{ words.subject }}</p>
            <Callout tone="danger">{{ words.warning }}</Callout>
        </div>
        <template #footer>
            <Button variant="outline" @click="onOpen(false)">{{ DELETE_LABELS.cancel }}</Button>
            <Button variant="destructive" disabled>{{ DELETE_LABELS.confirm }}</Button>
        </template>
    </Dialog>
    <ConfirmDialog
        v-else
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
        @confirm="confirm"
    />
</template>
