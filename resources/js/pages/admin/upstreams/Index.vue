<script setup lang="ts">
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    DataTable,
    FilterBar,
    PageHeader,
    ResultCount,
    SearchField,
    SearchSelect,
    SelectField,
    StatusDot,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { UPSTREAM_POLICY_OPTIONS, UPSTREAM_TYPES, upstreamPolicyLabel } from '../groups/registryLinks';
import DeleteUpstreamDialog from './partials/DeleteUpstreamDialog.vue';
import { INDEX_COPY, upstreamCountLabel } from './upstreams';

interface UpstreamRow {
    id: string;
    group: string | null;
    group_id: string;
    type: 'composer' | 'npm' | 'python';
    url: string;
    policy: 'proxy' | 'strict';
    priority: number;
    enabled: boolean;
    has_auth: boolean;
    allowed_packages: string[];
}

interface GroupOption {
    id: string;
    name: string;
}

const props = defineProps<{
    upstreams: UpstreamRow[];
    groups: GroupOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/upstreams' }];

// Only these three types know upstreams. Their labels are the registry types' own.
const { options: registryTypeOptions, label: registryTypeLabel } = useRegistryTypes();
const typeOptions = computed(() => registryTypeOptions(UPSTREAM_TYPES));

const groupOptions = computed(() => props.groups.map((g) => ({ value: g.id, label: g.name })));

// Derived from the existing `enabled` prop: labels for the two values that boolean takes.
const activeOptions = [
    { value: 'yes', label: INDEX_COPY.yes },
    { value: 'no', label: INDEX_COPY.no },
];

const columns: ColumnDef<UpstreamRow>[] = [
    { key: 'group', label: INDEX_COPY.columns.group },
    { key: 'type', label: INDEX_COPY.columns.type },
    { key: 'url', label: INDEX_COPY.columns.url },
    { key: 'policy', label: INDEX_COPY.columns.policy },
    { key: 'priority', label: INDEX_COPY.columns.priority, sortAs: 'number' },
    { key: 'enabled', label: INDEX_COPY.columns.enabled, sortValue: (row) => (row.enabled ? INDEX_COPY.yes : INDEX_COPY.no) },
    { key: 'has_auth', label: INDEX_COPY.columns.has_auth, sortable: false },
];

const table = useTableState<UpstreamRow>({
    rows: () => props.upstreams,
    columns,
    searchKeys: ['url'],
    defaultSort: { key: 'url', direction: 'asc' },
    filters: {
        group: {
            label: INDEX_COPY.groupFilter,
            options: groupOptions.value,
            match: (row, value) => row.group_id === value,
        },
        type: {
            label: INDEX_COPY.typeFilter,
            options: typeOptions.value,
            match: (row, value) => row.type === value,
        },
        policy: {
            label: INDEX_COPY.policyFilter,
            options: UPSTREAM_POLICY_OPTIONS,
            match: (row, value) => row.policy === value,
        },
        active: {
            label: INDEX_COPY.activeFilter,
            options: activeOptions,
            match: (row, value) => (value === 'yes' ? row.enabled : !row.enabled),
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['group', 'url']);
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

const groupFilter = computed({
    get: () => table.filterValues.group.value || null,
    set: (value: string | number | null) => table.setFilter('group', value === null ? '' : String(value)),
});

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const ALL = 'all';
const typeChoices = computed(() => [{ value: ALL, label: INDEX_COPY.allTypes }, ...typeOptions.value]);
const policyChoices = [{ value: ALL, label: INDEX_COPY.allPolicies }, ...UPSTREAM_POLICY_OPTIONS];
const activeChoices = [{ value: ALL, label: INDEX_COPY.allActive }, ...activeOptions];

function selectFilter(key: 'type' | 'policy' | 'active') {
    return computed({
        get: () => table.filterValues[key].value || ALL,
        set: (value: string) => table.setFilter(key, value === ALL ? '' : value),
    });
}
const typeFilter = selectFilter('type');
const policyFilter = selectFilter('policy');
const activeFilter = selectFilter('active');

const countLabel = computed(() => upstreamCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- Delete (V45). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; url: string; typeLabel: string; registry: string | null } | null>(null);

function askDelete(row: UpstreamRow) {
    deleteTarget.value = { id: row.id, url: row.url, typeLabel: registryTypeLabel(row.type), registry: row.group };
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
                        <Link :href="route('admin.upstreams.create')">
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
                    <SearchSelect
                        v-model="groupFilter"
                        :options="groupOptions"
                        :placeholder="INDEX_COPY.groupFilter"
                        :aria-label="INDEX_COPY.groupFilter"
                        class="w-52"
                    />
                    <SelectField v-model="typeFilter" :options="typeChoices" :aria-label="INDEX_COPY.typeFilter" class="w-40" />
                    <SelectField v-model="policyFilter" :options="policyChoices" :aria-label="INDEX_COPY.policyFilter" class="w-40" />
                    <SelectField v-model="activeFilter" :options="activeChoices" :aria-label="INDEX_COPY.activeFilter" class="w-36" />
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
                    :row-key="(upstream: UpstreamRow) => upstream.id"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:group="{ row }">
                        <Link
                            v-if="row.group !== null"
                            :href="route('admin.groups.show', row.group_id)"
                            class="font-medium text-primary-on-wash hover:underline"
                            >{{ row.group }}</Link
                        >
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:type="{ row }"><TypeBadge :type="row.type" /></template>
                    <template #cell:url="{ row }">
                        <span class="font-mono">{{ row.url }}</span>
                    </template>
                    <template #cell:policy="{ row }">
                        <Badge :tone="row.policy === 'strict' ? 'warning' : 'neutral'">{{ upstreamPolicyLabel(row.policy) }}</Badge>
                    </template>
                    <template #cell:priority="{ row }">{{ row.priority }}</template>
                    <template #cell:enabled="{ row }">
                        <!-- brix's StatusDot prints a state word after any tone but success, and a blank `state` falls
                             back to its default word. A zero-width space is the only way to keep just "Nein". -->
                        <StatusDot
                            :label="row.enabled ? INDEX_COPY.yes : INDEX_COPY.no"
                            :tone="row.enabled ? 'success' : 'neutral'"
                            :state="row.enabled ? 'aktiv' : '\u200b'"
                        />
                    </template>
                    <template #cell:has_auth="{ row }">
                        <Badge v-if="row.has_auth" tone="info">{{ INDEX_COPY.token }}</Badge>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #actions="{ row }">
                        <Button as-child variant="ghost" size="icon" :aria-label="INDEX_COPY.editLabel">
                            <Link :href="route('admin.upstreams.edit', row.id)">
                                <Pencil class="size-4" />
                            </Link>
                        </Button>
                        <Button variant="ghost" size="icon" :aria-label="INDEX_COPY.deleteLabel" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <DeleteUpstreamDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
