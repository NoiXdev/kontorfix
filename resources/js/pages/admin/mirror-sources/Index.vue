<script setup lang="ts">
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { FILTER_ALL, useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { packageCount } from '@/lib/counts';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    DataTable,
    FilterBar,
    PageHeader,
    RelativeTime,
    ResultCount,
    SearchField,
    SearchSelect,
    SelectField,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import DeleteSourceDialog from './partials/DeleteSourceDialog.vue';
import { deleteLabel, editLabel, INDEX_COPY, sourceCountLabel } from './mirrorSources';

interface MirrorSourceRow {
    id: string;
    name: string;
    type: 'composer' | 'npm' | 'python' | 'docker';
    // Userinfo is already `***` here; the full value only travels to the edit page.
    url: string;
    has_auth: boolean;
    organization: string | null;
    organization_id: string | null;
    packages_count: number | null;
    last_used_at: string | null;
    // Raw ISO timestamp: `last_used_at` is a relative string ("vor 3 Tagen") that Date.parse
    // cannot read, so sorting and the relative time use this one.
    last_used_at_iso: string | null;
}

const props = defineProps<{
    sources: MirrorSourceRow[];
    organizations: { id: string; name: string }[];
    types: { value: string; label: string }[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/mirror-sources' }];

const typeOptions = computed(() => props.types.map((t) => ({ value: t.value, label: t.label })));
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

function typeLabel(value: string): string {
    return props.types.find((t) => t.value === value)?.label ?? value;
}

const columns: ColumnDef<MirrorSourceRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'type', label: INDEX_COPY.columns.type, sortValue: (row) => typeLabel(row.type) },
    { key: 'url', label: INDEX_COPY.columns.url },
    { key: 'organization', label: INDEX_COPY.columns.organization },
    { key: 'has_auth', label: INDEX_COPY.columns.has_auth, sortable: false },
    { key: 'packages_count', label: INDEX_COPY.columns.packages_count, sortAs: 'number' },
    { key: 'last_used_at', label: INDEX_COPY.columns.last_used_at, sortAs: 'date', sortValue: (row) => row.last_used_at_iso },
];

const table = useTableState<MirrorSourceRow>({
    rows: () => props.sources,
    columns,
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        type: {
            label: INDEX_COPY.typeFilter,
            options: typeOptions.value,
            match: (row, value) => row.type === value,
        },
        org: {
            label: INDEX_COPY.organizationFilter,
            options: orgOptions.value,
            match: (row, value) => row.organization_id === value,
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'url', 'organization']);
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

const orgFilter = computed({
    get: () => table.filterValues.org.value || null,
    set: (value: string | number | null) => table.setFilter('org', value === null ? '' : String(value)),
});

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const typeChoices = computed(() => [{ value: FILTER_ALL, label: INDEX_COPY.allTypes }, ...typeOptions.value]);
const typeFilter = computed({
    get: () => table.filterValues.type.value || FILTER_ALL,
    set: (value: string) => table.setFilter('type', value === FILTER_ALL ? '' : value),
});

const countLabel = computed(() => sourceCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- Delete (V57). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; url: string; packagesCount: number } | null>(null);

function askDelete(row: MirrorSourceRow) {
    deleteTarget.value = { id: row.id, name: row.name, url: row.url, packagesCount: row.packages_count ?? 0 };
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
                        <Link :href="route('admin.mirror-sources.create')">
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
                    <SelectField v-model="typeFilter" :options="typeChoices" :aria-label="INDEX_COPY.typeFilter" class="w-48" />
                    <SearchSelect
                        v-model="orgFilter"
                        :options="orgOptions"
                        :placeholder="INDEX_COPY.organizationFilter"
                        :aria-label="INDEX_COPY.organizationFilter"
                        class="w-52"
                    />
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
                    :row-key="(source: MirrorSourceRow) => source.id"
                    :row-label="(source: MirrorSourceRow) => source.name"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <span class="font-medium">{{ row.name }}</span>
                    </template>
                    <template #cell:type="{ row }"><TypeBadge :type="row.type" /></template>
                    <template #cell:url="{ row }">
                        <span class="font-mono">{{ row.url }}</span>
                    </template>
                    <template #cell:organization="{ row }">{{ row.organization ?? '—' }}</template>
                    <template #cell:has_auth="{ row }">
                        <Badge v-if="row.has_auth" tone="info">{{ INDEX_COPY.token }}</Badge>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:packages_count="{ row }">
                        <span class="text-muted-foreground">{{ packageCount(row.packages_count ?? 0) }}</span>
                    </template>
                    <template #cell:last_used_at="{ row }">
                        <RelativeTime v-if="row.last_used_at_iso !== null" :datetime="row.last_used_at_iso" :focusable="false" class="text-muted-foreground" />
                        <span v-else class="text-muted-foreground">{{ INDEX_COPY.never }}</span>
                    </template>
                    <template #actions="{ row }">
                        <Button as-child variant="ghost" size="icon" :aria-label="editLabel(row.name)">
                            <Link :href="route('admin.mirror-sources.edit', row.id)">
                                <Pencil class="size-4" />
                            </Link>
                        </Button>
                        <Button variant="ghost" size="icon" :aria-label="deleteLabel(row.name)" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <DeleteSourceDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
