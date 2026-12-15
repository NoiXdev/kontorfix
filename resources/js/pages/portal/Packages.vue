<script setup lang="ts">
import PortalSetupBand from '@/components/kontorfix/PortalSetupBand.vue';
import type { PortalLastUsedToken, PortalSetupRegistry, PortalSetupState } from '@/components/kontorfix/portalSetupBand';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
    FilterBar,
    ResultCount,
    SearchField,
    SearchSelect,
    SortableHead,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHeader,
    TableRow,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { computed } from 'vue';
import {
    badgesFor,
    licenceNote,
    noteFor,
    packageCountLabel,
    packagesEmptyMessage,
    registryMarker,
    SHARED_BADGE_TITLE,
    type PortalRegistryEntry,
} from './portalPackages';

interface RegistryEntry extends PortalRegistryEntry {
    // The id, not the slug: every portal registry URL is built from the id
    // (`portal.registries.package`), so the slug would be a field nothing reads.
    id: string;
    name: string;
}

interface PackageRow {
    id: string;
    name: string;
    type: string;
    description: string | null;
    shared: boolean;
    // The newest version this package has, whatever registry it came from — the package's
    // own latest release, not a per-registry answer. `portal/Registry.vue` shows the same
    // field inside one registry.
    latest_version: string | null;
    // Usable at all — in force in at least one of the registries below. NOT the same
    // question as an entry's own `in_force`; see `portalPackages.ts`.
    in_force: boolean;
    registries: RegistryEntry[];
    // Reachable only through the organization-wide source — no registry carries it. The
    // registry column names that source instead of standing empty; an empty cell reads as
    // "available nowhere", which is the opposite of what an org licence means.
    org_wide: boolean;
}

const props = defineProps<{
    // The organization the URL addresses, not the viewer's own — an operator looking at a
    // customer's portal has to keep navigating inside that customer's portal.
    orgSlug: string;
    packages: PackageRow[];
    // The entry band's payload. It is NOT derived from `packages`: the band has to render for
    // a customer whose package list is empty — a registry handed over before anything is
    // assigned to it — and that is exactly the moment the portal exists for.
    registries: PortalSetupRegistry[];
    setupState: PortalSetupState;
    lastUsedToken: PortalLastUsedToken | null;
    // The ecosystems this organization may serve — `RegistryTypeService::effectiveFor()`,
    // the same answer portal/Registry.vue's Einrichtung tab is built from. Named
    // `setupTypes` and not `types` because this page already carries a `type` per package
    // row, and the two answer different questions: what is IN the registry, and what the
    // organization is PERMITTED to serve.
    setupTypes: string[];
}>();

// The PackageType enum's own labels, shared from the backend. Not a table here: the console
// names ecosystems in one place.
const { label: typeLabel, options: typeOptions } = useRegistryTypes();

const typeFilterOptions = computed(() => typeOptions([...new Set(props.packages.map((p) => p.type))]));

// Prefix 'pkg', the same one portal/Registry.vue gives its package table, so search and type
// filtering read the same query keys and behave identically on both portal surfaces.
const columns: ColumnDef<PackageRow>[] = [
    { key: 'name', label: 'Name' },
    { key: 'type', label: 'Typ' },
    { key: 'latest_version', label: 'Letzte Version' },
    { key: 'description', label: 'Beschreibung' },
    { key: 'registries', label: 'Registries', sortable: false },
];

const table = useTableState<PackageRow>({
    rows: () => props.packages,
    columns,
    prefix: 'pkg',
    searchKeys: ['name', 'description'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        type: {
            label: 'Typ',
            options: typeFilterOptions.value,
            match: (row, value) => row.type === value,
        },
    },
});

// brix's head wants its own column shape. `sortable` is opt-in there, the reverse of
// `ColumnDef`, so it is derived from the same list instead of written a second time.
const headColumns: DataTableColumn[] = columns.map((column) => ({
    key: column.key,
    label: column.label,
    sortable: column.sortable !== false,
}));

// The controlled sort. `useTableState` owns it (and its URL mirror); the head only reports a
// press, and `toggleSort` is the same asc/desc step the old table took.
const sort = computed<TableSort>(() => (table.sortKey.value === null ? null : { column: table.sortKey.value, direction: table.sortDirection.value }));

const typeFilter = computed({
    get: () => table.filterValues.type.value || null,
    set: (value: string | number | null) => table.setFilter('type', value === null ? '' : String(value)),
});

const countLabel = computed(() => packageCountLabel(table.matchCount.value, table.totalCount.value, table.hasActiveFilters.value));

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Pakete', href: route('portal.packages.index', props.orgSlug) }];
</script>

