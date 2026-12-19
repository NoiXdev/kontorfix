<script setup lang="ts">
import { useConfirmFreshness } from '@/composables/useConfirmFreshness';
import SecretReveal from '@/components/kontorfix/SecretReveal.vue';
import { useHeldFlash } from '@/composables/useHeldFlash';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import { useUrlParam } from '@/composables/useUrlParam';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatDateTime } from '@/lib/dates';
import { ROLE_OPTIONS, roleLabel } from '@/lib/roles';
import { createRevealHandoff, revealHandoffKey } from '@/pages/admin/webhooks/revealHandoff';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    DataTable,
    FilterBar,
    PageHeader,
    ResultCount,
    SearchField,
    SelectField,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { ChevronDown, ChevronRight, KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-vue-next';
import { computed, nextTick, onMounted, provide, ref, watch } from 'vue';
import CreateRobotCard from './partials/CreateRobotCard.vue';
import DeleteRobotDialog from './partials/DeleteRobotDialog.vue';
import IssueKeyDialog from './partials/IssueKeyDialog.vue';
import RevokeKeyDialog from './partials/RevokeKeyDialog.vue';
import RobotKeys from './partials/RobotKeys.vue';
import { INDEX_COPY, REVEAL_COPY, robotCountLabel, type RobotKey, type RobotRow } from './robots';

const props = defineProps<{
    robots: RobotRow[];
    organizations: { id: string; name: string }[];
    apiKeyMaxTtlDays: number;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/robots' }];

// --- The one-time key reveal (V84): held after the flash is gone, until „Ich habe den Key gespeichert“. ---
// Every visit on this page keeps its state (`preserveState`), so revoke, delete, create and the
// table's own URL visits leave the held key in place (V56).
const page = usePage<SharedData>();
const { held: reveal, clear: clearReveal } = useHeldFlash(
    () => {
        const key = page.props.flash?.plainApiKey;
        return key
            ? { key, owner: page.props.flash?.apiKeyIssued?.owner ?? '', expires_at: page.props.flash?.apiKeyIssued?.expires_at ?? null }
            : null;
    },
    { scrub: ['plainApiKey', 'apiKeyIssued'] },
);
const revealPart = ref<InstanceType<typeof SecretReveal> | null>(null);
const revealDetail = computed(() => (reveal.value === null ? null : REVEAL_COPY.expiryDetail(reveal.value.expires_at, props.apiKeyMaxTtlDays)));

// A new key is scrolled into view and takes the focus. It comes from the key dialog, so that waits
// until the dialog is gone (`revealHandoff`): its focus trap and return focus would win otherwise.
async function showReveal() {
    await nextTick();
    revealPart.value?.show();
}

const handoff = createRevealHandoff(() => void showReveal());
provide(revealHandoffKey, handoff);

watch(reveal, (value) => {
    if (value !== null) {
        handoff.request();
    }
});

onMounted(() => {
    if (reveal.value !== null) {
        void showReveal();
    }
});

// --- Create, behind „Robot anlegen“ ---
const createOpen = ref(false);

// --- Table ---
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

const columns: ColumnDef<RobotRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'role', label: INDEX_COPY.columns.role, sortValue: (row) => roleLabel(row.role) },
    {
        key: 'is_super_admin',
        label: INDEX_COPY.columns.scope,
        sortValue: (row) => (row.is_super_admin ? INDEX_COPY.global : INDEX_COPY.organization),
    },
    { key: 'organization', label: INDEX_COPY.columns.organization },
    { key: 'active_keys_count', label: INDEX_COPY.columns.keys, sortAs: 'number' },
];

