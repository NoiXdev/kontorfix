<script setup lang="ts">
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { router, useForm } from '@inertiajs/vue3';
import { Button, ConfirmDialog, DataTable, FormField, Input, SelectField, type DataTableColumn } from '@noix-dev/brix-vue';
import { Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import {
    REMOVE_UPSTREAM_FAILED,
    removeUpstreamDialog,
    UPSTREAM_COPY,
    UPSTREAM_POLICY_OPTIONS,
    upstreamPolicyLabel,
    upstreamTypeOptions,
    type UpstreamPolicy,
    type UpstreamType,
} from '../registryLinks';
import { TAB_HEADINGS } from '../registryPage';

/**
 * The Upstreams tab of the registry page (V42, V43): the registry's upstreams with type and
 * policy as words, a removal asked about first, and the add form with every refusal under its
 * field. The URL is shown as the server sends it, credentials already redacted.
 */
interface UpstreamRow {
    id: string;
    type: string;
    url: string;
    policy: UpstreamPolicy;
}

const props = defineProps<{
    groupId: string;
    upstreams: UpstreamRow[];
}>();

const copy = UPSTREAM_COPY;

// The PackageType enum's own labels, shared to the frontend via Inertia.
const { label: registryTypeLabel } = useRegistryTypes();
const typeOptions = computed(() => upstreamTypeOptions(registryTypeLabel));

const columns: DataTableColumn[] = [
    { key: 'type', label: copy.type },
    { key: 'url', label: copy.url, cellClass: 'whitespace-normal break-words' },
    { key: 'policy', label: copy.policy },
];

// --- Add ---
// `useForm`, so each refusal shows under its field and the typed values stay for a correction.
const form = useForm({
    group_id: props.groupId,
    type: 'composer' as UpstreamType,
    url: '',
    policy: 'proxy' as UpstreamPolicy,
    auth_token: '',
    priority: 0 as number | string,
});

function add() {
    form.transform((data) => ({ ...data, auth_token: data.auth_token || null })).post(route('admin.upstreams.store'), {
        preserveScroll: true,
        onSuccess: () => form.reset(),
    });
}

// --- Remove (V42) ---
// The words live in their own ref, taken as the dialog opens, and `open` is a separate boolean:
// the dialog never changes or blanks while it closes.
const removeOpen = ref(false);
const removeTarget = ref<UpstreamRow | null>(null);
const removeWords = ref(removeUpstreamDialog(''));
const removing = ref(false);
const removeError = ref<string | null>(null);

function askRemove(upstream: UpstreamRow) {
    removeTarget.value = upstream;
    removeWords.value = removeUpstreamDialog(upstream.url);
    // A refusal belongs to the attempt that drew it, not to the next upstream asked about.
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
    router.delete(route('admin.upstreams.destroy', removeTarget.value.id), {
        preserveScroll: true,
        onStart: () => (removing.value = true),
        onSuccess: () => (removeOpen.value = false),
        // A refusal is said in the dialog, which stays open: a validation error, or the
        // organization-scope guard's 403, a page Inertia cannot show. Any other HTTP error
        // keeps Inertia's default handling (returning nothing leaves it alone).
        onError: () => (removeError.value = REMOVE_UPSTREAM_FAILED),
        onHttpException: (response) => {
            if (response.status === 403) {
                removeError.value = REMOVE_UPSTREAM_FAILED;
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
            :rows="props.upstreams"
            :row-key="(upstream: UpstreamRow) => upstream.id"
            :row-label="(upstream: UpstreamRow) => upstream.url"
            :sort="null"
            :column-menu="false"
            :empty-text="copy.empty"
            :aria-label="TAB_HEADINGS.upstreams"
        >
            <template #cell:type="{ row }">{{ registryTypeLabel(row.type) }}</template>
            <template #cell:url="{ row }">
                <span class="font-mono text-muted-foreground">{{ row.url }}</span>
            </template>
            <template #cell:policy="{ row }">{{ upstreamPolicyLabel(row.policy) }}</template>
            <template #actions="{ row }">
                <Button variant="ghost" size="icon" :aria-label="copy.remove" @click="askRemove(row)">
                    <Trash2 class="size-4 text-destructive" />
                </Button>
            </template>
        </DataTable>

        <form class="flex max-w-4xl flex-col gap-4" @submit.prevent="add">
            <div class="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_8rem_6.5rem]">
                <FormField v-slot="{ attrs }" :label="copy.type" :error="form.errors.type">
                    <SelectField v-bind="attrs" v-model="form.type" :options="typeOptions" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="copy.url" :error="form.errors.url">
                    <Input v-bind="attrs" v-model="form.url" :placeholder="copy.urlPlaceholder" autocomplete="off" class="font-mono" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="copy.policy" :error="form.errors.policy">
                    <SelectField v-bind="attrs" v-model="form.policy" :options="UPSTREAM_POLICY_OPTIONS" />
                </FormField>
                <FormField v-slot="{ attrs }" :label="copy.priority" :error="form.errors.priority">
                    <Input v-bind="attrs" v-model.number="form.priority" type="number" min="0" />
                </FormField>
            </div>
            <FormField v-slot="{ attrs }" :label="copy.authToken" optional :error="form.errors.auth_token" class="max-w-sm">
                <Input v-bind="attrs" v-model="form.auth_token" type="password" autocomplete="off" :placeholder="copy.authTokenPlaceholder" />
            </FormField>
            <div>
                <Button type="submit" :loading="form.processing">{{ copy.add }}</Button>
            </div>
        </form>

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
