<script setup lang="ts">
import GroupSheet from '@/components/kontorfix/GroupSheet.vue';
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
    SearchSelect,
    SelectField,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import DeleteRegistryDialog from './partials/DeleteRegistryDialog.vue';
import { INDEX_COPY, registryCountLabel } from './registries';

interface GroupRow {
    id: string;
    name: string;
    slug: string;
    // The registry's path, from App\Services\Registry\RegistryUrl — not rebuilt from `slug`,
    // which alone is only half of the address.
    url_path: string;
    public: boolean;
    portal_enabled: boolean;
    packages_count: number;
    // Assignments the viewer may not drop; above 0 the server refuses the delete (V36).
    shared_locked_count: number;
    domains: string[];
    organization: string | null;
    organization_id: string | null;
}

interface OrgOption {
    id: string;
    name: string;
    slug: string;
    // Whether this organization's customer portal exists at all — see
    // Organization::portal_enabled's docblock. Forwarded to the create sheet's hint.
    portal_enabled: boolean;
}

const props = defineProps<{
    groups: GroupRow[];
    organizations: OrgOption[];
    // The registry URL form with both slugs left open, from RegistryUrl::template().
    // Handed straight to the create sheet, which has no registry to ask about yet.
    registryUrlTemplate: string;
    // What the create sheet's "Standard (Betreiber)" option resolves to server-side — see
    // GroupSheet.vue's props of the same name for why this cannot be recomputed from
    // `organizations` alone.
    default_organization_id: string | null;
    default_organization_portal_enabled: boolean;
    // Whether the current caller may open admin.organizations.show — customer/organization
    // management is super-admin only (see EnsureSuperAdmin).
    can_manage_organization: boolean;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/groups' }];

const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

// The URL form as a human-readable label — the placeholders the backend left open, filled
// with words rather than with a shape guessed here.
const urlFormLabel = computed(() => props.registryUrlTemplate.replace('{organization}', '<organisation>').replace('{registry}', '<slug>'));

const visibilityOptions = [
    { value: 'public', label: INDEX_COPY.public },
    { value: 'private', label: INDEX_COPY.private },
];

const columns: ColumnDef<GroupRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    // The cell renders `url_path`, so the column has to sort and search on it too. Keyed on
    // `slug` the header said "Slug", the order followed the bare slug and a search for
    // "/r/acme" matched nothing — one thing shown, another ordered. Same fix as the
    // registries table on admin/organizations/Show.vue, whose header reads "URL".
    { key: 'url_path', label: INDEX_COPY.columns.url_path },
    { key: 'organization', label: INDEX_COPY.columns.organization },
    { key: 'domains', label: INDEX_COPY.columns.domains, sortable: false },
    { key: 'packages_count', label: INDEX_COPY.columns.packages_count, sortAs: 'number' },
    { key: 'public', label: INDEX_COPY.columns.public, sortValue: (row) => (row.public ? INDEX_COPY.public : INDEX_COPY.private) },
    { key: 'actions', label: INDEX_COPY.columns.actions, sortable: false },
];

const table = useTableState<GroupRow>({
    rows: () => props.groups,
    columns,
    // `url_path` contains the slug verbatim, so searching a bare slug still matches — and a
    // pasted "/r/acme/tools" now matches too, which is the form the table actually shows.
    searchKeys: ['name', 'url_path'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        org: {
            label: INDEX_COPY.orgFilter,
            options: orgOptions.value,
            match: (row, value) => row.organization_id === value,
        },
        visibility: {
            label: INDEX_COPY.visibilityFilter,
            options: visibilityOptions,
            match: (row, value) => (value === 'public' ? row.public : !row.public),
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// `sortable` is opt-in there, the reverse of `ColumnDef`. Long cells wrap instead of widening
// the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'url_path', 'domains']);
const headColumns: DataTableColumn[] = columns
    .filter((column) => column.key !== 'actions')
    .map((column) => ({
        key: column.key,
        label: column.label,
        sortable: column.sortable !== false,
        ...(WRAPPING.has(column.key) ? { cellClass: 'whitespace-normal break-words' } : {}),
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
const ALL = 'all';
const visibilityChoices = [{ value: ALL, label: INDEX_COPY.allVisibilities }, ...visibilityOptions];
const visibilityFilter = computed({
    get: () => table.filterValues.visibility.value || ALL,
    set: (value: string) => table.setFilter('visibility', value === ALL ? '' : value),
});

const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));
const countLabel = computed(() => registryCountLabel(table.matchCount.value, table.totalCount.value));

const sheetOpen = ref(false);

// --- Delete (V35, V36). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; url_path: string; shared_locked_count: number } | null>(null);

function askDelete(row: GroupRow) {
    deleteTarget.value = { id: row.id, name: row.name, url_path: row.url_path, shared_locked_count: row.shared_locked_count };
    deleteOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <!-- brix draws the description as plain text, so the URL form is no longer set in mono. -->
            <PageHeader :title="INDEX_COPY.title" :description="INDEX_COPY.lead(urlFormLabel)">
                <template #actions>
                    <Button @click="sheetOpen = true">
                        <Plus class="size-4" />
                        {{ INDEX_COPY.create }}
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
                        v-model="orgFilter"
                        :options="orgOptions"
                        :placeholder="INDEX_COPY.orgFilter"
                        :aria-label="INDEX_COPY.orgFilter"
                        class="w-52"
                    />
                    <SelectField v-model="visibilityFilter" :options="visibilityChoices" :aria-label="INDEX_COPY.visibilityFilter" class="w-48" />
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
                    :row-key="(group: GroupRow) => group.id"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <Link :href="route('admin.groups.show', row.id)" class="font-medium text-primary-on-wash hover:underline">{{
                            row.name
                        }}</Link>
                    </template>
                    <template #cell:url_path="{ row }">
                        <span class="font-mono">{{ row.url_path }}</span>
                    </template>
                    <template #cell:organization="{ row }">
                        <span class="text-muted-foreground">{{ row.organization ?? '—' }}</span>
                    </template>
                    <template #cell:domains="{ row }">
                        <span v-if="row.domains.length === 0" class="text-muted-foreground">—</span>
                        <ul v-else class="font-mono text-muted-foreground">
                            <li v-for="domain in row.domains" :key="domain">{{ domain }}</li>
                        </ul>
                    </template>
                    <template #cell:packages_count="{ row }">{{ row.packages_count }}</template>
                    <template #cell:public="{ row }">
                        <div class="flex flex-wrap items-center gap-1">
                            <Badge :tone="row.public ? 'success' : 'neutral'">{{ row.public ? INDEX_COPY.public : INDEX_COPY.private }}</Badge>
                            <Badge v-if="!row.portal_enabled" tone="neutral" :title="INDEX_COPY.collectionTitle">{{ INDEX_COPY.collection }}</Badge>
                        </div>
                    </template>
                    <template #actions="{ row }">
                        <Button variant="ghost" size="icon" :aria-label="INDEX_COPY.deleteLabel" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <GroupSheet
            v-model:open="sheetOpen"
            :organizations="props.organizations"
            :url-template="props.registryUrlTemplate"
            :default-organization-id="props.default_organization_id"
            :default-organization-portal-enabled="props.default_organization_portal_enabled"
            :can-manage-organization="props.can_manage_organization"
        />

        <DeleteRegistryDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
