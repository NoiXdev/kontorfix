<script setup lang="ts">
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { ROLE_OPTIONS } from '@/lib/roles';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/vue3';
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
    type RowMenuAction,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, ShieldCheck, X } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { ROLE_CHANGE_FAILED } from './memberships';
import DeleteUserDialog from './partials/DeleteUserDialog.vue';
import RemoveMembershipDialog from './partials/RemoveMembershipDialog.vue';
import { INDEX_COPY, roleRefusal, rowActions, userCountLabel } from './users';

interface Membership {
    id: string;
    name: string;
    role: string;
}

interface UserRow {
    id: string;
    name: string;
    email: string | null;
    role: string;
    is_super_admin: boolean;
    is_effective_super_admin: boolean;
    invitation_pending: boolean;
    organization_id: string | null;
    organization: string | null;
    memberships: Membership[];
}

interface OrganizationOption {
    id: string;
    name: string;
}

const props = defineProps<{
    users: UserRow[];
    organizations: OrganizationOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: INDEX_COPY.title, href: '/admin/users' }];

// A computed over the prop: the options follow it when the list reloads.
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

const columns: ColumnDef<UserRow>[] = [
    { key: 'name', label: INDEX_COPY.columns.name },
    { key: 'email', label: INDEX_COPY.columns.email },
    { key: 'organization', label: INDEX_COPY.columns.organization },
    { key: 'memberships', label: INDEX_COPY.columns.memberships, sortable: false },
    { key: 'role', label: INDEX_COPY.columns.role },
];

const table = useTableState<UserRow>({
    rows: () => props.users,
    columns,
    searchKeys: ['name', 'email'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        org: {
            label: INDEX_COPY.organizationFilter,
            get options() {
                return orgOptions.value;
            },
            match: (row, value) => row.organization_id === value,
        },
        role: {
            label: INDEX_COPY.roleFilter,
            options: [...ROLE_OPTIONS],
            match: (row, value) => row.role === value,
        },
    },
});

// The actions cell is brix's own trailing column, so the head lists the data columns only.
// Long cells wrap instead of widening the table: brix cells default to `whitespace-nowrap`.
const WRAPPING = new Set(['name', 'email', 'organization', 'memberships']);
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
const orgChoices = computed(() => [{ value: ALL, label: INDEX_COPY.allOrganizations }, ...orgOptions.value]);
const roleChoices = [{ value: ALL, label: INDEX_COPY.allRoles }, ...ROLE_OPTIONS];
const orgFilter = computed({
    get: () => table.filterValues.org.value || ALL,
    set: (value: string) => table.setFilter('org', value === ALL ? '' : value),
});
const roleFilter = computed({
    get: () => table.filterValues.role.value || ALL,
    set: (value: string) => table.setFilter('role', value === ALL ? '' : value),
});

const countLabel = computed(() => userCountLabel(table.matchCount.value, table.totalCount.value));
const emptyText = computed(() => (table.hasActiveFilters.value ? INDEX_COPY.filteredEmpty : INDEX_COPY.empty));

// --- A role in place (V74): the select shows the server's value, so a refusal snaps back and is said in the row ---
const rowError = ref<{ id: string; text: string } | null>(null);

function changeRole(row: UserRow, role: string) {
    if (role === row.role) {
        return;
    }

    rowError.value = null;
    router.put(
        route('admin.users.update', row.id),
        { role },
        {
            preserveScroll: true,
            onError: (errors: Record<string, string>) => {
                rowError.value = { id: row.id, text: roleRefusal(errors.user ?? ROLE_CHANGE_FAILED, row.role) };
            },
        },
    );
}

// --- Row menu (V83) ---
function menuFor(row: UserRow): RowMenuAction[] {
    return rowActions(row, {
        // Relative paths: brix routes an in-app path through the link door.
        editHref: route('admin.users.edit', row.id, false),
        activityHref: route('admin.activity.index', { causer: row.id }, false),
        resendInvitation: () => router.post(route('admin.users.invite', row.id), {}, { preserveScroll: true }),
        remove: () => askDelete(row),
    });
}

