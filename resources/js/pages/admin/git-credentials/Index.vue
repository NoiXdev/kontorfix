<script setup lang="ts">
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
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import CredentialTestPanel from './partials/CredentialTestPanel.vue';
import DeleteCredentialDialog from './partials/DeleteCredentialDialog.vue';
import { credentialCountLabel, deleteLabel, editLabel, INDEX_COPY, providerLabel, readOnlyNote, testLabel } from './gitCredentials';

interface CredentialRow {
    id: string;
    name: string;
    provider: string;
    host: string | null;
    username: string | null;
    organization: string | null;
    organization_id: string | null;
    packages_count: number | null;
    last_used_at: string | null;
    // Raw ISO timestamp: `last_used_at` is a relative string ("vor 3 Tagen") that Date.parse
    // cannot read, so sorting and the relative time use this one.
    last_used_at_iso: string | null;
    // False for a credential owned elsewhere but usable here (global, or explicitly
    // shared) — listed read-only, with no test/edit/delete action.
    is_own: boolean;
    badge: 'global' | 'shared' | null;
}

const props = defineProps<{
    credentials: CredentialRow[];
    organizations: { id: string; name: string }[];
    providers: { value: string; label: string; default_host: string | null }[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/git-credentials' }];

const providerOptions = computed(() => props.providers.map((p) => ({ value: p.value, label: p.label })));
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

const columns: ColumnDef<CredentialRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'provider', label: INDEX_COPY.columns.provider, sortValue: (row) => providerLabel(props.providers, row.provider) },
    { key: 'host', label: INDEX_COPY.columns.host },
    { key: 'organization', label: INDEX_COPY.columns.organization },
    { key: 'badge', label: INDEX_COPY.columns.badge, sortable: false },
    { key: 'packages_count', label: INDEX_COPY.columns.packages_count, sortAs: 'number' },
    { key: 'last_used_at', label: INDEX_COPY.columns.last_used_at, sortAs: 'date', sortValue: (row) => row.last_used_at_iso },
];

const table = useTableState<CredentialRow>({
    rows: () => props.credentials,
    columns,
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        provider: {
            label: INDEX_COPY.providerFilter,
            options: providerOptions.value,
            match: (row, value) => row.provider === value,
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
const WRAPPING = new Set(['name', 'host', 'organization']);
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
const providerChoices = computed(() => [{ value: FILTER_ALL, label: INDEX_COPY.allProviders }, ...providerOptions.value]);
const providerFilter = computed({
    get: () => table.filterValues.provider.value || FILTER_ALL,
    set: (value: string) => table.setFilter('provider', value === FILTER_ALL ? '' : value),
});

const countLabel = computed(() => credentialCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- Test (V59): one row open at a time; opening another starts it empty (the panel is keyed). ---
const testOpenFor = ref<string | null>(null);
const expandedKeys = computed(() => (testOpenFor.value === null ? [] : [testOpenFor.value]));

function toggleTest(id: string) {
    testOpenFor.value = testOpenFor.value === id ? null : id;
}

// The table's own caret asks for a change too; only a row with a test can open.
function onExpanded(keys: (string | number)[]) {
    const next = keys.map(String).find((key) => key !== testOpenFor.value);
    if (next === undefined) {
        testOpenFor.value = null;
    } else if (props.credentials.some((c) => c.id === next && c.is_own)) {
        testOpenFor.value = next;
    }
}

// --- Delete (V57). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; providerLabel: string; host: string | null; packagesCount: number } | null>(null);

function askDelete(row: CredentialRow) {
    deleteTarget.value = {
        id: row.id,
        name: row.name,
        providerLabel: providerLabel(props.providers, row.provider),
        host: row.host,
        packagesCount: row.packages_count ?? 0,
    };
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
                        <Link :href="route('admin.git-credentials.create')">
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
                    <SelectField v-model="providerFilter" :options="providerChoices" :aria-label="INDEX_COPY.providerFilter" class="w-48" />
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
                    :row-key="(credential: CredentialRow) => credential.id"
                    :row-label="(credential: CredentialRow) => credential.name"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :expanded-keys="expandedKeys"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                    @update:expanded-keys="onExpanded"
                >
                    <template #cell:name="{ row }">
                        <span class="font-medium">{{ row.name }}</span>
                    </template>
                    <template #cell:provider="{ row }">
                        <Badge tone="neutral">{{ providerLabel(providers, row.provider) }}</Badge>
                    </template>
                    <template #cell:host="{ row }">
                        <span v-if="row.host !== null" class="font-mono">{{ row.host }}</span>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:organization="{ row }">{{ row.organization ?? '—' }}</template>
                    <template #cell:badge="{ row }">
                        <Badge v-if="row.badge === 'global'" tone="info">{{ INDEX_COPY.global }}</Badge>
                        <Badge v-else-if="row.badge === 'shared'" tone="neutral">{{ INDEX_COPY.shared }}</Badge>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:packages_count="{ row }">
                        <span v-if="row.is_own && row.packages_count !== null" class="text-muted-foreground">{{ packageCount(row.packages_count) }}</span>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:last_used_at="{ row }">
                        <template v-if="row.is_own">
                            <RelativeTime v-if="row.last_used_at_iso !== null" :datetime="row.last_used_at_iso" :focusable="false" class="text-muted-foreground" />
                            <span v-else class="text-muted-foreground">{{ INDEX_COPY.never }}</span>
                        </template>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #actions="{ row }">
                        <template v-if="row.is_own">
                            <Button
                                variant="ghost"
                                size="sm"
                                :aria-expanded="testOpenFor === row.id"
                                :aria-label="testLabel(row.name)"
                                @click="toggleTest(row.id)"
                            >
                                <KeyRound class="size-4" />
                                {{ INDEX_COPY.test }}
                            </Button>
                            <Button as-child variant="ghost" size="icon" :aria-label="editLabel(row.name)">
                                <Link :href="route('admin.git-credentials.edit', row.id)">
                                    <Pencil class="size-4" />
                                </Link>
                            </Button>
                            <Button variant="ghost" size="icon" :aria-label="deleteLabel(row.name)" @click="askDelete(row)">
                                <Trash2 class="size-4 text-destructive" />
                            </Button>
                        </template>
                        <span v-else class="text-xs text-muted-foreground">{{ readOnlyNote(row.organization) }}</span>
                    </template>
                    <template #expanded="{ row }">
                        <CredentialTestPanel :key="row.id" :credential-id="row.id" :name="row.name" />
                    </template>
                </DataTable>
            </div>
        </div>

        <DeleteCredentialDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
