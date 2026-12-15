<script setup lang="ts">
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import StatusPill from '@/components/kontorfix/StatusPill.vue';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { useOperatorChannel, type PackagePayload } from '@/composables/useOperatorChannel';
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { mergeQuery } from '@/lib/listingQuery';
import { SYNC_STATUS_OPTIONS } from '@/lib/syncStatus';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';
import {
    Badge,
    Button,
    DataTable,
    EmptyState,
    FilterBar,
    PageHeader,
    Pagination,
    ResultCount,
    SearchField,
    SearchSelect,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import {
    hasActiveFilters,
    INDEX_COLUMNS,
    indexEmptyMessage,
    packageCountLabel,
    pageRangeLabel,
    pageToRepair,
    syncedToast,
    syncFailedToast,
} from './adminPackages';
import DeletePackageDialog from './partials/DeletePackageDialog.vue';

interface PackageRow {
    id: string;
    type: 'composer' | 'npm' | 'python';
    source_mode: 'publish' | 'git';
    name: string;
    sync_status: 'pending' | 'syncing' | 'synced' | 'failed';
    sync_error: string | null;
    groups_count: number;
    synced_at: string | null;
    is_abandoned: boolean;
    shared: boolean;
}

interface GroupOption {
    id: string;
    name: string;
    slug: string;
}

// Laravel's LengthAwarePaginator, 25 per page. `from`/`to` are null on a page without rows.
interface Paginated<T> {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
    from: number | null;
    to: number | null;
}

interface Filters {
    q: string | null;
    type: string | null;
    status: string | null;
    group: string | null;
    sort: string | null;
    direction: 'asc' | 'desc';
}

const props = defineProps<{
    packages: Paginated<PackageRow>;
    groups: GroupOption[];
    filters: Filters;
    registryTypes: string[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Pakete', href: '/admin/packages' }];

// Type metadata (labels) comes from the shared single source; only instance-enabled types are
// offered in the filter.
const { options: typeOptionsFor } = useRegistryTypes();
const typeOptions = computed(() => typeOptionsFor(props.registryTypes));
const statusOptions = SYNC_STATUS_OPTIONS.map((option) => ({ value: option.value, label: option.label }));
const groupOptions = computed(() => props.groups.map((g) => ({ value: g.id, label: g.name })));

// This listing paginates (25/page), so sorting or filtering the current page client-side would
// only reorder the 25 rows already on it. The whitelist and the ordering live in
// PackageController::index; mode 'server' hands back `packages.data` untouched. The filters
// live in `useTableState` too: it writes only its own keys through `mergeQuery`, so a filter
// keeps the sort, a sort keeps the filters, and both drop `page`. Search waits 250 ms there.
// `match` is never asked in server mode; the server filtered already.
const serverMatch = () => true;
const table = useTableState<PackageRow>({
    rows: () => props.packages.data,
    columns: [...INDEX_COLUMNS] as ColumnDef<PackageRow>[],
    mode: 'server',
    defaultSort: props.filters.sort ? { key: props.filters.sort, direction: props.filters.direction } : undefined,
    filters: {
        type: { label: 'Typ', options: [], match: serverMatch },
        status: { label: 'Status', options: [], match: serverMatch },
        group: { label: 'Registry', options: [], match: serverMatch },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// `sortable` is opt-in there, the reverse of `ColumnDef`.
const headColumns: DataTableColumn[] = INDEX_COLUMNS.filter((column) => column.key !== 'actions').map((column) => ({
    key: column.key,
    label: column.label,
    sortable: column.sortable !== false,
    // The status cell carries the sync error under the badge; it wraps instead of widening.
    ...(column.key === 'sync_status' ? { class: 'whitespace-normal break-words', minWidth: '10rem' } : {}),
}));

const sort = computed<TableSort>(() => (table.sortKey.value === null ? null : { column: table.sortKey.value, direction: table.sortDirection.value }));

function pressSort(next: TableSort) {
    if (next !== null) {
        table.toggleSort(next.column);
    }
}

function filterModel(name: 'type' | 'status' | 'group') {
    return computed({
        get: () => table.filterValues[name].value || null,
        set: (value: string | number | null) => table.setFilter(name, value === null ? '' : String(value)),
    });
}

const typeFilter = filterModel('type');
const statusFilter = filterModel('status');
const groupFilter = filterModel('group');

// What the bar holds now, for "Zurücksetzen" ...
const barFiltered = computed(() =>
    hasActiveFilters({
        q: table.search.value,
        type: table.filterValues.type.value,
        status: table.filterValues.status.value,
        group: table.filterValues.group.value,
    }),
);

// ... and what the server answered, for the empty row: the rows are the answer to these.
const empty = computed(() =>
    indexEmptyMessage(
        hasActiveFilters({
            q: props.filters.q ?? '',
            type: props.filters.type ?? '',
            status: props.filters.status ?? '',
            group: props.filters.group ?? '',
        }),
    ),
);

const countLabel = computed(() => packageCountLabel(props.packages));

// --- Pages (V21). A page the list no longer has (the last row of the last page deleted, an
// old link) is moved to the last page that exists, replacing the history entry. brix's pager
// asks for the same page when its inputs change, so both roads go through `repair`, which
// sends one visit per target. ---
let repairing: number | null = null;

function visitPage(page: number, replace: boolean) {
    router.get(route('admin.packages.index'), mergeQuery({ page: page > 1 ? String(page) : undefined }), {
        preserveState: true,
        replace,
        onFinish: () => {
            if (replace) {
                repairing = null;
            }
        },
    });
}

function repair() {
    const target = pageToRepair(props.packages.current_page, props.packages.last_page, props.packages.data.length);
    if (target === null || target === repairing) {
        return;
    }
    repairing = target;
    visitPage(target, true);
}

function onPage(page: number) {
    if (page === pageToRepair(props.packages.current_page, props.packages.last_page, props.packages.data.length)) {
        repair();
        return;
    }
    visitPage(page, false);
}

onMounted(repair);
watch(() => props.packages, repair);

// --- Live sync updates for super-admins (the composable decides who may subscribe), shown as
// toasts (V20), which gives them a live region. Only rows on this page change. ---
function applyStatus(p: PackagePayload) {
    const row = props.packages.data.find((pkg) => pkg.id === p.id);
    if (row) {
        row.sync_status = p.sync_status as PackageRow['sync_status'];
        row.sync_error = p.error ?? null;
    }
}

useOperatorChannel({
    onSynced: (p) => {
        applyStatus(p);
        toast.success(syncedToast(p.name));
    },
    onFailed: (p) => {
        applyStatus(p);
        toast.error(syncFailedToast(p.name));
    },
});

// --- Delete (V22). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string } | null>(null);

function askDelete(row: PackageRow) {
    deleteTarget.value = { id: row.id, name: row.name };
    deleteOpen.value = true;
}
</script>

<template>
    <Head title="Pakete" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader title="Pakete">
                <template #actions>
                    <Button as-child>
                        <Link :href="route('admin.packages.create')">
                            <Plus class="size-4" />
                            Paket hinzufügen
                        </Link>
                    </Button>
                </template>
            </PageHeader>

            <div class="flex flex-col gap-3">
                <FilterBar label="Pakete filtern">
                    <template #search>
                        <SearchField
                            :model-value="table.search.value"
                            placeholder="Name suchen…"
                            aria-label="Nach Name suchen"
                            @update:model-value="(value) => table.setSearch(value ?? '')"
                        />
                    </template>
                    <SearchSelect v-model="typeFilter" :options="typeOptions" placeholder="Alle Typen" aria-label="Typ" class="w-40" />
                    <SearchSelect v-model="statusFilter" :options="statusOptions" placeholder="Alle Status" aria-label="Status" class="w-44" />
                    <SearchSelect v-model="groupFilter" :options="groupOptions" placeholder="Alle Registries" aria-label="Registry" class="w-52" />
                    <template #actions>
                        <Button v-if="barFiltered" variant="ghost" size="sm" @click="table.reset()">Zurücksetzen</Button>
                    </template>
                    <template #count>
                        <ResultCount :shown="props.packages.data.length" :total="props.packages.total" :label="countLabel" />
                    </template>
                </FilterBar>

                <DataTable
                    :columns="headColumns"
                    :rows="props.packages.data"
                    :row-key="(pkg: PackageRow) => pkg.id"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="empty.title"
                    aria-label="Pakete"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <div class="flex flex-wrap items-center gap-2 font-mono">
                            <Link :href="route('admin.packages.show', row.id)" class="font-medium text-primary-on-wash hover:underline">{{
                                row.name
                            }}</Link>
                            <Badge v-if="row.is_abandoned" tone="warning" class="font-sans">verwaist</Badge>
                        </div>
                    </template>
                    <template #cell:type="{ row }">
                        <div class="flex items-center gap-2">
                            <TypeBadge :type="row.type" />
                            <SharedBadge v-if="row.shared" />
                        </div>
                    </template>
                    <template #cell:sync_status="{ row }">
                        <!-- The error is on view, not in a tooltip (V22): small danger text that wraps. -->
                        <div class="flex flex-col items-start gap-1">
                            <StatusPill :status="row.sync_status" />
                            <span
                                v-if="row.sync_status === 'failed' && row.sync_error"
                                class="text-xs break-words whitespace-normal text-destructive"
                                >{{ row.sync_error }}</span
                            >
                        </div>
                    </template>
                    <template #cell:groups_count="{ row }">{{ row.groups_count }}</template>
                    <template #cell:synced_at="{ row }">
                        <span class="text-muted-foreground">{{ row.synced_at ?? '—' }}</span>
                    </template>
                    <template #actions="{ row }">
                        <Button variant="ghost" size="icon" aria-label="Paket löschen" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                    <!-- brix's EmptyState always draws a description (its own words when given
                         none), so the unfiltered empty list, which has no hint, is the plain row. -->
                    <template v-if="empty.hint !== null" #empty>
                        <EmptyState variant="no-results" title-as="h2" :title="empty.title" :description="empty.hint" />
                    </template>
                    <template v-if="props.packages.last_page > 1" #footer>
                        <Pagination
                            :current-page="props.packages.current_page"
                            :last-page="props.packages.last_page"
                            :total="props.packages.total"
                            :per-page="props.packages.per_page"
                            :range-label="pageRangeLabel"
                            page-buttons
                            @update:page="onPage"
                        />
                    </template>
                </DataTable>
            </div>
        </div>

        <DeletePackageDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