<template>
    <Head title="Pakete" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <!-- The page's h1 comes FIRST, before the band's own h2, so the outline opens at level 1. -->
            <h1 class="text-xl font-semibold">Pakete</h1>

            <!-- ABOVE the list, because setting up a tool is due before installing anything
                 from it. It shrinks to one line once a token of this organization has been used. -->
            <PortalSetupBand
                :org-slug="props.orgSlug"
                :registries="props.registries"
                :setup-state="props.setupState"
                :last-used-token="props.lastUsedToken"
                :types="props.setupTypes"
            />

            <div class="flex flex-col gap-3">
                <FilterBar label="Pakete filtern">
                    <template #search>
                        <SearchField
                            :model-value="table.search.value"
                            label="Name suchen…"
                            placeholder="Name suchen…"
                            @update:model-value="(value) => table.setSearch(value)"
                        />
                    </template>
                    <SearchSelect v-model="typeFilter" :options="typeFilterOptions" placeholder="Alle Typen" aria-label="Typ" class="w-44" />
                    <template #actions>
                        <Button v-if="table.hasActiveFilters.value" variant="ghost" size="sm" @click="table.reset()">Zurücksetzen</Button>
                    </template>
                    <template #count>
                        <ResultCount :shown="table.matchCount.value" :total="table.totalCount.value" :label="countLabel" />
                    </template>
                </FilterBar>

                <!-- The Table family, not `DataTable`: that one draws a row's extra content only
                     as an expandable panel, which brings a caret column and a closed-by-default
                     toggle. The note below a package is always there, so the rows are drawn here
                     and the head and the sort are brix's own. -->
                <Table aria-label="Pakete">
                    <TableHeader>
                        <TableRow>
                            <SortableHead v-for="column in headColumns" :key="column.key" :column="column" :sort="sort" @cycle="table.toggleSort" />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <template v-for="pkg in table.visibleRows.value" :key="pkg.id">
                            <!-- The separator belongs to the LAST row of this package's block, so the
                                 main row gives it up whenever the note follows it: a warning below a
                                 separator reads as belonging to the next package. -->
                            <TableRow :class="noteFor(pkg) ? 'border-b-0' : 'last:border-b-0'">
                                <TableCell class="font-mono">
                                    <div class="flex flex-wrap items-center gap-2">
                                        <span class="font-medium">{{ pkg.name }}</span>
                                        <!-- Which markers a row carries is decided in the tested module. -->
                                        <template v-for="badge in badgesFor(pkg)" :key="badge">
                                            <SharedBadge v-if="badge === 'geteilt'" :title="SHARED_BADGE_TITLE" />
                                            <!-- v-else-if, not v-else: an unhandled marker must render nothing,
                                                 not the danger tone. -->
                                            <Badge v-else-if="badge === 'abgelaufen'" tone="danger" class="font-sans">{{ badge }}</Badge>
                                        </template>
                                    </div>
                                </TableCell>
                                <TableCell>{{ typeLabel(pkg.type) }}</TableCell>
                                <TableCell class="font-mono text-muted-foreground">{{ pkg.latest_version ?? '—' }}</TableCell>
                                <TableCell class="whitespace-normal text-muted-foreground">{{ pkg.description ?? '—' }}</TableCell>
                                <TableCell class="whitespace-normal">
                                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <!-- Marked per registry, not per row. A lapsed entry stays LINKED:
                                             the package page serves it with `in_force: false` and the
                                             explanation (PortalLapsedAssignmentTest), so the link is the way
                                             to the page that tells the customer why their build fails. -->
                                        <span v-if="pkg.org_wide" class="text-muted-foreground">Organisationsweite Quelle</span>
                                        <span v-for="reg in pkg.registries" :key="reg.id" class="inline-flex flex-wrap items-center gap-1">
                                            <Link
                                                :href="route('portal.registries.package', [props.orgSlug, reg.id, pkg.id])"
                                                class="text-primary-on-wash hover:underline"
                                            >
                                                {{ reg.name }}
                                            </Link>
                                            <span v-if="registryMarker(reg)" class="text-xs text-destructive-on-wash"
                                                >({{ registryMarker(reg) }})</span
                                            >
                                            <!-- Display only; independent of the marker above: a lapsed
                                                 registry and a licence-bounded one can both be true. -->
                                            <span v-if="licenceNote(reg)" class="text-xs text-warning-on-wash">({{ licenceNote(reg) }})</span>
                                        </span>
                                    </div>
                                </TableCell>
                            </TableRow>
                            <!-- `noteFor` picks the sentence; danger only where nothing serves the
                                 package any more, warning where it still installs elsewhere. -->
                            <TableRow v-if="noteFor(pkg)" class="last:border-b-0 hover:bg-transparent">
                                <TableCell colspan="5" class="pt-0 whitespace-normal">
                                    <Callout :tone="pkg.in_force ? 'warning' : 'danger'" hide-icon class="text-xs">{{ noteFor(pkg) }}</Callout>
                                </TableCell>
                            </TableRow>
                        </template>
                        <TableEmpty v-if="table.visibleRows.value.length === 0" :colspan="columns.length">
                            {{ packagesEmptyMessage(table.hasActiveFilters.value) }}
                        </TableEmpty>
                    </TableBody>
                </Table>
            </div>
        </div>
    </AppLayout>
</template>
