<script setup lang="ts">
import SecretReveal from '@/components/kontorfix/SecretReveal.vue';
import { useHeldFlash } from '@/composables/useHeldFlash';
import { FILTER_ALL, useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { settingsCrumbs } from '@/lib/settingsNav';
import { abilityLabel } from '@/pages/portal/portalTokens';
import { createRevealHandoff, revealHandoffKey } from '@/pages/admin/webhooks/revealHandoff';
import { type SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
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
    expiryCell,
    tokenScopeLabel,
    TOKENS_COPY as COPY,
    type TokenGroup,
    type TokenHome,
    type TokenRow,
} from './access';
import CreateTokenDialog from './partials/CreateTokenDialog.vue';
import RevokeTokenDialog from './partials/RevokeTokenDialog.vue';

const props = defineProps<{
    tokens: TokenRow[];
    groups: TokenGroup[];
    home: TokenHome | null;
    tokenTtlDays: number;
}>();

// --- The one-time reveal: held after the flash is gone, until „Schließen“ or the page is left. ---
// The revoke visit keeps the page's state, so revoking another row leaves the held token in place.
const page = usePage<SharedData>();
const { held: plainTextToken, clear: clearToken } = useHeldFlash(() => page.props.flash?.plainTextToken ?? null);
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
    router.replaceProp('flash.plainTextToken', null);
}

watch(plainTextToken, (value) => {
    if (value !== null) {
        handoff.request();
        void dropFromHistory();
    }
});

onMounted(() => {
    if (plainTextToken.value !== null) {
        void showReveal();
        void dropFromHistory();
    }
});

// --- The table ---
const columns: ColumnDef<TokenRow>[] = [
    { key: 'name', label: COPY.columns.name },
    { key: 'scope', label: COPY.columns.scope, sortValue: (row) => tokenScopeLabel(row) },
    { key: 'ability', label: COPY.columns.right, sortValue: (row) => abilityLabel(row.ability) },
    { key: 'expires_at', label: COPY.columns.expires, sortAs: 'date' },
    // `last_used_at` is a relative string; the ISO value sorts.
    { key: 'last_used_at', label: COPY.columns.lastUsed, sortAs: 'date', sortValue: (row) => row.last_used_at_iso },
];

const abilityOptions = [
    { value: 'read', label: abilityLabel('read') },
    { value: 'publish', label: abilityLabel('publish') },
];

const table = useTableState<TokenRow>({
    rows: () => props.tokens,
    columns,
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        ability: {
            label: COPY.filters.right,
            options: abilityOptions,
            match: (row, value) => row.ability === value,
        },
    },
});

// Prose cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const headColumns: DataTableColumn[] = columns.map((column) => ({
    key: column.key,
    label: column.label,
    sortable: true,
    ...(column.key === 'scope' ? { cellClass: 'whitespace-normal [overflow-wrap:break-word]' } : {}),
}));

const sort = computed<TableSort>(() => (table.sortKey.value === null ? null : { column: table.sortKey.value, direction: table.sortDirection.value }));

function pressSort(next: TableSort) {
    if (next !== null) {
        table.toggleSort(next.column);
    }
}

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const abilityChoices = [{ value: FILTER_ALL, label: COPY.filters.all }, ...abilityOptions];
const abilityFilter = computed({
    get: () => table.filterValues.ability.value || FILTER_ALL,
    set: (value: string) => table.setFilter('ability', value === FILTER_ALL ? '' : value),
});

const countLabel = computed(() =>
    table.matchCount.value !== table.totalCount.value ? COPY.countFiltered(table.matchCount.value, table.totalCount.value) : COPY.count(table.totalCount.value),
);

// --- Create and revoke ---
const createOpen = ref(false);
const revokeOpen = ref(false);
const revokeTarget = ref<TokenRow | null>(null);

