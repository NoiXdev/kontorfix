<script setup lang="ts">
import { formatDay } from '@/lib/dates';
import { Badge, Button, DataTable, Tooltip, type DataTableColumn } from '@noix-dev/brix-vue';
import { router } from '@inertiajs/vue3';
import { Pencil, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import LizenzEditor from '@/pages/admin/packages/partials/LizenzEditor.vue';
import { useLicencePreview } from '@/pages/admin/packages/partials/useLicencePreview';
import {
    editLicenceLabel,
    LICENCES_COPY,
    licenceDialogTitle,
    lockedActionLabel,
    NOTHING_LICENSABLE,
    removeLicenceLabel,
    versionWindow,
    type LicenceRow,
    type LicensablePackage,
} from '../organizations';
import RemoveLicenceDialog from './RemoveLicenceDialog.vue';

/**
 * The customer's licences (V79): the customer-page entry point over the same write surface the
 * package page's „Organisationen“ block uses (`Freigaben.vue`), through the organization-first
 * routes. The editor is the one both hosts share; the preview is `useLicencePreview`.
 */
const props = defineProps<{
    organization: { id: string; name: string };
    licences: LicenceRow[];
    licensablePackages: LicensablePackage[];
}>();

const columns: DataTableColumn[] = [
    { key: 'package_name', label: LICENCES_COPY.columns.package, cellClass: 'whitespace-normal [overflow-wrap:break-word]' },
    { key: 'window', label: LICENCES_COPY.columns.window },
    { key: 'available_until', label: LICENCES_COPY.columns.until },
];

// --- The licence editor dialog ---

type LicenceEditorMode = 'create' | 'edit';

const editorOpen = ref(false);
const editorMode = ref<LicenceEditorMode>('create');
const editorTarget = ref<LicenceRow | null>(null);
const editorErrors = ref<Record<string, string>>({});
const editorSaving = ref(false);

const editorInitial = computed(() => {
    const target = editorTarget.value;

    return target === null
        ? { id: null, availableUntil: '', versionMin: '', versionMax: '' }
        : {
              id: target.package_id,
              availableUntil: target.available_until ?? '',
              versionMin: target.version_min ?? '',
              versionMax: target.version_max ?? '',
          };
});

const editorOptions = computed(() => props.licensablePackages.map((p) => ({ value: p.id, label: p.name })));

function openEditor(row?: LicenceRow) {
    editorMode.value = row ? 'edit' : 'create';
    editorTarget.value = row ?? null;
    editorErrors.value = {};
    editorOpen.value = true;
}

const { preview, request: requestPreview, cancel: cancelPreview } = useLicencePreview();

/**
 * Asks the server what the entered window would do before it is written: comparing versions in the
 * browser needs ecosystem-aware ordering. The package comes from the picker (create) or the row.
 */
function fetchPreview(payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }) {
    if (payload.id === null) {
        cancelPreview();

        return;
    }

    requestPreview(route('admin.organizations.licences.preview', props.organization.id), { ...payload, package_id: payload.id });
}

function save(payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }) {
    editorSaving.value = true;
    editorErrors.value = {};

    const options = {
        preserveScroll: true,
        onSuccess: () => (editorOpen.value = false),
        onError: (errors: Record<string, string>) => {
            editorErrors.value = errors;
        },
        onFinish: () => {
            editorSaving.value = false;
        },
    };

    if (editorMode.value === 'create') {
        router.post(
            route('admin.organizations.licences.store', props.organization.id),
            {
                package_id: payload.id,
                available_until: payload.available_until,
                version_min: payload.version_min,
                version_max: payload.version_max,
            },
            options,
        );
    } else {
        const packageId = editorTarget.value?.package_id ?? '';
        router.put(
            route('admin.organizations.licences.update', [props.organization.id, packageId]),
            {
                available_until: payload.available_until,
                version_min: payload.version_min,
                version_max: payload.version_max,
            },
            options,
        );
    }
}

// --- The remove question ---

const removeOpen = ref(false);
const removeTarget = ref<LicenceRow | null>(null);

function askRemove(row: LicenceRow) {
    removeTarget.value = row;
    removeOpen.value = true;
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <div class="flex items-center justify-between gap-2">
            <h2 class="text-lg font-medium">{{ LICENCES_COPY.title }}</h2>
            <!-- A disabled button takes no focus, so the focusable wrapper is the tooltip's trigger. -->
            <Tooltip v-if="props.licensablePackages.length === 0">
                <template #trigger>
                    <span
                        tabindex="0"
                        role="group"
                        :aria-label="lockedActionLabel(LICENCES_COPY.add, NOTHING_LICENSABLE)"
                        class="inline-flex rounded-md"
                    >
                        <Button size="sm" disabled>{{ LICENCES_COPY.add }}</Button>
                    </span>
                </template>
                <template #content>{{ NOTHING_LICENSABLE }}</template>
            </Tooltip>
            <Button v-else size="sm" @click="openEditor()">{{ LICENCES_COPY.add }}</Button>
        </div>

        <p class="text-sm text-muted-foreground">{{ LICENCES_COPY.lead }}</p>

        <DataTable
            :columns="columns"
            :rows="props.licences"
            :row-key="(row: LicenceRow) => row.package_id"
            :row-label="(row: LicenceRow) => row.package_name"
            :sort="null"
            :column-menu="false"
            :empty-text="LICENCES_COPY.empty"
            :aria-label="LICENCES_COPY.title"
        >
            <template #cell:package_name="{ row }">
                <span class="font-mono">{{ row.package_name }}</span>
            </template>
            <template #cell:window="{ row }">
                <span class="font-mono">{{ versionWindow(row.version_min, row.version_max) }}</span>
            </template>
            <template #cell:available_until="{ row }">
                <template v-if="row.expired">
                    <Badge tone="danger" class="mr-1.5">{{ LICENCES_COPY.expired }}</Badge>
                    <span v-if="row.available_until" class="text-muted-foreground">{{ formatDay(row.available_until) }}</span>
                </template>
                <template v-else-if="row.available_until">{{ formatDay(row.available_until) }}</template>
                <span v-else class="text-muted-foreground">{{ LICENCES_COPY.unlimited }}</span>
            </template>
            <template #actions="{ row }">
                <Button variant="ghost" size="icon" :aria-label="editLicenceLabel(row.package_name)" @click="openEditor(row)">
                    <Pencil class="size-4" />
                </Button>
                <Button variant="ghost" size="icon" :aria-label="removeLicenceLabel(row.package_name)" @click="askRemove(row)">
                    <Trash2 class="size-4 text-destructive" />
                </Button>
            </template>
        </DataTable>

        <LizenzEditor
            v-model:open="editorOpen"
            :mode="editorMode"
            :title="licenceDialogTitle(editorMode, editorTarget?.package_name ?? '')"
            :picker-label="LICENCES_COPY.picker"
            :options="editorOptions"
            :initial="editorInitial"
            :errors="editorErrors"
            :saving="editorSaving"
            :preview="preview"
            @preview="fetchPreview"
            @submit="save"
        />

        <RemoveLicenceDialog
            v-model:open="removeOpen"
            :organization-id="props.organization.id"
            :organization-name="props.organization.name"
            :target="removeTarget"
        />
    </div>
</template>
