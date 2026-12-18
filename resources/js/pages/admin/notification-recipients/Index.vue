<script setup lang="ts">
import { FILTER_ALL, useTableState, type ColumnDef } from '@/composables/useTableState';
import { useToggleVisit } from '@/composables/useToggleVisit';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import {
    Badge,
    Button,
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
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import DeleteRecipientDialog from './partials/DeleteRecipientDialog.vue';
import {
    activeLabel,
    deleteLabel,
    eventLabel,
    INDEX_COPY,
    recipientCountLabel,
    RECIPIENTS_LEAD,
    TOGGLE_RECIPIENT_FAILED,
} from './recipients';

interface RecipientRow {
    id: string;
    email: string;
    name: string | null;
    events: string[];
    enabled: boolean;
    organization: string | null;
}

const props = defineProps<{
    recipients: RecipientRow[];
    // The organization the digest cadence lives on; null in "all", where the lead links to the list.
    cadence_organization_id: string | null;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/notification-recipients' }];

// The events' labels come from the shared metadata, never from a list kept here.
const page = usePage<SharedData>();
const eventMeta = computed(() => page.props.notificationEventMeta ?? []);

// Where "Ausfall-Digest" leads: the cadence setting of the scoped organization, else the list.
const cadenceHref = computed(() =>
    props.cadence_organization_id !== null
        ? `${route('admin.organizations.show', props.cadence_organization_id)}#org-cadence`
        : route('admin.organizations.index'),
);

const activeOptions = [
    { value: '1', label: INDEX_COPY.yes },
    { value: '0', label: INDEX_COPY.no },
];

const columns: ColumnDef<RecipientRow>[] = [
    { key: 'email', label: INDEX_COPY.columns.email },
    { key: 'name', label: INDEX_COPY.columns.name, sortValue: (row) => row.name ?? '' },
    { key: 'organization', label: INDEX_COPY.columns.organization, sortValue: (row) => row.organization ?? '' },
    { key: 'events', label: INDEX_COPY.columns.events, sortable: false },
    { key: 'enabled', label: INDEX_COPY.columns.enabled, sortValue: (row) => (row.enabled ? INDEX_COPY.yes : INDEX_COPY.no) },
];

// The prefix keeps the query keys the page always had (`r_sort`, `r_q`, `r_enabled`).
const table = useTableState<RecipientRow>({
    rows: () => props.recipients,
    columns,
    prefix: 'r',
    searchKeys: ['email', 'name'],
    defaultSort: { key: 'email', direction: 'asc' },
    filters: {
        enabled: {
            label: INDEX_COPY.activeFilter,
            options: activeOptions,
            match: (row, value) => row.enabled === (value === '1'),
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['email', 'name', 'organization', 'events']);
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
const activeChoices = [{ value: FILTER_ALL, label: INDEX_COPY.allActive }, ...activeOptions];
const activeFilter = computed({
    get: () => table.filterValues.enabled.value || FILTER_ALL,
    set: (value: string) => table.setFilter('enabled', value === FILTER_ALL ? '' : value),
});

const countLabel = computed(() => recipientCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- Aktiv (V65): instant; the switch shows the server's value and is busy while it travels. ---
const { pending: togglePending, toggle } = useToggleVisit(TOGGLE_RECIPIENT_FAILED);

function setEnabled(row: RecipientRow, enabled: boolean) {
    toggle(row.id, (callbacks) => router.patch(route('admin.notification-recipients.update', row.id), { enabled }, callbacks));
}

// --- Delete (V57). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; email: string; name: string | null; organization: string | null } | null>(null);

function askDelete(row: RecipientRow) {
    deleteTarget.value = { id: row.id, email: row.email, name: row.name, organization: row.organization };
    deleteOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div>
                <!-- brix's `description` is a plain string; the lead holds a link, so it is drawn below the head. -->
                <PageHeader :title="INDEX_COPY.title">
                    <template #actions>
                        <Button as-child>
                            <Link :href="route('admin.notification-recipients.create')">
                                <Plus class="size-4" />
                                {{ INDEX_COPY.add }}
                            </Link>
                        </Button>
                    </template>
                </PageHeader>
                <p class="-mt-2 max-w-[70ch] px-3.5 text-[13.5px] text-muted-foreground sm:px-[18px]">
                    {{ RECIPIENTS_LEAD.before }}<Link :href="cadenceHref" class="underline underline-offset-2 hover:text-foreground">{{
                        RECIPIENTS_LEAD.link
                    }}</Link
                    >{{ RECIPIENTS_LEAD.after }}
                </p>
            </div>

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
                    :row-key="(recipient: RecipientRow) => recipient.id"
                    :row-label="(recipient: RecipientRow) => recipient.email"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:email="{ row }">
                        <span class="font-mono text-xs">{{ row.email }}</span>
                    </template>
                    <template #cell:name="{ row }">{{ row.name ?? '—' }}</template>
                    <template #cell:organization="{ row }">
                        <span class="text-muted-foreground">{{ row.organization ?? '—' }}</span>
                    </template>
                    <template #cell:events="{ row }">
                        <span v-if="row.events.length > 0" class="flex flex-wrap gap-1">
                            <Badge v-for="event in row.events" :key="event" tone="neutral">{{ eventLabel(eventMeta, event) }}</Badge>
                        </span>
                        <span v-else class="flex flex-col items-start gap-1">
                            <Badge tone="warning">{{ INDEX_COPY.noEvents }}</Badge>
                            <span class="text-xs text-muted-foreground">{{ INDEX_COPY.noMail }}</span>
                        </span>
                    </template>
                    <template #cell:enabled="{ row }">
                        <Switch
                            :model-value="row.enabled"
                            :disabled="togglePending.has(row.id)"
                            :aria-label="activeLabel(row.email)"
                            @update:model-value="(value: boolean) => setEnabled(row, value)"
                        />
                    </template>
                    <template #actions="{ row }">
                        <Button variant="ghost" size="icon" :aria-label="deleteLabel(row.email)" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <DeleteRecipientDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
