<script setup lang="ts">
import { createRevealHandoff, revealHandoffKey } from '@/pages/admin/webhooks/revealHandoff';
import { type SharedData } from '@/types';
import { useForm, usePage } from '@inertiajs/vue3';
import { Button, Dialog, FormField, Input, SegmentedChoice } from '@noix-dev/brix-vue';
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import { clearKeyDraft, KEY_DIALOG, keyExpiryNote, readKeyDraft, writeKeyDraft, type KeyPermission } from '../robots';

/**
 * The key-issue dialog (V84). The index opens it from `?key={robotId}` and passes the robot that
 * id names (or `null`). The URL is the `Referer` the `password.confirm` detour returns to, so after
 * the password check the dialog is open again; the typed name and right come back from a
 * `sessionStorage` draft written on every input. Closing it (Abbrechen, Escape, a save) drops the
 * draft. The new key arrives as a flash the index holds; its reveal is shown once the dialog is
 * gone (`revealHandoff`), as after „Secret neu erzeugen“ on the webhooks page.
 */
const ROBOTS_PAGE = 'admin/robots/Index';
const page = usePage<SharedData>();

const props = defineProps<{
    robot: { id: string; name: string } | null;
    maxTtlDays: number;
}>();

const emit = defineEmits<{
    (e: 'close'): void;
}>();

const open = computed(() => props.robot !== null);
// Kept while the dialog closes, so its title does not blank during the animation.
const target = ref<{ id: string; name: string } | null>(null);

const form = useForm<{ name: string; permission: KeyPermission }>({
    name: '',
    permission: 'read',
});

const expiryNote = ref<string | null>(null);

// Reading `window.sessionStorage` itself throws where storage is blocked; then there is no draft.
function session(): Storage | null {
    try {
        return window.sessionStorage;
    } catch {
        return null;
    }
}

// Keyed by the id: a reload of the list hands in a new object for the same robot, which must not
// wipe what is being typed.
watch(
    () => props.robot?.id ?? null,
    (id) => {
        if (id === null || props.robot === null) {
            return;
        }
        target.value = { ...props.robot };
        const storage = session();
        const draft = storage === null ? null : readKeyDraft(storage, id);
        form.clearErrors();
        form.name = draft?.name ?? '';
        form.permission = draft?.permission ?? 'read';
        expiryNote.value = keyExpiryNote(props.maxTtlDays, page.props.serverToday);
    },
    { immediate: true },
);

function saveDraft() {
    const storage = session();
    if (props.robot !== null && storage !== null) {
        writeKeyDraft(storage, props.robot.id, { name: form.name, permission: form.permission });
    }
}

function setName(value: string | number | undefined) {
    form.name = value === undefined ? '' : String(value);
    saveDraft();
}

function setPermission(value: string) {
    form.permission = value === 'write' ? 'write' : 'read';
    saveDraft();
}

function close() {
    const storage = session();
    if (props.robot !== null && storage !== null) {
        clearKeyDraft(storage, props.robot.id);
    }
    emit('close');
}

function onOpen(value: boolean) {
    if (!value && !form.processing) {
        close();
    }
}

const handoff = inject(revealHandoffKey, null) ?? createRevealHandoff(() => undefined);
onBeforeUnmount(() => handoff.release());

function onClosed(event: Event) {
    handoff.release(event);
}

function submit() {
    const robot = props.robot;
    if (robot === null) {
        return;
    }

    handoff.hold();
    form.post(route('admin.robots.keys.store', robot.id), {
        preserveScroll: true,
        preserveState: true,
        // Without a fresh password the answer is the confirm page, which Inertia also counts as a
        // success: the draft must outlive that detour, so only an answer on this page closes.
        onSuccess: (page) => {
            if (page.component === ROBOTS_PAGE) {
                close();
            }
        },
    });
}
</script>

<template>
    <Dialog :open="open" :title="KEY_DIALOG.title(target?.name ?? '')" size="md" @update:open="onOpen" @close-auto-focus="onClosed">
        <form id="issue-robot-key-form" class="flex flex-col gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" :id="`key_name_${target?.id ?? ''}`" :label="KEY_DIALOG.name" :error="form.errors.name">
                <Input
                    v-bind="attrs"
                    :model-value="form.name"
                    :placeholder="KEY_DIALOG.namePlaceholder"
                    autocomplete="off"
                    class="font-mono"
                    @update:model-value="setName"
                />
            </FormField>
            <FormField v-slot="{ attrs }" :label="KEY_DIALOG.permission" :error="form.errors.permission">
                <SegmentedChoice
                    v-bind="attrs"
                    :model-value="form.permission"
                    :options="[...KEY_DIALOG.permissionOptions]"
                    :group-label="KEY_DIALOG.permission"
                    @update:model-value="setPermission"
                />
            </FormField>
            <p v-if="expiryNote !== null" class="text-sm text-muted-foreground">{{ expiryNote }}</p>
        </form>

        <template #footer>
            <Button variant="ghost" type="button" :disabled="form.processing" @click="close">{{ KEY_DIALOG.cancel }}</Button>
            <Button type="submit" form="issue-robot-key-form" :loading="form.processing">{{ KEY_DIALOG.submit }}</Button>
        </template>
    </Dialog>
</template>
