<script setup lang="ts">
import SecretReveal from '@/components/kontorfix/SecretReveal.vue';
import { useHeldFlash } from '@/composables/useHeldFlash';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { settingsCrumbs } from '@/lib/settingsNav';
import { createRevealHandoff, revealHandoffKey } from '@/pages/admin/webhooks/revealHandoff';
import { type SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    DataTable,
    EmptyState,
    FilterBar,
    RelativeTime,
    ResultCount,
    SearchField,
    SelectField,
    SettingsCard,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, nextTick, onMounted, provide, ref, watch } from 'vue';
import {
    API_KEY_STATUS_DEFAULT,
    API_KEYS_COPY as COPY,
    apiKeyStatusMatches,
    expiryCell,
    type ApiKeyRow,
} from './access';
import CreateApiKeyDialog from './partials/CreateApiKeyDialog.vue';
import RevokeApiKeyDialog from './partials/RevokeApiKeyDialog.vue';

const props = defineProps<{
    apiKeys: ApiKeyRow[];
    maxTtlDays: number;
    maxExpiresOn: string | null;
}>();

// --- The one-time reveal: held after the flash is gone, until „Schließen“ or the page is left. ---
// The revoke visit keeps the page's state, so revoking another row leaves the held key in place.
const page = usePage<SharedData>();
const { held: plainApiKey, clear: clearKey } = useHeldFlash(() => page.props.flash?.plainApiKey ?? null);
const reveal = ref<InstanceType<typeof SecretReveal> | null>(null);

async function showReveal() {
    await nextTick();
    reveal.value?.show();
}

// The new secret comes from the create dialog, so its scroll-and-focus waits until the dialog is
// gone (`revealHandoff`): the dialog's focus trap and return focus would win otherwise.
const handoff = createRevealHandoff(() => void showReveal());
provide(revealHandoffKey, handoff);

// The secret must not outlive this view in the history entry: Back would remount the page with it.
// Once `useHeldFlash` holds it, rewrite the current entry without it. The held value stays on screen,
// because a null prop is ignored.
async function dropFromHistory() {
    await nextTick();
    router.replaceProp('flash.plainApiKey', null);
}

watch(plainApiKey, (value) => {
    if (value !== null) {
        handoff.request();
        void dropFromHistory();
    }
});

onMounted(() => {
    if (plainApiKey.value !== null) {
        void showReveal();
        void dropFromHistory();
    }
});

// --- The table ---
const columns: ColumnDef<ApiKeyRow>[] = [
    { key: 'name', label: COPY.columns.name },
    { key: 'permission', label: COPY.columns.permission },
    // `last_used_at` is a relative string; the ISO value sorts.
    { key: 'last_used_at', label: COPY.columns.lastUsed, sortAs: 'date', sortValue: (row) => row.last_used_at_iso },
    // A revoked key sorts by the day it was revoked, where an active one has its expiry.
    { key: 'expires_at', label: COPY.columns.expires, sortAs: 'date', sortValue: (row) => (row.status === 'revoked' ? row.revoked_at_iso : row.expires_at) },
];

const table = useTableState<ApiKeyRow>({
    rows: () => props.apiKeys,
    columns,
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        // „Alle“ is the default, so a key revoked a moment ago stays in view.
        status: {
            label: COPY.filters.status,
            default: API_KEY_STATUS_DEFAULT,
            options: COPY.filters.statusOptions,
            match: (row, value) => apiKeyStatusMatches(row, value),
        },
        permission: {
            label: COPY.filters.permission,
            options: COPY.permissionChoices,
            match: (row, value) => row.permission === value,
        },
    },
});

const headColumns: DataTableColumn[] = columns.map((column) => ({ key: column.key, label: column.label, sortable: true }));

const sort = computed<TableSort>(() => (table.sortKey.value === null ? null : { column: table.sortKey.value, direction: table.sortDirection.value }));

function pressSort(next: TableSort) {
    if (next !== null) {
        table.toggleSort(next.column);
    }
}

const statusFilter = computed({
    get: () => table.filterValues.status.value,
    set: (value: string) => table.setFilter('status', value),
});

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const permissionChoices = [{ value: 'all', label: COPY.filters.all }, ...COPY.permissionChoices];
const permissionFilter = computed({
    get: () => table.filterValues.permission.value || 'all',
    set: (value: string) => table.setFilter('permission', value === 'all' ? '' : value),
});

const countLabel = computed(() =>
    table.matchCount.value !== table.totalCount.value ? COPY.countFiltered(table.matchCount.value, table.totalCount.value) : COPY.count(table.totalCount.value),
);

// A revoked row is greyed inside each cell: brix's DataTable has no row class.
function greyed(row: ApiKeyRow): string {
    return row.status === 'revoked' ? 'text-muted-foreground' : '';
}

// --- Create and revoke ---
const createOpen = ref(false);
const revokeOpen = ref(false);
const revokeTarget = ref<ApiKeyRow | null>(null);

