<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { FILTER_ALL, useTableState, type ColumnDef } from '@/composables/useTableState';
import { useToggleVisit } from '@/composables/useToggleVisit';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import { Link, router } from '@inertiajs/vue3';
import {
    Button,
    CopyButton,
    DataTable,
    Disclosure,
    FilterBar,
    RelativeTime,
    ResultCount,
    SearchField,
    SearchSelect,
    SelectField,
    Switch,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, RefreshCw, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { incomingWebhookProviderOptions } from '../webhookForm';
import { endpointCountLabel, incomingProviderLabel, INCOMING_COPY, LEGACY_SUMMARY, legacyStatus, TOGGLE_FAILED, type IncomingRow } from '../webhooks';
import DeleteIncomingDialog from './DeleteIncomingDialog.vue';
import RegenerateDialog from './RegenerateDialog.vue';

/**
 * The „Eingehend“ panel: one endpoint per git host or repository, each with its own secret, an
 * on/off switch (V53), regenerate and delete behind dialogs (V57), and the legacy shared endpoints
 * below. A new secret is revealed by the page above the tabs, not here.
 */
const props = defineProps<{
    incoming: IncomingRow[];
    legacy: { configured: boolean; urls: Record<string, string> };
}>();

// Derived from the existing `enabled` prop. The values stay `1`/`0`, as in links already shared.
const activeOptions = [
    { value: '1', label: INCOMING_COPY.yes },
    { value: '0', label: INCOMING_COPY.no },
];

// The prefix keeps this table's query keys (`in_sort`, `in_q`, …) apart from the outgoing one's.
const columns: ColumnDef<IncomingRow>[] = [
    { key: 'name', label: INCOMING_COPY.columns.name },
    { key: 'provider', label: INCOMING_COPY.columns.provider, sortValue: (row) => incomingProviderLabel(row.provider) },
    { key: 'url', label: INCOMING_COPY.columns.url },
    { key: 'enabled', label: INCOMING_COPY.columns.enabled, sortValue: (row) => (row.enabled ? INCOMING_COPY.yes : INCOMING_COPY.no) },
    { key: 'last_received_at', label: INCOMING_COPY.columns.last_received_at, sortAs: 'date', sortValue: (row) => row.last_received_at_iso },
];

const table = useTableState<IncomingRow>({
    rows: () => props.incoming,
    columns,
    prefix: 'in',
    searchKeys: ['name', 'url'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        provider: {
            label: INCOMING_COPY.providerFilter,
            options: incomingWebhookProviderOptions,
            match: (row, value) => row.provider === value,
        },
        enabled: {
            label: INCOMING_COPY.activeFilter,
            options: activeOptions,
            match: (row, value) => row.enabled === (value === '1'),
        },
    },
});

// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'url']);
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

const providerFilter = computed({
    get: () => table.filterValues.provider.value || null,
    set: (value: string | number | null) => table.setFilter('provider', value === null ? '' : String(value)),
});

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const activeChoices = [{ value: FILTER_ALL, label: INCOMING_COPY.allActive }, ...activeOptions];
const activeFilter = computed({
    get: () => table.filterValues.enabled.value || FILTER_ALL,
    set: (value: string) => table.setFilter('enabled', value === FILTER_ALL ? '' : value),
});

const countLabel = computed(() => endpointCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INCOMING_COPY.filteredEmpty : INCOMING_COPY.empty));

// --- On/off (V53): instant, the switch shows the server's value and is busy while it travels. ---
const { pending, toggle } = useToggleVisit(TOGGLE_FAILED);

function setEnabled(row: IncomingRow, enabled: boolean) {
    toggle(row.id, (callbacks) => router.patch(route('admin.incoming-webhooks.toggle', row.id), { enabled }, callbacks));
}

// --- Regenerate and delete (V57). Each target stays set while its dialog closes, so its words stay. ---
const regenerateOpen = ref(false);
const regenerateTarget = ref<{ id: string; name: string; providerLabel: string; lastReceived: string | null } | null>(null);

function askRegenerate(row: IncomingRow) {
    regenerateTarget.value = { id: row.id, name: row.name, providerLabel: incomingProviderLabel(row.provider), lastReceived: row.last_received_at };
    regenerateOpen.value = true;
}

const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; providerLabel: string } | null>(null);

function askDelete(row: IncomingRow) {
    deleteTarget.value = { id: row.id, name: row.name, providerLabel: incomingProviderLabel(row.provider) };
    deleteOpen.value = true;
}

const legacyRows = computed(() =>
    Object.entries(props.legacy.urls).map(([provider, url]) => ({ provider, label: incomingProviderLabel(provider), url })),
);
</script>

