<script setup lang="ts">
import { useTableState, type ColumnDef } from '@/composables/useTableState';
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
    SelectField,
    Tooltip,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import CreateOrganizationDialog from './partials/CreateOrganizationDialog.vue';
import DeleteOrganizationDialog from './partials/DeleteOrganizationDialog.vue';
import { canDelete, customerCountLabel, deleteLockedReason, INDEX_COPY, lockedActionLabel, TYPE_LABELS } from './organizations';

interface OrganizationRow {
    id: string;
    name: string;
    slug: string;
    is_operator: boolean;
    /** People only (V71); robots are counted apart and live on the robots page. */
    users_count: number;
    robots_count: number;
    groups_count: number;
}

const props = defineProps<{
    organizations: OrganizationRow[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/organizations' }];

// Derived from the existing `is_operator` prop: labels for the two values that field takes.
const typeOptions = [
    { value: 'operator', label: TYPE_LABELS.operator },
    { value: 'customer', label: TYPE_LABELS.customer },
];

const columns: ColumnDef<OrganizationRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'slug', label: INDEX_COPY.columns.slug },
    { key: 'is_operator', label: INDEX_COPY.columns.type, sortValue: (row) => (row.is_operator ? TYPE_LABELS.operator : TYPE_LABELS.customer) },
    { key: 'groups_count', label: INDEX_COPY.columns.groups, sortAs: 'number' },
    { key: 'users_count', label: INDEX_COPY.columns.users, sortAs: 'number' },
];

const table = useTableState<OrganizationRow>({
    rows: () => props.organizations,
    columns,
    searchKeys: ['name', 'slug'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        type: {
            label: INDEX_COPY.typeFilter,
            options: typeOptions,
            match: (row, value) => (value === 'operator' ? row.is_operator : !row.is_operator),
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'slug']);
const NUMERIC = new Set(['groups_count', 'users_count']);
const headColumns: DataTableColumn[] = columns.map((column) => ({
    key: column.key,
    label: column.label,
    sortable: column.sortable !== false,
    ...(NUMERIC.has(column.key) ? { align: 'right' as const } : {}),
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
const typeChoices = [{ value: ALL, label: INDEX_COPY.allTypes }, ...typeOptions];
const typeFilter = computed({
    get: () => table.filterValues.type.value || ALL,
    set: (value: string) => table.setFilter('type', value === ALL ? '' : value),
});

const countLabel = computed(() => customerCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

const createOpen = ref(false);

// --- Delete (V75). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; slug: string } | null>(null);

function askDelete(row: OrganizationRow) {
    deleteTarget.value = { id: row.id, name: row.name, slug: row.slug };
    deleteOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="INDEX_COPY.title">
                <template #actions>
                    <Button @click="createOpen = true">
                        <Plus class="size-4" />
                        {{ INDEX_COPY.add }}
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
                    <SelectField v-model="typeFilter" :options="typeChoices" :aria-label="INDEX_COPY.typeFilter" class="w-40" />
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
                    :row-key="(org: OrganizationRow) => org.id"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <Link :href="route('admin.organizations.show', row.id)" class="font-medium text-primary-on-wash hover:underline">{{
                            row.name
                        }}</Link>
                    </template>
                    <template #cell:slug="{ row }">
                        <span class="font-mono">{{ row.slug }}</span>
                    </template>
                    <template #cell:is_operator="{ row }">
                        <!-- brix 1.3.0 has no `brand` tone; `teal` is the primary wash, the mockup's Betreiber badge. -->
                        <Badge :tone="row.is_operator ? 'teal' : 'neutral'">{{
                            row.is_operator ? TYPE_LABELS.operator : TYPE_LABELS.customer
                        }}</Badge>
                    </template>
                    <template #cell:groups_count="{ row }">{{ row.groups_count }}</template>
                    <template #cell:users_count="{ row }">{{ row.users_count }}</template>
                    <template #actions="{ row }">
                        <span v-if="row.is_operator" class="text-muted-foreground">—</span>
                        <!-- A disabled button takes no focus, so the focusable wrapper is the tooltip's trigger and
                             keeps the reason reachable by keyboard. The server may still refuse (packages). -->
                        <Tooltip v-else-if="!canDelete(row)">
                            <template #trigger>
                                <span
                                    tabindex="0"
                                    role="group"
                                    :aria-label="lockedActionLabel(INDEX_COPY.deleteLabel(row.name), deleteLockedReason(row))"
                                    class="inline-flex rounded-md"
                                >
                                    <Button variant="ghost" size="icon" disabled :aria-label="INDEX_COPY.deleteLabel(row.name)">
                                        <Trash2 class="size-4" />
                                    </Button>
                                </span>
                            </template>
                            <template #content>{{ deleteLockedReason(row) }}</template>
                        </Tooltip>
                        <Button v-else variant="ghost" size="icon" :aria-label="INDEX_COPY.deleteLabel(row.name)" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <CreateOrganizationDialog v-model:open="createOpen" />
        <DeleteOrganizationDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
