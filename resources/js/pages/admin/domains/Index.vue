<script setup lang="ts">
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/vue3';
import {
    Button,
    Callout,
    DataTable,
    FilterBar,
    PageHeader,
    ResultCount,
    SearchField,
    SearchSelect,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { DOMAINS_COPY, domainCountLabel, domainsLead } from './domains';
import AddDomainDialog from './partials/AddDomainDialog.vue';
import RemoveDomainDialog from './partials/RemoveDomainDialog.vue';

interface DomainRow {
    id: string;
    hostname: string;
    group: string | null;
    group_id: string;
}

interface GroupOption {
    id: string;
    name: string;
}

const props = defineProps<{
    domains: DomainRow[];
    groups: GroupOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: DOMAINS_COPY.title, href: '/admin/domains' }];

const page = usePage<SharedData>();

// Attaching a hostname is operator-only server-side (routes/web.php). Mirror that here so
// a customer-org admin is not offered a form that can only ever return 403. Detaching
// stays available to the owning organization, so the table's delete button is unguarded.
const canAttach = computed(() => page.props.auth?.can?.super === true);

const lead = domainsLead();

const groupOptions = computed(() => props.groups.map((g) => ({ value: g.id, label: g.name })));

const columns: ColumnDef<DomainRow>[] = [
    { key: 'hostname', label: DOMAINS_COPY.columns.hostname },
    { key: 'group', label: DOMAINS_COPY.columns.group },
];

const table = useTableState<DomainRow>({
    rows: () => props.domains,
    columns,
    searchKeys: ['hostname'],
    defaultSort: { key: 'hostname', direction: 'asc' },
    filters: {
        group: {
            label: DOMAINS_COPY.registryFilter,
            options: groupOptions.value,
            match: (row, value) => row.group_id === value,
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const headColumns: DataTableColumn[] = columns.map((column) => ({
    key: column.key,
    label: column.label,
    sortable: true,
    cellClass: 'whitespace-normal break-words',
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

const countLabel = computed(() => domainCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? DOMAINS_COPY.filteredEmpty : DOMAINS_COPY.empty));

// --- Add (V47) ---
const addOpen = ref(false);

// --- Remove (V47). `removeTarget` stays set while the dialog closes, so its words stay. ---
const removeOpen = ref(false);
const removeTarget = ref<{ id: string; hostname: string; registry: string | null } | null>(null);

function askRemove(row: DomainRow) {
    removeTarget.value = { id: row.id, hostname: row.hostname, registry: row.group };
    removeOpen.value = true;
}
</script>

<template>
    <Head :title="DOMAINS_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="DOMAINS_COPY.title">
                <template #actions>
                    <Button v-if="canAttach" @click="addOpen = true">
                        <Plus class="size-4" />
                        {{ DOMAINS_COPY.add }}
                    </Button>
                </template>
            </PageHeader>

            <!-- PageHeader's `description` is a plain string, and the lead draws its address as code. -->
            <!-- It takes the header's own inset (p-3.5, sm:px-[18px]) so it lines up with the title. -->
            <p class="-mt-2 max-w-[70ch] px-3.5 text-[13.5px] text-muted-foreground sm:px-[18px]">
                {{ lead.before }}<code class="font-mono">{{ lead.code }}</code
                >{{ lead.after }}
            </p>

            <Callout v-if="!canAttach" tone="info">{{ DOMAINS_COPY.operatorOnly }}</Callout>

            <div class="flex flex-col gap-3">
                <FilterBar :label="DOMAINS_COPY.filterLabel">
                    <template #search>
                        <SearchField
                            :model-value="table.search.value"
                            :placeholder="DOMAINS_COPY.searchPlaceholder"
                            :aria-label="DOMAINS_COPY.searchLabel"
                            @update:model-value="(value) => table.setSearch(value ?? '')"
                        />
                    </template>
                    <SearchSelect
                        v-model="groupFilter"
                        :options="groupOptions"
                        :placeholder="DOMAINS_COPY.registryFilter"
                        :aria-label="DOMAINS_COPY.registryFilter"
                        class="w-52"
                    />
                    <template #actions>
                        <Button v-if="table.hasActiveFilters.value" variant="ghost" size="sm" @click="table.reset()">{{ DOMAINS_COPY.reset }}</Button>
                    </template>
                    <template #count>
                        <ResultCount :shown="table.matchCount.value" :total="table.totalCount.value" :label="countLabel" />
                    </template>
                </FilterBar>

                <DataTable
                    :columns="headColumns"
                    :rows="table.visibleRows.value"
                    :row-key="(domain: DomainRow) => domain.id"
                    :row-label="(domain: DomainRow) => domain.hostname"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="DOMAINS_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:hostname="{ row }">
                        <span class="font-mono">{{ row.hostname }}</span>
                    </template>
                    <template #cell:group="{ row }">
                        <Link
                            v-if="row.group !== null"
                            :href="route('admin.groups.show', row.group_id)"
                            class="font-medium text-primary-on-wash hover:underline"
                            >{{ row.group }}</Link
                        >
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #actions="{ row }">
                        <Button variant="ghost" size="icon" :aria-label="DOMAINS_COPY.removeLabel" @click="askRemove(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <AddDomainDialog v-if="canAttach" v-model:open="addOpen" :groups="props.groups" />
        <RemoveDomainDialog v-model:open="removeOpen" :target="removeTarget" />
    </AppLayout>
</template>