function askRevoke(row: TokenRow) {
    revokeTarget.value = row;
    revokeOpen.value = true;
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/tokens')">
        <SettingsLayout wide>
            <SecretReveal
                v-if="plainTextToken !== null"
                :key="plainTextToken"
                ref="reveal"
                :title="COPY.reveal.title"
                :value="plainTextToken"
                :note="COPY.reveal.hint"
                :copy-label="COPY.reveal.label"
                :dismiss-label="COPY.reveal.dismiss"
                @close="clearToken"
            />

            <SettingsCard :title="COPY.card" :description="COPY.lead" class="relative">
                <!-- brix's SettingsCard has no slot for an action beside the title, so the button sits in its corner. -->
                <div v-if="home !== null && tokens.length > 0" class="absolute end-3.5 top-2.5">
                    <Button size="sm" @click="createOpen = true">
                        <Plus class="size-4" />
                        {{ COPY.create }}
                    </Button>
                </div>

                <div class="flex flex-col gap-3 px-[18px] pb-[18px]">
                    <Callout v-if="home === null" tone="neutral" :title="COPY.noHome.title">{{ COPY.noHome.body }}</Callout>

                    <EmptyState v-if="tokens.length === 0 && home !== null" size="block" :title="COPY.empty" :description="COPY.emptyHint">
                        <template #actions>
                            <Button @click="createOpen = true">
                                <Plus class="size-4" />
                                {{ COPY.create }}
                            </Button>
                        </template>
                    </EmptyState>

                    <template v-if="tokens.length > 0">
                        <FilterBar :label="COPY.filterLabel">
                            <template #search>
                                <SearchField
                                    :model-value="table.search.value"
                                    :placeholder="COPY.search"
                                    :aria-label="COPY.searchLabel"
                                    @update:model-value="(value) => table.setSearch(value ?? '')"
                                />
                            </template>
                            <SelectField v-model="abilityFilter" :options="abilityChoices" :aria-label="COPY.filters.right" class="w-44" />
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
                            :row-key="(token: TokenRow) => token.id"
                            :row-label="(token: TokenRow) => token.name"
                            :sort="sort"
                            sort-cycle="asc-desc"
                            :column-menu="false"
                            :empty-text="COPY.noMatch"
                            :aria-label="COPY.card"
                            @update:sort="pressSort"
                        >
                            <template #cell:name="{ row }">
                                <span class="font-mono">{{ row.name }}</span>
                            </template>
                            <template #cell:scope="{ row }">{{ tokenScopeLabel(row) }}</template>
                            <template #cell:ability="{ row }">
                                <Badge :tone="row.ability === 'publish' ? 'info' : 'neutral'">{{ abilityLabel(row.ability) }}</Badge>
                            </template>
                            <template #cell:expires_at="{ row }">
                                <span class="inline-flex items-center gap-1.5">
                                    <Badge v-if="expiryCell(row).badge === 'expired'" tone="danger">{{ COPY.expired }}</Badge>
                                    <span :class="row.expires_at === null || expiryCell(row).badge === 'expired' ? 'text-muted-foreground' : ''">{{ expiryCell(row).text }}</span>
                                </span>
                            </template>
                            <template #cell:last_used_at="{ row }">
                                <RelativeTime v-if="row.last_used_at_iso !== null" :datetime="row.last_used_at_iso" :focusable="false" class="text-muted-foreground" />
                                <span v-else class="text-muted-foreground">{{ COPY.lastUsedNever }}</span>
                            </template>
                            <template #actions="{ row }">
                                <Button variant="ghost" size="icon" :aria-label="COPY.revokeLabel(row.name)" @click="askRevoke(row)">
                                    <Trash2 class="size-4 text-destructive" />
                                </Button>
                            </template>
                        </DataTable>
                    </template>
                </div>
            </SettingsCard>

            <CreateTokenDialog v-if="home !== null" v-model:open="createOpen" :home="home" :groups="groups" :ttl-days="tokenTtlDays" />
            <RevokeTokenDialog v-model:open="revokeOpen" :target="revokeTarget" />
        </SettingsLayout>
    </AppLayout>
</template>
