<script setup lang="ts">
import { FILTER_ALL, useTableState, type ColumnDef } from '@/composables/useTableState';
import { useToggleVisit } from '@/composables/useToggleVisit';
import { Link, router } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';
import {
    Badge,
    Button,
    Callout,
    DataTable,
    FilterBar,
    RelativeTime,
    ResultCount,
    SearchField,
    SelectField,
    StatusDot,
    Switch,
    type DataTableColumn,
    type RowMenuAction,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Pencil, Plus, Send, Trash2 } from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
    deliveryTone,
    OUTGOING_COPY,
    PING_SETTLE_MS,
    pingSettled,
    TEST_FAILED,
    TOGGLE_FAILED,
    webhookCountLabel,
    webhookEventLabel,
    type DeliveryRow,
    type WebhookRow,
} from '../webhooks';
import DeleteWebhookDialog from './DeleteWebhookDialog.vue';

/**
 * The „Ausgehend“ panel: every outgoing webhook with an on/off switch (V53), its latest deliveries
 * as links into the audit (V63) and a row menu with „Test senden“, „Bearbeiten“ and „Löschen“. The
 * URLs arrive redacted (V66). The note above the table says that a webhook receives every
 * organization's events (V64); the „Organisation“ column only names the owner.
 */
const props = defineProps<{
    webhooks: WebhookRow[];
}>();

const emit = defineEmits<{
    (e: 'open-delivery', id: string): void;
}>();

// Derived from the existing `enabled` prop. The values stay `1`/`0`, as in links already shared.
const activeOptions = [
    { value: '1', label: OUTGOING_COPY.yes },
    { value: '0', label: OUTGOING_COPY.no },
];

// The prefix keeps this table's query keys (`out_sort`, `out_q`, …) apart from the incoming one's.
const columns: ColumnDef<WebhookRow>[] = [
    { key: 'url', label: OUTGOING_COPY.columns.url },
    { key: 'organization', label: OUTGOING_COPY.columns.organization, sortValue: (row) => row.organization ?? '—' },
    { key: 'events', label: OUTGOING_COPY.columns.events, sortable: false },
    { key: 'has_secret', label: OUTGOING_COPY.columns.has_secret, sortValue: (row) => (row.has_secret ? OUTGOING_COPY.signed : '—') },
    { key: 'enabled', label: OUTGOING_COPY.columns.enabled, sortValue: (row) => (row.enabled ? OUTGOING_COPY.yes : OUTGOING_COPY.no) },
    { key: 'recent_deliveries', label: OUTGOING_COPY.columns.recent_deliveries, sortable: false },
];

const table = useTableState<WebhookRow>({
    rows: () => props.webhooks,
    columns,
    prefix: 'out',
    searchKeys: ['url'],
    defaultSort: { key: 'url', direction: 'asc' },
    filters: {
        enabled: {
            label: OUTGOING_COPY.activeFilter,
            options: activeOptions,
            match: (row, value) => row.enabled === (value === '1'),
        },
    },
});

// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['url', 'organization', 'events']);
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
const activeChoices = [{ value: FILTER_ALL, label: OUTGOING_COPY.allActive }, ...activeOptions];
const activeFilter = computed({
    get: () => table.filterValues.enabled.value || FILTER_ALL,
    set: (value: string) => table.setFilter('enabled', value === FILTER_ALL ? '' : value),
});

const countLabel = computed(() => webhookCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? OUTGOING_COPY.filteredEmpty : OUTGOING_COPY.empty));

// --- On/off (V53): instant, the switch shows the server's value and is busy while it travels. ---
const { pending: togglePending, toggle } = useToggleVisit(TOGGLE_FAILED);

function setEnabled(row: WebhookRow, enabled: boolean) {
    toggle(row.id, (callbacks) => router.patch(route('admin.webhooks.toggle', row.id), { enabled }, callbacks));
}

// --- Test ping (V53) ---
// `posting` is the request itself („Test wird eingereiht…“). `waiting` holds, per row, the ping ids
// it knew at the click: the row shows „Test · wird zugestellt“ until a new ping is among its
// deliveries. One reload after PING_SETTLE_MS fetches them; there is no polling after it, so the
// line also ends when that reload is done, whatever it brought.
const posting = ref<ReadonlySet<string>>(new Set());
const waiting = ref<ReadonlyMap<string, readonly string[]>>(new Map());
let settleTimer: ReturnType<typeof setTimeout> | undefined;

function pingIds(row: WebhookRow): string[] {
    return row.recent_deliveries.filter((d) => d.event === 'ping').map((d) => d.id);
}

function withoutId<T>(set: ReadonlySet<T>, id: T): Set<T> {
    const next = new Set(set);
    next.delete(id);
    return next;
}

function stopWaiting(id: string) {
    if (!waiting.value.has(id)) {
        return;
    }
    const next = new Map(waiting.value);
    next.delete(id);
    waiting.value = next;
}

function scheduleReload() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
        settleTimer = undefined;
        router.reload({
            only: ['webhooks', 'audit'],
            onFinish: () => (waiting.value = new Map()),
        });
    }, PING_SETTLE_MS);
}

function sendTest(row: WebhookRow) {
    if (posting.value.has(row.id)) {
        return;
    }

    const known = pingIds(row);
    const failed = () => {
        toast.error(TEST_FAILED);
        return false as const;
    };

    posting.value = new Set(posting.value).add(row.id);
    router.post(
        route('admin.webhooks.test', row.id),
        {},
        {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                waiting.value = new Map(waiting.value).set(row.id, known);
                scheduleReload();
            },
            onError: () => {
                failed();
            },
            onHttpException: failed,
            onNetworkError: failed,
            onFinish: () => (posting.value = withoutId(posting.value, row.id)),
        },
    );
}