function askRevoke(row: ApiKeyRow) {
    revokeTarget.value = row;
    revokeOpen.value = true;
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/api-keys')">
        <SettingsLayout wide>
            <SecretReveal
                v-if="plainApiKey !== null"
                :key="plainApiKey"
                ref="reveal"
                :title="COPY.reveal.title"
                :value="plainApiKey"
                :note="COPY.reveal.hint"
                :copy-label="COPY.reveal.label"
                :dismiss-label="COPY.reveal.dismiss"
                @close="clearKey"
            />

            <SettingsCard :title="COPY.card" :description="COPY.lead" class="relative">
                <!-- brix's SettingsCard has no slot for an action beside the title, so the button sits in its corner. -->
                <div v-if="apiKeys.length > 0" class="absolute end-3.5 top-2.5">
                    <Button size="sm" @click="createOpen = true">
                        <Plus class="size-4" />
                        {{ COPY.create }}
                    </Button>
                </div>

                <div class="flex flex-col gap-3 px-[18px] pb-[18px]">
                    <EmptyState v-if="apiKeys.length === 0" size="block" :title="COPY.empty" :description="COPY.emptyHint">
                        <template #actions>
                            <Button @click="createOpen = true">
                                <Plus class="size-4" />
                                {{ COPY.create }}
                            </Button>
                        </template>
                    </EmptyState>

                    <template v-else>
                        <FilterBar :label="COPY.filterLabel">
                            <template #search>
                                <SearchField
                                    :model-value="table.search.value"
                                    :placeholder="COPY.search"
                                    :aria-label="COPY.searchLabel"
                                    @update:model-value="(value) => table.setSearch(value ?? '')"
                                />
                            </template>
                            <SelectField v-model="statusFilter" :options="COPY.filters.statusOptions" :aria-label="COPY.filters.status" class="w-44" />
                            <SelectField v-model="permissionFilter" :options="permissionChoices" :aria-label="COPY.filters.permission" class="w-44" />
                            <template #actions>
                                <Button v-if="table.hasActiveFilters.value" variant="ghost" size="sm" @click="table.reset()">{{ COPY.reset }}</Button>
                            </template>
                            <template #count>
                                <ResultCount :shown="table.matchCount.value" :total="table.totalCount.value" :label="countLabel" />
                            </template>
                        </FilterBar>

                        <DataTable
                            :columns="headColumns"
                            :rows="table.visibleRows.value"
                            :row-key="(key: ApiKeyRow) => key.id"
                            :row-label="(key: ApiKeyRow) => key.name"
                            :sort="sort"
                            sort-cycle="asc-desc"
                            :column-menu="false"
                            :empty-text="COPY.noMatch"
                            :aria-label="COPY.card"
                            @update:sort="pressSort"
                        >
                            <template #cell:name="{ row }">
                                <span class="font-mono" :class="row.status === 'revoked' ? 'text-muted-foreground line-through' : ''">{{ row.name }}</span>
                            </template>
                            <template #cell:permission="{ row }">
                                <Badge :tone="row.permission === 'write' && row.status !== 'revoked' ? 'info' : 'neutral'">
                                    {{ COPY.permissionChoices.find((c) => c.value === row.permission)?.label }}
                                </Badge>
                            </template>
                            <template #cell:last_used_at="{ row }">
                                <RelativeTime v-if="row.last_used_at_iso !== null" :datetime="row.last_used_at_iso" :focusable="false" class="text-muted-foreground" />
                                <span v-else class="text-muted-foreground">{{ COPY.lastUsedNever }}</span>
                            </template>
                            <template #cell:expires_at="{ row }">
                                <span v-if="row.status === 'revoked'" class="inline-flex items-center gap-1.5">
                                    <Badge tone="neutral">{{ COPY.revoked }}</Badge>
                                    <RelativeTime v-if="row.revoked_at_iso !== null" :datetime="row.revoked_at_iso" :focusable="false" class="text-muted-foreground" />
                                </span>
                                <span v-else class="inline-flex items-center gap-1.5">
                                    <Badge v-if="expiryCell(row).badge === 'expired'" tone="danger">{{ COPY.expired }}</Badge>
                                    <span :class="row.expires_at === null || expiryCell(row).badge === 'expired' ? 'text-muted-foreground' : greyed(row)">{{ expiryCell(row).text }}</span>
                                </span>
                            </template>
                            <template #actions="{ row }">
                                <Button v-if="row.status !== 'revoked'" variant="ghost" size="icon" :aria-label="COPY.revokeLabel(row.name)" @click="askRevoke(row)">
                                    <Trash2 class="size-4 text-destructive" />
                                </Button>
                            </template>
                        </DataTable>
                    </template>
                </div>
            </SettingsCard>

            <CreateApiKeyDialog v-model:open="createOpen" :max-ttl-days="maxTtlDays" :max-expires-on="maxExpiresOn" />
            <RevokeApiKeyDialog v-model:open="revokeOpen" :target="revokeTarget" />
        </SettingsLayout>
    </AppLayout>
</template>
