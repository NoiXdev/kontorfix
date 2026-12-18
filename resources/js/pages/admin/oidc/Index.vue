<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    CopyButton,
    DataTable,
    FilterBar,
    PageHeader,
    ResultCount,
    SearchField,
    SelectField,
    Switch,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { copyRedirectLabel, deleteLabel, editLabel, INDEX_COPY, providerCountLabel, rotateLabel, rotateTitle, shortRedirectUri, trustSwitchLabel } from './oidc';
import DeleteProviderDialog from './partials/DeleteProviderDialog.vue';
import RotateSecretDialog from './partials/RotateSecretDialog.vue';
import TrustDialog from './partials/TrustDialog.vue';

type Role = 'member' | 'maintainer' | 'admin';

interface ProviderRow {
    id: string;
    name: string;
    slug: string;
    issuer: string;
    enabled: boolean;
    allow_registration: boolean;
    trusts_email_claim: boolean;
    has_secret: boolean;
    default_role: Role | null;
    default_organization_id: string | null;
    redirect_uri: string;
    identities_count: number;
}

const props = defineProps<{
    providers: ProviderRow[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/oidc' }];

// Derived from the existing `enabled` prop: labels for the two values that boolean takes.
const activeOptions = [
    { value: 'yes', label: INDEX_COPY.activeYes },
    { value: 'no', label: INDEX_COPY.activeNo },
];

const columns: ColumnDef<ProviderRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'issuer', label: INDEX_COPY.columns.issuer },
    { key: 'enabled', label: INDEX_COPY.columns.status, sortValue: (row) => (row.enabled ? INDEX_COPY.active : INDEX_COPY.off) },
    {
        key: 'allow_registration',
        label: INDEX_COPY.columns.registration,
        sortValue: (row) => (row.allow_registration ? INDEX_COPY.allowed : INDEX_COPY.blocked),
    },
    {
        key: 'trusts_email_claim',
        label: INDEX_COPY.columns.trust,
        sortValue: (row) => (row.trusts_email_claim ? INDEX_COPY.trusted : INDEX_COPY.notTrusted),
    },
    { key: 'redirect_uri', label: INDEX_COPY.columns.redirectUri, sortable: false },
];

