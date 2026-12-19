<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import { useHeldFlash } from '@/composables/useHeldFlash';
import { FILTER_ALL, useTableState, type ColumnDef } from '@/composables/useTableState';
import { COPY_LABELS_DE } from '@/lib/copyLabels';
import AppLayout from '@/layouts/AppLayout.vue';
import { abilityLabel, newTokenCallout, tokenCountLabel, type TokenAbilityChoice } from '@/pages/portal/portalTokens';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
    CopyField,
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
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { tokenExpiryLabel } from '../groups/registryPage';
import RevokeTokenDialog from './partials/RevokeTokenDialog.vue';
import {
    groupOptionsFor,
    INDEX_COPY,
    revokedOn,
    revokeTokenLabel,
    TOKEN_BADGES,
    TOKEN_STATUS_DEFAULT,
    tokenEmptyText,
    tokenStatusChoices,
    tokenStatusMatches,
    type TokenStatus,
} from './tokens';

interface TokenRow {
    id: string;
    name: string;
    organization: string | null;
    organization_id: string | null;
    group: string | null;
    group_id: string | null;
    ability: TokenAbilityChoice;
    last_used_at: string | null;
    // Raw ISO timestamp: `last_used_at` is a relative string ("vor 3 Tagen") that Date.parse
    // cannot read, so sorting and the relative time use this one.
    last_used_at_iso: string | null;
    // `YYYY-MM-DD`, or null for a token that never expires.
    expires_at: string | null;
    status: TokenStatus;
    kind: 'personal' | 'scanner' | null;
    owner: string | null;
    // `YYYY-MM-DD`, set once the token is revoked.
    revoked_at: string | null;
}

interface OrganizationOption {
    id: string;
    name: string;
}

interface GroupOption {
    id: string;
    name: string;
    organization_id: string;
}

const props = defineProps<{
    tokens: TokenRow[];
    has_tokens: boolean;
    organizations: OrganizationOption[];
    groups: GroupOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/tokens' }];

// --- The one-time reveal (V56): held after the flash is gone, until „Schließen“ or the page is left. ---
const callout = newTokenCallout();
const page = usePage<SharedData>();
const { held: plainTextToken, clear: clearToken } = useHeldFlash(() => page.props.flash?.plainTextToken ?? null, {
    scrub: ['plainTextToken'],
});

const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));
const abilityOptions = [
    { value: 'read', label: abilityLabel('read') },
    { value: 'publish', label: abilityLabel('publish') },
];

const columns: ColumnDef<TokenRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'organization', label: INDEX_COPY.columns.organization },
    { key: 'group', label: INDEX_COPY.columns.group },
    { key: 'ability', label: INDEX_COPY.columns.ability },
    { key: 'last_used_at', label: INDEX_COPY.columns.last_used_at, sortAs: 'date', sortValue: (row) => row.last_used_at_iso },
    { key: 'expires_at', label: INDEX_COPY.columns.expires_at, sortAs: 'date' },
];

const table = useTableState<TokenRow>({
    rows: () => props.tokens,
    columns,
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        org: {
            label: INDEX_COPY.organizationFilter,
            options: orgOptions.value,
            match: (row, value) => row.organization_id === value,
        },
        group: {
            label: INDEX_COPY.groupFilter,
            options: groupOptionsFor(props.groups, null),
            match: (row, value) => row.group_id === value,
        },
        ability: {
            label: INDEX_COPY.abilityFilter,
            options: abilityOptions,
            match: (row, value) => row.ability === value,
        },
        // The server filters by status (V68) and ships only that status, so this match agrees with it.
        status: {
            label: INDEX_COPY.statusFilter,
            default: TOKEN_STATUS_DEFAULT,
            options: tokenStatusChoices(),
            match: tokenStatusMatches,
        },
    },
});

// The cells that hold prose wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'organization', 'group']);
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

// --- Filters ---
const orgFilter = computed({
    get: () => table.filterValues.org.value || null,
    set: (value: string | number | null) => table.setFilter('org', value === null ? '' : String(value)),
});

const groupFilter = computed({
    get: () => table.filterValues.group.value || null,
    set: (value: string | number | null) => table.setFilter('group', value === null ? '' : String(value)),
});

const groupChoices = computed(() => groupOptionsFor(props.groups, table.filterValues.org.value || null));

// A registry that does not belong to the chosen organization cannot be the filter any more.
watch(
    () => table.filterValues.org.value,
    (organizationId) => {
        const groupId = table.filterValues.group.value;
        if (organizationId === '' || groupId === '') {
            return;
        }
        if (!props.groups.some((g) => g.id === groupId && g.organization_id === organizationId)) {
            table.setFilter('group', '');
        }
    },
);

// brix's select cannot hold an empty value, so "all" stands for the cleared filter.
const abilityChoices = [{ value: FILTER_ALL, label: INDEX_COPY.all }, ...abilityOptions];
const abilityFilter = computed({
    get: () => table.filterValues.ability.value || FILTER_ALL,
    set: (value: string) => table.setFilter('ability', value === FILTER_ALL ? '' : value),
});

// Status has a real "all" value of its own (`status=all`); the default „Aktiv“ stays out of the URL.
const statusChoices = tokenStatusChoices();
const statusFilter = computed({
    get: () => table.filterValues.status.value,
    set: (value: string) => table.setFilter('status', value),
});