// A row is done waiting as soon as its new ping is there, even before the reload (a sync queue).
watch(
    () => props.webhooks,
    (rows) => {
        for (const row of rows) {
            const known = waiting.value.get(row.id);
            if (known !== undefined && pingSettled(known, row.recent_deliveries)) {
                stopWaiting(row.id);
            }
        }
    },
);

onBeforeUnmount(() => clearTimeout(settleTimer));

// --- Row menu: test, edit, delete ---
function rowActions(row: WebhookRow): RowMenuAction[] {
    return [
        {
            label: posting.value.has(row.id) ? OUTGOING_COPY.testing : OUTGOING_COPY.test,
            icon: Send,
            handler: () => sendTest(row),
            disabled: !row.enabled || posting.value.has(row.id),
            ...(row.enabled ? {} : { hint: OUTGOING_COPY.testDisabledHint }),
        },
        // A relative path: brix routes an in-app path through the link door, an absolute URL would reload the page.
        { label: OUTGOING_COPY.edit, icon: Pencil, href: route('admin.webhooks.edit', row.id, false) },
        { label: OUTGOING_COPY.delete, icon: Trash2, danger: true, handler: () => askDelete(row) },
    ];
}

// --- Delete (V57). The target stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; url: string; events: string[] } | null>(null);

function askDelete(row: WebhookRow) {
    deleteTarget.value = { id: row.id, url: row.url, events: row.events };
    deleteOpen.value = true;
}

function openLabel(delivery: DeliveryRow): string {
    return OUTGOING_COPY.openDeliveryLabel(webhookEventLabel(delivery.event), delivery.delivered_at);
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-lg font-semibold">{{ OUTGOING_COPY.heading }}</h2>
            <Button as-child>
                <Link :href="route('admin.webhooks.create')">
                    <Plus class="size-4" />
                    {{ OUTGOING_COPY.add }}
                </Link>
            </Button>
        </div>

        <Callout tone="info">{{ OUTGOING_COPY.fanOut }}</Callout>

        <div class="flex flex-col gap-3">
            <FilterBar :label="OUTGOING_COPY.filterLabel">
                <template #search>
                    <SearchField
                        :model-value="table.search.value"
                        :placeholder="OUTGOING_COPY.searchPlaceholder"
                        :aria-label="OUTGOING_COPY.searchLabel"
                        @update:model-value="(value) => table.setSearch(value ?? '')"
                    />
                </template>
                <SelectField v-model="activeFilter" :options="activeChoices" :aria-label="OUTGOING_COPY.activeFilter" class="w-36" />
                <template #actions>
                    <Button v-if="table.hasActiveFilters.value" variant="ghost" size="sm" @click="table.reset()">{{ OUTGOING_COPY.reset }}</Button>
                </template>
                <template #count>
                    <ResultCount :shown="table.matchCount.value" :total="table.totalCount.value" :label="countLabel" />
                </template>
            </FilterBar>

            <DataTable
                :columns="headColumns"
                :rows="table.visibleRows.value"
                :row-key="(webhook: WebhookRow) => webhook.id"
                :row-label="(webhook: WebhookRow) => webhook.url"
                :row-actions="rowActions"
                :sort="sort"
                sort-cycle="asc-desc"
                :column-menu="false"
                :empty-text="emptyText"
                :aria-label="OUTGOING_COPY.heading"
                @update:sort="pressSort"
            >
                <template #cell:url="{ row }">
                    <span class="font-mono text-xs">{{ row.url }}</span>
                </template>
                <template #cell:organization="{ row }">
                    <span class="text-muted-foreground">{{ row.organization ?? '—' }}</span>
                </template>
                <template #cell:events="{ row }">
                    <span class="flex flex-wrap gap-1">
                        <Badge v-for="event in row.events" :key="event" tone="neutral">{{ webhookEventLabel(event) }}</Badge>
                    </span>
                </template>
                <template #cell:has_secret="{ row }">
                    <Badge v-if="row.has_secret" tone="info">{{ OUTGOING_COPY.signed }}</Badge>
                    <span v-else class="text-muted-foreground">—</span>
                </template>
                <template #cell:enabled="{ row }">
                    <Switch
                        :model-value="row.enabled"
                        :disabled="togglePending.has(row.id)"
                        :aria-label="OUTGOING_COPY.activeLabel(row.url)"
                        @update:model-value="(value: boolean) => setEnabled(row, value)"
                    />
                </template>
                <template #cell:recent_deliveries="{ row }">
                    <ul v-if="waiting.has(row.id) || row.recent_deliveries.length > 0" class="flex flex-col gap-1 text-xs">
                        <li v-if="waiting.has(row.id)">
                            <StatusDot :label="`${webhookEventLabel('ping')} ·`" tone="neutral" :state="OUTGOING_COPY.delivering" />
                        </li>
                        <li v-for="delivery in row.recent_deliveries" :key="delivery.id">
                            <button
                                type="button"
                                class="inline-flex items-center gap-1.5 rounded-sm text-left hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                :aria-label="openLabel(delivery)"
                                @click="emit('open-delivery', delivery.id)"
                            >
                                <Badge :tone="deliveryTone(delivery)">{{ delivery.status_code ?? '—' }}</Badge>
                                <span>{{ webhookEventLabel(delivery.event) }}</span>
                                <span v-if="delivery.delivered_at_iso !== null" class="text-muted-foreground">
                                    · <RelativeTime :datetime="delivery.delivered_at_iso" :focusable="false" />
                                </span>
                            </button>
                        </li>
                    </ul>
                    <span v-else class="text-muted-foreground">{{ OUTGOING_COPY.noDeliveries }}</span>
                </template>
            </DataTable>
        </div>

        <DeleteWebhookDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </div>
</template>
