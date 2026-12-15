<script setup lang="ts">
import { router, useForm } from '@inertiajs/vue3';
import { Button, ConfirmDialog, DataTable, FormField, Input, type DataTableColumn } from '@noix-dev/brix-vue';
import { Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';
import { DOMAIN_COPY, REMOVE_DOMAIN_FAILED, removeDomainDialog } from '../registryLinks';
import { TAB_HEADINGS } from '../registryPage';

/**
 * The Domains tab of the registry page (V42, V43): the registry's hostnames, a removal asked
 * about first, and the add form with the server's refusal under its field.
 *
 * Attaching a hostname is operator-only server-side (a hostname is an instance-wide, globally
 * unique claim), so anyone else reads the operator sentence in place of the form. Removing one
 * stays with the owning organization.
 */
interface DomainRow {
    id: string;
    hostname: string;
}

const props = defineProps<{
    groupId: string;
    domains: DomainRow[];
    canAttachDomain: boolean;
}>();

const copy = DOMAIN_COPY;

const columns: DataTableColumn[] = [{ key: 'hostname', label: copy.hostname, cellClass: 'whitespace-normal break-words' }];

// --- Add ---
// `useForm`, so a refusal shows under the field and the typed hostname stays for a correction.
const form = useForm({ group_id: props.groupId, hostname: '' });

function add() {
    form.post(route('admin.domains.store'), {
        preserveScroll: true,
        onSuccess: () => form.reset('hostname'),
    });
}

// --- Remove (V42) ---
// The words live in their own ref, taken as the dialog opens, and `open` is a separate boolean:
// the dialog never changes or blanks while it closes.
const removeOpen = ref(false);
const removeTarget = ref<DomainRow | null>(null);
const removeWords = ref(removeDomainDialog(''));
const removing = ref(false);
const removeError = ref<string | null>(null);

function askRemove(domain: DomainRow) {
    removeTarget.value = domain;
    removeWords.value = removeDomainDialog(domain.hostname);
    // A refusal belongs to the attempt that drew it, not to the next domain asked about.
    removeError.value = null;
    removeOpen.value = true;
}

function onRemoveOpen(value: boolean) {
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && removing.value) {
        return;
    }
    removeOpen.value = value;
}

function confirmRemove() {
    if (removeTarget.value === null || removing.value) {
        return;
    }

    removeError.value = null;
    router.delete(route('admin.domains.destroy', removeTarget.value.id), {
        preserveScroll: true,
        onStart: () => (removing.value = true),
        onSuccess: () => (removeOpen.value = false),
        // A refusal is said in the dialog, which stays open: a validation error, or the
        // organization-scope guard's 403, a page Inertia cannot show. Any other HTTP error
        // keeps Inertia's default handling (returning nothing leaves it alone).
        onError: () => (removeError.value = REMOVE_DOMAIN_FAILED),
        onHttpException: (response) => {
            if (response.status === 403) {
                removeError.value = REMOVE_DOMAIN_FAILED;
                return false;
            }
        },
        onFinish: () => (removing.value = false),
    });
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <DataTable
            :columns="columns"
            :rows="props.domains"
            :row-key="(domain: DomainRow) => domain.id"
            :row-label="(domain: DomainRow) => domain.hostname"
            :sort="null"
            :column-menu="false"
            :empty-text="copy.empty"
            :aria-label="TAB_HEADINGS.domains"
        >
            <template #cell:hostname="{ row }">
                <span class="font-mono">{{ row.hostname }}</span>
            </template>
            <template #actions="{ row }">
                <Button variant="ghost" size="icon" :aria-label="copy.remove" @click="askRemove(row)">
                    <Trash2 class="size-4 text-destructive" />
                </Button>
            </template>
        </DataTable>

        <form v-if="props.canAttachDomain" class="max-w-xl" @submit.prevent="add">
            <FormField v-slot="{ attrs }" :label="copy.hostname" :error="form.errors.hostname">
                <div class="flex gap-2">
                    <Input
                        v-bind="attrs"
                        v-model="form.hostname"
                        :placeholder="copy.hostnamePlaceholder"
                        autocomplete="off"
                        class="flex-1 font-mono"
                    />
                    <Button type="submit" :loading="form.processing">{{ copy.add }}</Button>
                </div>
            </FormField>
        </form>
        <p v-else class="text-sm text-muted-foreground">{{ copy.operatorOnly }}</p>

        <ConfirmDialog
            :open="removeOpen"
            tone="danger"
            :title="removeWords.title"
            :subject="removeWords.subject"
            :description="removeWords.description"
            :confirm-label="removeWords.confirmLabel"
            :cancel-label="removeWords.cancelLabel"
            :busy="removing"
            :error="removeError"
            @update:open="onRemoveOpen"
            @confirm="confirmRemove"
        />
    </div>
</template>