// --- Delete (V75). The target stays set while the dialog closes, so its words stay. ---
const deleteOpen = ref(false);
const deleteTarget = ref<{ id: string; name: string; email: string | null; organization: string | null; memberships: string[] } | null>(null);

function askDelete(row: UserRow) {
    deleteTarget.value = {
        id: row.id,
        name: row.name,
        email: row.email,
        organization: row.organization,
        memberships: row.memberships.map((m) => m.name),
    };
    deleteOpen.value = true;
}

// --- Membership removal (V81) ---
const removeOpen = ref(false);
const removeTarget = ref<{ userId: string; name: string; email: string | null; organizationId: string; organizationName: string; role: string } | null>(
    null,
);

function askRemove(row: UserRow, membership: Membership) {
    removeTarget.value = {
        userId: row.id,
        name: row.name,
        email: row.email,
        organizationId: membership.id,
        organizationName: membership.name,
        role: membership.role,
    };
    removeOpen.value = true;
}
</script>

<template>
    <Head :title="INDEX_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="INDEX_COPY.title">
                <template #actions>
                    <Button as-child>
                        <Link :href="route('admin.users.create')">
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
                    <SelectField v-model="orgFilter" :options="orgChoices" :aria-label="INDEX_COPY.organizationFilter" class="w-48" />
                    <SelectField v-model="roleFilter" :options="roleChoices" :aria-label="INDEX_COPY.roleFilter" class="w-40" />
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
                    :row-key="(user: UserRow) => user.id"
                    :row-label="(user: UserRow) => user.name"
                    :row-actions="menuFor"
                    :sort="sort"
                    sort-cycle="asc-desc"
                    :column-menu="false"
                    :empty-text="emptyText"
                    :aria-label="INDEX_COPY.title"
                    @update:sort="pressSort"
                >
                    <template #cell:name="{ row }">
                        <span class="flex flex-col items-start gap-1">
                            <span class="font-semibold">{{ row.name }}</span>
                            <span v-if="row.is_effective_super_admin || row.invitation_pending" class="flex flex-wrap gap-1">
                                <Badge v-if="row.is_effective_super_admin" tone="info">
                                    <ShieldCheck class="size-3" aria-hidden="true" />{{ INDEX_COPY.superAdmin }}
                                </Badge>
                                <Badge v-if="row.invitation_pending" tone="info">{{ INDEX_COPY.invitationPending }}</Badge>
                            </span>
                        </span>
                    </template>
                    <template #cell:email="{ row }">
                        <span v-if="row.email" class="font-mono">{{ row.email }}</span>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:organization="{ row }">
                        <span v-if="row.organization">{{ row.organization }}</span>
                        <span v-else class="text-muted-foreground">—</span>
                    </template>
                    <template #cell:memberships="{ row }">
                        <span v-if="row.memberships.length === 0" class="text-muted-foreground">—</span>
                        <span v-else class="flex flex-wrap gap-1">
                            <Badge v-for="membership in row.memberships" :key="membership.id" tone="neutral">
                                {{ INDEX_COPY.chipText(membership.name, membership.role) }}
                                <button
                                    type="button"
                                    class="inline-flex rounded-sm hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    :aria-label="INDEX_COPY.removeChipLabel(membership.name, row.name)"
                                    @click="askRemove(row, membership)"
                                >
                                    <X class="size-3" aria-hidden="true" />
                                </button>
                            </Badge>
                        </span>
                    </template>
                    <template #cell:role="{ row }">
                        <div class="flex flex-col gap-1">
                            <SelectField
                                :model-value="row.role"
                                :options="ROLE_OPTIONS"
                                :aria-label="INDEX_COPY.rowRoleLabel(row.name)"
                                size="sm"
                                class="w-40"
                                @update:model-value="changeRole(row, $event)"
                            />
                            <p v-if="rowError?.id === row.id" role="alert" class="max-w-64 text-xs whitespace-normal text-destructive">
                                {{ rowError.text }}
                            </p>
                        </div>
                    </template>
                </DataTable>
            </div>
        </div>

        <DeleteUserDialog v-model:open="deleteOpen" :target="deleteTarget" />
        <RemoveMembershipDialog v-model:open="removeOpen" :target="removeTarget" />
    </AppLayout>
</template>