<template>
    <LabelScope :labels="COPY_LABELS_DE">
        <div class="flex flex-col gap-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="flex flex-col gap-1">
                    <h2 class="text-lg font-semibold">{{ INCOMING_COPY.heading }}</h2>
                    <p class="text-sm text-muted-foreground">{{ INCOMING_COPY.lead }}</p>
                </div>
                <Button as-child>
                    <Link :href="route('admin.incoming-webhooks.create')">
                        <Plus class="size-4" />
                        {{ INCOMING_COPY.add }}
                    </Link>
                </Button>
            </div>

            <div class="flex flex-col gap-3">
                <FilterBar :label="INCOMING_COPY.filterLabel">
                    <template #search>
                        <SearchField
                            :model-value="table.search.value"
                            :placeholder="INCOMING_COPY.searchPlaceholder"
                            :aria-label="INCOMING_COPY.searchLabel"
                            @update:model-value="(value) => table.setSearch(value ?? '')"
                        />
                    </template>
                    <SearchSelect
                        v-model="providerFilter"
                        :options="incomingWebhookProviderOptions"
                        :placeholder="INCOMING_COPY.providerFilter"
                        :aria-label="INCOMING_COPY.providerFilter"
                        class="w-44"
                    />
                    <SelectField v-model="activeFilter" :options="activeChoices" :aria-label="INCOMING_COPY.activeFilter" class="w-36" />
                    <template #actions>
                        <Button v-if="table.hasActiveFilters.value" variant="ghost" size="sm" @click="table.reset()">{{
                            INCOMING_COPY.reset
                        }}</Button>
                    </template>
                    <template #count>
                        <ResultCount :shown="table.matchCount.value" :total="table.totalCount.value" :label="countLabel" />
                    </template>
                </FilterBar>

                <DataTable
                    :columns="headColumns"
                    :rows="table.visibleRows.value"
                    :row-key="(hook: IncomingRow) => hook.id"
                    :row-label="(hook: IncomingRow) => hook.name"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INCOMING_COPY.heading"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <span class="font-semibold">{{ row.name }}</span>
                        <span v-if="!row.enabled" class="mt-0.5 block text-xs text-muted-foreground">{{ INCOMING_COPY.disabledNote }}</span>
                    </template>
                    <template #cell:provider="{ row }">{{ incomingProviderLabel(row.provider) }}</template>
                    <template #cell:url="{ row }">
                        <span class="inline-flex items-start gap-1">
                            <span class="font-mono text-xs">{{ row.url }}</span>
                            <CopyButton :value="row.url" :label="INCOMING_COPY.copyUrlLabel(row.name)" size="xs" />
                        </span>
                    </template>
                    <template #cell:enabled="{ row }">
                        <Switch
                            :model-value="row.enabled"
                            :disabled="pending.has(row.id)"
                            :aria-label="INCOMING_COPY.activeLabel(row.name)"
                            @update:model-value="(value: boolean) => setEnabled(row, value)"
                        />
                    </template>
                    <template #cell:last_received_at="{ row }">
                        <RelativeTime
                            v-if="row.last_received_at_iso !== null"
                            :datetime="row.last_received_at_iso"
                            :focusable="false"
                            class="text-muted-foreground"
                        />
                        <span v-else class="text-muted-foreground">{{ INCOMING_COPY.never }}</span>
                    </template>
                    <template #actions="{ row }">
                        <Button variant="ghost" size="icon" :aria-label="INCOMING_COPY.regenerateLabel(row.name)" @click="askRegenerate(row)">
                            <RefreshCw class="size-4" />
                        </Button>
                        <Button variant="ghost" size="icon" :aria-label="INCOMING_COPY.deleteLabel(row.name)" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>

            <Disclosure class="rounded-lg border border-border px-3 py-1">
                <template #summary>
                    {{ LEGACY_SUMMARY.before }}<code class="font-mono">{{ LEGACY_SUMMARY.code }}</code
                    >{{ LEGACY_SUMMARY.after }}
                </template>
                <div class="flex flex-col gap-2 pb-3">
                    <p class="text-sm text-muted-foreground">{{ legacyStatus(props.legacy.configured) }}</p>
                    <div class="grid grid-cols-[6rem_1fr] items-center gap-x-3 gap-y-1.5 text-sm">
                        <template v-for="entry in legacyRows" :key="entry.provider">
                            <span>{{ entry.label }}</span>
                            <span class="inline-flex min-w-0 items-center gap-1">
                                <span class="min-w-0 font-mono text-xs [overflow-wrap:break-word]">{{ entry.url }}</span>
                                <CopyButton :value="entry.url" :label="INCOMING_COPY.legacyCopyLabel(entry.label)" size="xs" />
                            </span>
                        </template>
                    </div>
                </div>
            </Disclosure>
        </div>

        <RegenerateDialog v-model:open="regenerateOpen" :target="regenerateTarget" />
        <DeleteIncomingDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </LabelScope>
</template>