const countLabel = computed(() => tokenCountLabel(table.matchCount.value, table.totalCount.value, table.matchCount.value !== table.totalCount.value));
const emptyText = computed(() => tokenEmptyText(props.has_tokens, table.hasActiveFilters.value));

// A revoked row is greyed inside each cell: brix's DataTable has no row class.
function greyed(row: TokenRow): string {
    return row.status === 'revoked' ? 'text-muted-foreground' : '';
}

// --- Revoke (V57). `revokeTarget` stays set while the dialog closes, so its words stay. ---
const revokeOpen = ref(false);
const revokeTarget = ref<{ id: string; name: string; organization: string | null; group: string | null; ability: TokenAbilityChoice } | null>(null);

function askRevoke(row: TokenRow) {
    revokeTarget.value = { id: row.id, name: row.name, organization: row.organization, group: row.group, ability: row.ability };
    revokeOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <Callout v-if="plainTextToken" tone="success" :title="callout.title">
                <LabelScope :labels="COPY_LABELS_DE">
                    <CopyField :value="plainTextToken" :label="callout.copyLabel" once>
                        <template #warning>{{ callout.note }}</template>
                    </CopyField>
                </LabelScope>
                <template #actions>
                    <Button variant="ghost" size="sm" @click="clearToken">{{ callout.dismiss }}</Button>
                </template>
            </Callout>

            <PageHeader :title="INDEX_COPY.title">
                <template #actions>
                    <Button as-child>
                        <Link :href="route('admin.tokens.create')">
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
                    <SearchSelect
                        v-model="orgFilter"
                        :options="orgOptions"
                        :placeholder="INDEX_COPY.organizationFilter"
                        :aria-label="INDEX_COPY.organizationFilter"
                        class="w-52"
                    />
                    <SearchSelect
                        v-model="groupFilter"
                        :options="groupChoices"
                        :placeholder="INDEX_COPY.groupFilter"
                        :aria-label="INDEX_COPY.groupFilter"
                        class="w-52"
                    />
                    <SelectField v-model="abilityFilter" :options="abilityChoices" :aria-label="INDEX_COPY.abilityFilter" class="w-44" />
                    <SelectField v-model="statusFilter" :options="statusChoices" :aria-label="INDEX_COPY.statusFilter" class="w-40" />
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
                    :row-key="(token: TokenRow) => token.id"
                    :row-label="(token: TokenRow) => token.name"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <span class="font-mono" :class="row.status === 'revoked' ? 'text-muted-foreground line-through' : ''">{{ row.name }}</span>
                        <div v-if="row.status === 'revoked'" class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Badge tone="neutral">{{ TOKEN_BADGES.revoked }}</Badge>
                            <span v-if="row.revoked_at !== null" class="text-xs text-muted-foreground">{{ revokedOn(row.revoked_at) }}</span>
                        </div>
                        <div v-else-if="row.kind === 'personal'" class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Badge tone="info">{{ TOKEN_BADGES.personal }}</Badge>
                            <span v-if="row.owner !== null" class="text-xs text-muted-foreground">{{ row.owner }}</span>
                        </div>
                        <div v-else-if="row.kind === 'scanner'" class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Badge tone="neutral">{{ TOKEN_BADGES.scanner }}</Badge>
                            <span class="text-xs text-muted-foreground">{{ TOKEN_BADGES.scannerNote }}</span>
                        </div>
                    </template>
                    <template #cell:organization="{ row }">
                        <span :class="greyed(row)">{{ row.organization ?? '—' }}</span>
                    </template>
                    <template #cell:group="{ row }">
                        <span class="text-muted-foreground">{{ row.group ?? INDEX_COPY.allGroups }}</span>
                    </template>
                    <template #cell:ability="{ row }">
                        <Badge tone="neutral">{{ abilityLabel(row.ability) }}</Badge>
                    </template>
                    <template #cell:last_used_at="{ row }">
                        <RelativeTime v-if="row.last_used_at_iso !== null" :datetime="row.last_used_at_iso" :focusable="false" class="text-muted-foreground" />
                        <span v-else class="text-muted-foreground">{{ INDEX_COPY.never }}</span>
                    </template>
                    <template #cell:expires_at="{ row }">
                        <span v-if="row.status === 'revoked'" class="text-muted-foreground">—</span>
                        <span v-else-if="row.status === 'expired'" class="inline-flex items-center gap-1.5">
                            <Badge tone="danger">{{ TOKEN_BADGES.expired }}</Badge>
                            <span class="text-muted-foreground">{{ tokenExpiryLabel(row.expires_at) }}</span>
                        </span>
                        <span v-else class="text-muted-foreground">{{ tokenExpiryLabel(row.expires_at) }}</span>
                    </template>
                    <template #actions="{ row }">
                        <Button v-if="row.status !== 'revoked'" variant="ghost" size="icon" :aria-label="revokeTokenLabel(row.name)" @click="askRevoke(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                </DataTable>
            </div>
        </div>

        <RevokeTokenDialog v-model:open="revokeOpen" :target="revokeTarget" />
    </AppLayout>
</template>