const table = useTableState<RobotRow>({
    rows: () => props.robots,
    columns,
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        role: {
            label: INDEX_COPY.roleFilter,
            options: [...ROLE_OPTIONS],
            match: (row, value) => row.role === value,
        },
        org: {
            label: INDEX_COPY.organizationFilter,
            get options() {
                return orgOptions.value;
            },
            match: (row, value) => row.organization_id === value,
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'organization']);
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
const ALL = 'all';
const roleChoices = [{ value: ALL, label: INDEX_COPY.allRoles }, ...ROLE_OPTIONS];
const orgChoices = computed(() => [{ value: ALL, label: INDEX_COPY.allOrganizations }, ...orgOptions.value]);
const roleFilter = computed({
    get: () => table.filterValues.role.value || ALL,
    set: (value: string) => table.setFilter('role', value === ALL ? '' : value),
});
const orgFilter = computed({
    get: () => table.filterValues.org.value || ALL,
    set: (value: string) => table.setFilter('org', value === ALL ? '' : value),
});

const countLabel = computed(() => robotCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- A robot's key list (V72): one open at a time, the table's expanded panel ---
const keysOpenFor = ref<string | null>(null);
const expandedKeys = computed(() => (keysOpenFor.value === null ? [] : [keysOpenFor.value]));

function toggleKeys(id: string) {
    keysOpenFor.value = keysOpenFor.value === id ? null : id;
}

// The table's own caret asks for a change too; only a robot with keys has a list to open.
function onExpanded(keys: (string | number)[]) {
    const next = keys.map(String).find((key) => key !== keysOpenFor.value);
    if (next === undefined) {
        keysOpenFor.value = null;
    } else if (props.robots.some((robot) => robot.id === next && robot.keys.length > 0)) {
        keysOpenFor.value = next;
    }
}

// --- Key issue (V84): the dialog is in the URL, so it survives the password check ---
const keyParam = useUrlParam('key');
const { fresh, confirmFirst } = useConfirmFreshness();

// A stale confirmation goes through the password screen first and comes back with the dialog open.
function openIssueKey(id: string) {
    if (!fresh.value) {
        const params = new URLSearchParams(window.location.search);
        params.set('key', id);
        confirmFirst(`${window.location.pathname}?${params.toString()}`);
        return;
    }
    keyParam.value = id;
}
const keyRobot = computed(() => {
    const robot = props.robots.find((candidate) => candidate.id === keyParam.value);
    return robot === undefined ? null : { id: robot.id, name: robot.name };
});

// A `?key=` that names no robot here (deleted, outside the scope) leaves the URL.
watch(
    () => keyParam.value !== null && keyRobot.value === null,
    (stale) => {
        if (stale) {
            keyParam.value = null;
        }
    },
    { immediate: true },
);

// --- Revoke (V72). `revokeTarget` stays set while the dialog closes, so its words stay. ---
const revokeOpen = ref(false);
const revokeTarget = ref<{ robotId: string; keyId: string; key: string; robot: string; permission: string; lastUsed: string | null } | null>(null);

function askRevoke(robot: RobotRow, key: RobotKey) {
    revokeTarget.value = {
        robotId: robot.id,
        keyId: key.id,
        key: key.name,
        robot: robot.name,
        permission: key.permission,
        lastUsed: key.last_used_at_iso === null ? null : formatDateTime(key.last_used_at_iso),
    };
    revokeOpen.value = true;
}

// --- Delete (V75). `deleteTarget` stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; role: string; organization: string | null; activeKeys: number } | null>(null);

function askDelete(robot: RobotRow) {
    deleteTarget.value = {
        id: robot.id,
        name: robot.name,
        role: robot.role,
        organization: robot.organization,
        activeKeys: robot.active_keys_count,
    };
    deleteOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <SecretReveal
                v-if="reveal"
                :key="reveal.key"
                ref="revealPart"
                :title="REVEAL_COPY.title(reveal.owner)"
                :value="reveal.key"
                :note="REVEAL_COPY.note"
                :copy-label="REVEAL_COPY.copy"
                :detail="revealDetail"
                :dismiss-label="REVEAL_COPY.dismiss"
                @close="clearReveal"
            />

            <PageHeader :title="INDEX_COPY.title" :description="INDEX_COPY.lead">
                <template #actions>
                    <Button :aria-expanded="createOpen" @click="createOpen = !createOpen">
                        <Plus class="size-4" />
                        {{ INDEX_COPY.add }}
                    </Button>
                </template>
            </PageHeader>

            <CreateRobotCard v-if="createOpen" :organizations="props.organizations" @created="createOpen = false" />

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
                    <SelectField v-model="roleFilter" :options="roleChoices" :aria-label="INDEX_COPY.roleFilter" class="w-40" />
                    <SelectField v-model="orgFilter" :options="orgChoices" :aria-label="INDEX_COPY.organizationFilter" class="w-48" />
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
                    :row-key="(robot: RobotRow) => robot.id"
                    :row-label="(robot: RobotRow) => robot.name"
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
                    <template #cell:role="{ row }">{{ roleLabel(row.role) }}</template>
                    <template #cell:is_super_admin="{ row }">
                        <Badge v-if="row.is_super_admin" tone="info">
                            <ShieldCheck class="size-3" aria-hidden="true" />{{ INDEX_COPY.global }}
                        </Badge>
                        <span v-else class="text-muted-foreground">{{ INDEX_COPY.organization }}</span>
                    </template>
                    <template #cell:organization="{ row }">{{ row.organization ?? '—' }}</template>
                    <template #cell:active_keys_count="{ row }">
                        <span v-if="row.keys.length === 0" class="text-muted-foreground">{{ INDEX_COPY.noKeys }}</span>
                        <Button v-else variant="ghost" size="sm" :aria-expanded="keysOpenFor === row.id" @click="toggleKeys(row.id)">
                            <ChevronDown v-if="keysOpenFor === row.id" class="size-4" />
                            <ChevronRight v-else class="size-4" />
                            {{ INDEX_COPY.activeKeys(row.active_keys_count)
                            }}<span class="sr-only">, {{ INDEX_COPY.keysToggleLabel(row.name) }}</span>
                        </Button>
                    </template>
                    <template #actions="{ row }">
                        <Button variant="ghost" size="sm" @click="openIssueKey(row.id)">
                            <KeyRound class="size-4" />
                            {{ INDEX_COPY.issueKey }}<span class="sr-only">{{ INDEX_COPY.issueKeyFor(row.name) }}</span>
                        </Button>
                        <Button variant="ghost" size="icon" :aria-label="INDEX_COPY.deleteLabel(row.name)" @click="askDelete(row)">
                            <Trash2 class="size-4 text-destructive" />
                        </Button>
                    </template>
                    <template #expanded="{ row }">
                        <RobotKeys :robot="row.name" :keys="row.keys" @revoke="(key: RobotKey) => askRevoke(row, key)" />
                    </template>
                </DataTable>
            </div>
        </div>

        <IssueKeyDialog :robot="keyRobot" :max-ttl-days="props.apiKeyMaxTtlDays" @close="keyParam = null" />
        <RevokeKeyDialog v-model:open="revokeOpen" :target="revokeTarget" />
        <DeleteRobotDialog v-model:open="deleteOpen" :target="deleteTarget" />
    </AppLayout>
</template>