const table = useTableState<ProviderRow>({
    rows: () => props.providers,
    columns,
    searchKeys: ['name', 'slug', 'issuer'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        active: {
            label: INDEX_COPY.activeFilter,
            options: activeOptions,
            match: (row, value) => (value === 'yes' ? row.enabled : !row.enabled),
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'issuer', 'redirect_uri']);
const headColumns: DataTableColumn[] = columns.map((column) => ({
    key: column.key,
    label: column.label,
    sortable: column.sortable !== false,
    ...(WRAPPING.has(column.key) ? { cellClass: 'whitespace-normal [overflow-wrap:break-word]' } : {}),
}));

const sort = computed<TableSort>(() => (table.sortKey.value === null ? null : { column: table.sortKey.value, direction: table.sortDirection.value }));

function pressSort(next: TableSort) {
    if (next !== null) {
        table.toggleSort(next.column);
    }
}

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const ALL = 'all';
const activeChoices = [{ value: ALL, label: INDEX_COPY.activeAll }, ...activeOptions];
const activeFilter = computed({
    get: () => table.filterValues.active.value || ALL,
    set: (value: string) => table.setFilter('active', value === ALL ? '' : value),
});

const countLabel = computed(() => providerCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- Trust (V85). The switch stays on the server's value; it asks, and the dialog sends. ---
const trustOpen = ref(false);
const trustTarget = ref<{ id: string; name: string; issuer: string; next: boolean } | null>(null);

function askTrust(row: ProviderRow) {
    trustTarget.value = { id: row.id, name: row.name, issuer: row.issuer, next: !row.trusts_email_claim };
    trustOpen.value = true;
}

// --- Rotate (V86) and delete (V75). Each target stays set while its dialog closes, so its words stay. ---
const rotateOpen = ref(false);
const rotateTarget = ref<{ id: string; name: string } | null>(null);

function askRotate(row: ProviderRow) {
    rotateTarget.value = { id: row.id, name: row.name };
    rotateOpen.value = true;
}

const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; slug: string; issuer: string; identities: number } | null>(null);

function askDelete(row: ProviderRow) {
    deleteTarget.value = { id: row.id, name: row.name, slug: row.slug, issuer: row.issuer, identities: row.identities_count };
    deleteOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="INDEX_COPY.title" :description="INDEX_COPY.lead">
                <template #actions>
                    <Button as-child>
                        <Link :href="route('admin.oidc.create')">
                            <Plus class="size-4" />
                            {{ INDEX_COPY.add }}
                        </Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="flex flex-col gap-3">
                <FilterBar :label="INDEX_COPY.filterLabel">
                    <template #search>
                        <SearchField
                            :model-value="table.search.value"
                            :placeholder="INDEX_COPY.searchPlaceholder"
                            :aria-label="INDEX_COPY.searchLabel"
                            @update:model-value="(value) => table.setSearch(value ?? '')"
                        />
                    </template>
                    <SelectField v-model="activeFilter" :options="activeChoices" :aria-label="INDEX_COPY.activeFilter" class="w-32" />
                    <template #actions>
                        <Button v-if="table.hasActiveFilters.value" variant="ghost" size="sm" @click="table.reset()">{{ INDEX_COPY.reset }}</Button>
                    </template>
                    <template #count>
                        <ResultCount :shown="table.matchCount.value" :total="table.totalCount.value" :label="countLabel" />
                    </template>
                </FilterBar>

                <DataTable
                    :columns="headColumns"
                    :rows="table.visibleRows.value"
                    :row-key="(provider: ProviderRow) => provider.id"
                    :row-label="(provider: ProviderRow) => provider.name"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <span class="font-medium">{{ row.name }}</span>
                        <br />
                        <span class="font-mono text-xs text-muted-foreground">{{ row.slug }}</span>
                    </template>
                    <template #cell:issuer="{ row }">
                        <span class="font-mono text-xs">{{ row.issuer }}</span>
                    </template>
                    <template #cell:enabled="{ row }">
                        <Badge :tone="row.enabled ? 'success' : 'neutral'">{{ row.enabled ? INDEX_COPY.active : INDEX_COPY.off }}</Badge>
                    </template>
                    <template #cell:allow_registration="{ row }">
                        <Badge :tone="row.allow_registration ? 'warning' : 'neutral'">{{
                            row.allow_registration ? INDEX_COPY.allowed : INDEX_COPY.blocked
                        }}</Badge>
                    </template>
                    <template #cell:trusts_email_claim="{ row }">
                        <span class="inline-flex items-center gap-2">
                            <Switch :model-value="row.trusts_email_claim" :aria-label="trustSwitchLabel(row.name)" @update:model-value="askTrust(row)" />
                            <Badge :tone="row.trusts_email_claim ? 'warning' : 'neutral'">{{
                                row.trusts_email_claim ? INDEX_COPY.trusted : INDEX_COPY.notTrusted
                            }}</Badge>
                        </span>
                    </template>
                    <template #cell:redirect_uri="{ row }">
                        <LabelScope :labels="COPY_LABELS_DE">
                            <span class="inline-flex items-start gap-1">
                                <span class="font-mono text-xs">{{ shortRedirectUri(row.redirect_uri) }}</span>
                                <CopyButton :value="row.redirect_uri" :label="copyRedirectLabel(row.name)" size="xs" />
                            </span>
                        </LabelScope>
                    </template>
                    <template #actions="{ row }">
                        <Button as-child variant="ghost" size="icon" :aria-label="editLabel(row.name)">
                            <Link :href="route('admin.oidc.edit', row.id)">
                                <Pencil class="size-4" />
                            </Link>
                        </Button>
                        <Button variant="ghost" size="icon" :aria-label="rotateLabel(row.name)" :title="rotateTitle(row.name)" @click="askRotate(row)">
                            <KeyRound class="size-4" />
                        </Button>
                        <Button variant="ghost" size="icon" :aria-label="deleteLabel(row.name)" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <TrustDialog v-model:open="trustOpen" :target="trustTarget" />
        <RotateSecretDialog v-model:open="rotateOpen" :target="rotateTarget" />
        <DeleteProviderDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
