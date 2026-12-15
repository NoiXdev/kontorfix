<script setup lang="ts">
import RegistrySetup from '@/components/kontorfix/RegistrySetup.vue';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
    ConfirmDialog,
    CopyButton,
    CopyField,
    DataTable,
    FilterBar,
    FormField,
    Input,
    ResultCount,
    SearchField,
    SearchSelect,
    SelectField,
    Tabs,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { installCell, installCommandCopyLabel, type PortalPackageType } from './portalInstall';
import { badgesFor, packageCountLabel, SHARED_BADGE_TITLE } from './portalPackages';
import {
    abilityChoices,
    abilityLabel,
    fixedAbilityNote,
    newTokenCallout,
    registryTabFromQuery,
    registryTableEmpty,
    REVOKE_DIALOG_LABELS,
    revokeDialog,
    tokenCountLabel,
    TOKEN_EXPIRY_CHOICES,
    withExpiry,
    withRegistryTab,
    type RegistryTab,
    type TokenExpiryChoice,
} from './portalTokens';

interface Registry {
    id: string;
    name: string;
    slug: string;
    url: string;
}

interface Snippets {
    composer: string;
    auth: string;
    npm: string;
    pip: string;
    twine: string;
    // Docker's raw facts, forwarded verbatim to RegistrySetup — see SetupSnippetBuilder.
    // Named here rather than left off: this interface used to omit them, which let the page
    // forward a payload whose Docker half it did not describe at all.
    dockerHost: string;
    dockerRepositoryPrefix: string;
    dockerHasDomain: boolean;
    dockerExample: string | null;
}

interface PackageRow {
    id: string;
    name: string;
    type: PortalPackageType;
    description: string | null;
    latest_version: string | null;
    /**
     * The whole command for THIS registry, built by `SetupSnippetBuilder::installCommand()` —
     * one source with the Einrichtung tab beside it, so the two tabs of one page cannot point
     * a customer at two different addresses.
     *
     * Null for a lapsed assignment. The server withholds it rather than sending a command the
     * page is trusted to hide; `installCell()` turns the null into the reason.
     */
    install: string | null;
    /** The package is owned by the operator organization and shared into this registry. */
    shared: boolean;
    /**
     * REGISTRY-LOCAL: whether THIS registry still serves the package — not whether the
     * customer can get it at all. Deliberately NOT the `in_force` of `PortalPackageRow`,
     * whose contract is "served by at least one of this customer's registries"; the two
     * differ exactly on a package that lapsed here and still runs next door, which is the
     * case the portal's copy has to keep straight (see portalPackages.ts, TWO ANSWERS). This
     * interface used to extend that one and inherited the wrong contract in silence.
     *
     * Decided by RegistryAccessService — expiry AND own-or-shared, the predicate the registry
     * endpoints themselves answer by.
     */
    in_force: boolean;
}

interface TokenRow {
    id: string;
    name: string;
    ability: 'read' | 'publish';
    last_used_at: string | null;
    // Raw ISO timestamp, sort-only — `last_used_at` is a relative string ("vor 3 Tagen")
    // that Date.parse cannot read.
    last_used_at_iso: string | null;
}

const props = defineProps<{
    // The organization the URL addresses — the first segment of every portal link here.
    orgSlug: string;
    registry: Registry;
    snippets: Snippets;
    // What this organization MAY serve (RegistryTypeService::effectiveFor()), not what is
    // already in the registry. This used to be `[...new Set(packages.map(p => p.type))]`
    // computed right here, and an empty registry therefore showed no instructions at all —
    // which for images is the normal FIRST state, because nobody pushes a first image into
    // a registry whose address is written nowhere. The server answers it now.
    types: string[];
    packages: PackageRow[];
    tokens: TokenRow[];
}>();

// The enum-driven type list, every type the instance knows, deliberately, rather than
// `props.types`: that prop is what this organization MAY serve now, and a registry can hold a
// package of a type the operator has since switched off. A filter that hid those rows' own type
// would be a filter that cannot find a row the table is displaying.
const { label: typeLabel, options: typeOptions } = useRegistryTypes();

// Wrapped: `registryTypeMeta` is a shared Inertia prop, so a value read once in setup would not
// follow a partial reload that replaces it.
const typeFilterOptions = computed(() => typeOptions());

// V18. The tab is client state mirrored into the URL with `replaceState`: no Inertia visit, and
// the server ignores `tab`. The default tab writes no query at all, so a setup link elsewhere
// that carries none lands on a clean URL. The mint redirect comes back to the same component, so
// the ref survives it.
const tabs: { value: RegistryTab; label: string }[] = [
    { value: 'einrichtung', label: 'Einrichtung' },
    { value: 'pakete', label: 'Pakete' },
    { value: 'tokens', label: 'Zugriffstokens' },
];

const tab = ref<RegistryTab>(registryTabFromQuery(typeof window === 'undefined' ? '' : window.location.search));

function onTab(value: string) {
    const next = registryTabFromQuery(`?tab=${value}`);
    tab.value = next;

    // Inertia keeps its own page object in `history.state`; handing it back unchanged keeps
    // Back and Forward restoring this page.
    window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${withRegistryTab(window.location.search, next)}${window.location.hash}`,
    );
}

// Packages and tokens each get their own useTableState instance with a distinct prefix
// ('pkg' / 'tok'), or both tables would read and write the same sort/direction/q query keys.
const packageColumns: ColumnDef<PackageRow>[] = [
    { key: 'name', label: 'Name' },
    { key: 'type', label: 'Typ' },
    { key: 'latest_version', label: 'Letzte Version' },
    { key: 'description', label: 'Beschreibung' },
    // Unsortable: the column holds a command for most rows and an explanation for the rest,
    // and sorting a mixed column alphabetically orders nothing a reader asked for.
    { key: 'install', label: 'Installation', sortable: false },
];

const packageTable = useTableState<PackageRow>({
    rows: () => props.packages,
    columns: packageColumns,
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

const page = usePage<SharedData>();
const plainTextToken = computed(() => page.props.flash?.plainTextToken ?? null);

// Both token forms on this page POST to portal.tokens.store, so both read the one flag.
// `?? false`: no addressed organization means no portal token to mint.
const mayMint = computed(() => page.props.portal?.may_mint_tokens ?? false);
// Publish tokens are organization write credentials, admin/maintainer only on the server
// (RegistryTokenPolicy::create), and `portal.may_publish_tokens` is that same question for THIS
// organization. `auth.can.console` would answer it for some other one.
const mayPublish = computed(() => page.props.portal?.may_publish_tokens ?? false);

// V15: a picker only when there is a choice; otherwise the fixed note.
const abilityOptions = computed(() => abilityChoices(mayPublish.value));
const offersAbilityPicker = computed(() => abilityOptions.value.length > 1);
const abilityNote = computed(() => fixedAbilityNote(mayPublish.value));
// The filter only narrows the rows that exist, and a token may carry an ability its viewer may not
// mint (V15 gates minting, not holding), so it offers every ability.
const abilityFilterOptions = abilityChoices(true);

const tokenColumns: ColumnDef<TokenRow>[] = [
    { key: 'name', label: 'Name' },
    { key: 'ability', label: 'Recht' },
    { key: 'last_used_at', label: 'Zuletzt genutzt', sortAs: 'date', sortValue: (row) => row.last_used_at_iso },
    { key: 'actions', label: 'Aktionen', sortable: false },
];

const tokenTable = useTableState<TokenRow>({
    rows: () => props.tokens,
    columns: tokenColumns,
    prefix: 'tok',
    searchKeys: ['name'],
    defaultSort: { key: 'name', direction: 'asc' },
    filters: {
        ability: {
            label: 'Recht',
            options: abilityFilterOptions,
            match: (row, value) => row.ability === value,
        },
    },
});

// brix's head wants its own column shape; `sortable` is opt-in there, the reverse of `ColumnDef`.
function headColumns<T>(columns: ColumnDef<T>[]): DataTableColumn[] {
    return columns.map((column) => ({ key: column.key, label: column.label, sortable: column.sortable !== false }));
}

const packageHead = headColumns(packageColumns);
const tokenHead = headColumns(tokenColumns);

function sortOf(table: { sortKey: { value: string | null }; sortDirection: { value: 'asc' | 'desc' } }): TableSort {
    return table.sortKey.value === null ? null : { column: table.sortKey.value, direction: table.sortDirection.value };
}

const packageSort = computed(() => sortOf(packageTable));
const tokenSort = computed(() => sortOf(tokenTable));

// `useTableState` owns the sort and its URL mirror; the head only reports a press, and
// `toggleSort` is the asc/desc step the table has always taken.
function pressPackageSort(next: TableSort) {
    if (next !== null) {
        packageTable.toggleSort(next.column);
    }
}

function pressTokenSort(next: TableSort) {
    if (next !== null) {
        tokenTable.toggleSort(next.column);
    }
}

const packageTypeFilter = computed({
    get: () => packageTable.filterValues.type.value || null,
    set: (value: string | number | null) => packageTable.setFilter('type', value === null ? '' : String(value)),
});

const tokenAbilityFilter = computed({
    get: () => tokenTable.filterValues.ability.value || null,
    set: (value: string | number | null) => tokenTable.setFilter('ability', value === null ? '' : String(value)),
});

const packageCount = computed(() =>
    packageCountLabel(packageTable.matchCount.value, packageTable.totalCount.value, packageTable.hasActiveFilters.value),
);
const tokenCount = computed(() => tokenCountLabel(tokenTable.matchCount.value, tokenTable.totalCount.value, tokenTable.hasActiveFilters.value));

// Re-armed by every new token: the callout shows again after "Schließen" once another is minted.
const callout = newTokenCallout();
const tokenCalloutDismissed = ref(false);
watch(plainTextToken, (value) => {
    if (value) {
        tokenCalloutDismissed.value = false;
    }
});

const showTokenCallout = computed(() => !!plainTextToken.value && !tokenCalloutDismissed.value);

const expiry = ref<TokenExpiryChoice>('never');
// `expires_at` is not a key of the form's data, so its server error is read through a wider type.
const expiresError = computed(() => (tokenForm.errors as Record<string, string | undefined>).expires_at);

const tokenForm = useForm({
    name: '',
    group_id: props.registry.id,
    ability: 'read' as 'read' | 'publish',
});

function submitToken() {
    // V16: "Nie" posts exactly the payload it always did; only a chosen expiry adds `expires_at`.
    const chosen = expiry.value;

    tokenForm
        .transform((data) => withExpiry(data, chosen, new Date()))
        .post(route('portal.tokens.store', props.orgSlug), {
            preserveScroll: true,
            onSuccess: () => {
                tokenForm.reset('name');
                tokenForm.group_id = props.registry.id;
                expiry.value = 'never';
            },
        });
}

// V14. One dialog for the page; the token it asks about is the state.
const revoking = ref<TokenRow | null>(null);
const revokeBusy = ref(false);
// The dialog's content outlives `revoking`, or it would go blank during its close animation.
const revokeOpen = ref(false);
const revoke = ref(revokeDialog(''));

function askRevoke(token: TokenRow) {
    revoking.value = token;
    revoke.value = revokeDialog(token.name);
    revokeOpen.value = true;
}

function onRevokeOpen(open: boolean) {
    if (!open && !revokeBusy.value) {
        revokeOpen.value = false;
        revoking.value = null;
    }
}

function confirmRevoke() {
    if (revoking.value === null) {
        return;
    }

    router.delete(route('portal.tokens.destroy', [props.orgSlug, revoking.value.id]), {
        preserveScroll: true,
        onStart: () => (revokeBusy.value = true),
        onFinish: () => {
            revokeBusy.value = false;
            revokeOpen.value = false;
            revoking.value = null;
        },
    });
}

/**
 * The Installation cell of one row: the command abbreviated for the column, or the reason there
 * is none. Both decisions live in the tested module, including which sentence (the short one
 * written for a cell, not the package page's three).
 */
function cellFor(pkg: PackageRow) {
    return installCell(pkg);
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Registries', href: `/c/${props.orgSlug}/registries` },
    { title: props.registry.name, href: `/c/${props.orgSlug}/registries/${props.registry.id}` },
];
</script>

<template>
    <Head :title="props.registry.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <div>
                <h1 class="text-xl font-semibold">{{ props.registry.name }}</h1>
                <p class="mt-1 font-mono text-sm break-all text-muted-foreground">{{ props.registry.url }}</p>
            </div>

            <!-- force-mount: the Einrichtung tab holds the token a customer just minted for the
                 snippets, and unmounting it on a tab switch would drop that choice. -->
            <Tabs :items="tabs" :model-value="tab" kind="tabs" list-label="Bereiche dieser Registry" force-mount @update:model-value="onTab">
                <template #einrichtung>
                    <RegistrySetup
                        :snippets="props.snippets"
                        :types="props.types"
                        audience="customer"
                        store-route="portal.tokens.store"
                        :store-route-params="props.orgSlug"
                        :store-payload="{ group_id: props.registry.id }"
                        :personal-tokens="props.tokens"
                        :may-mint="mayMint"
                        :may-publish="mayPublish"
                    />
                </template>

                <template #pakete>
                    <div class="flex flex-col gap-3 pt-4">
                        <FilterBar label="Pakete filtern">
                            <template #search>
                                <SearchField
                                    :model-value="packageTable.search.value"
                                    label="Name suchen…"
                                    placeholder="Name suchen…"
                                    @update:model-value="(value) => packageTable.setSearch(value)"
                                />
                            </template>
                            <SearchSelect
                                v-model="packageTypeFilter"
                                :options="typeFilterOptions"
                                placeholder="Alle Typen"
                                aria-label="Typ"
                                class="w-44"
                            />
                            <template #actions>
                                <Button v-if="packageTable.hasActiveFilters.value" variant="ghost" size="sm" @click="packageTable.reset()">
                                    Zurücksetzen
                                </Button>
                            </template>
                            <template #count>
                                <ResultCount :shown="packageTable.matchCount.value" :total="packageTable.totalCount.value" :label="packageCount" />
                            </template>
                        </FilterBar>

                        <DataTable
                            :columns="packageHead"
                            :rows="packageTable.visibleRows.value"
                            :row-key="(pkg: PackageRow) => pkg.id"
                            :sort="packageSort"
                            sort-cycle="asc-desc"
                            :column-menu="false"
                            :empty-text="registryTableEmpty('pakete', packageTable.hasActiveFilters.value)"
                            aria-label="Pakete"
                            @update:sort="pressPackageSort"
                        >
                            <template #cell:name="{ row }">
                                <div class="flex flex-wrap items-center gap-2 font-mono">
                                    <!-- A lapsed assignment stays LINKED: the detail page serves it with the
                                         explanation instead of 404ing. -->
                                    <Link
                                        :href="route('portal.registries.package', [props.orgSlug, props.registry.id, row.id])"
                                        class="font-medium text-primary-on-wash hover:underline"
                                    >
                                        {{ row.name }}
                                    </Link>
                                    <!-- Which markers a row carries is decided in the tested module. -->
                                    <template v-for="badge in badgesFor(row)" :key="badge">
                                        <SharedBadge v-if="badge === 'geteilt'" :title="SHARED_BADGE_TITLE" />
                                        <!-- v-else-if, not v-else: a marker added later must not default to danger. -->
                                        <Badge v-else-if="badge === 'abgelaufen'" tone="danger" class="font-sans">{{ badge }}</Badge>
                                    </template>
                                </div>
                            </template>
                            <template #cell:type="{ row }">{{ typeLabel(row.type) }}</template>
                            <template #cell:latest_version="{ row }">
                                <span class="font-mono text-muted-foreground">{{ row.latest_version ?? '—' }}</span>
                            </template>
                            <template #cell:description="{ row }">
                                <span class="whitespace-normal text-muted-foreground">{{ row.description ?? '—' }}</span>
                            </template>
                            <template #cell:install="{ row }">
                                <!-- The command abbreviated in the cell and whole on the clipboard, or the
                                     reason there is none and no button. No command and no reason: empty. -->
                                <div v-if="cellFor(row).command" class="flex items-center gap-2">
                                    <!-- break-words, not break-all: lines end at the spaces between
                                         words, and only a word wider than the column is split. -->
                                    <span class="font-mono text-xs break-words whitespace-normal">{{ cellFor(row).text }}</span>
                                    <CopyButton
                                        :value="cellFor(row).command ?? ''"
                                        :label="installCommandCopyLabel(row.name)"
                                        size="sm"
                                        class="shrink-0"
                                    />
                                </div>
                                <span v-else-if="cellFor(row).text" class="text-xs whitespace-normal text-muted-foreground">{{
                                    cellFor(row).text
                                }}</span>
                            </template>
                        </DataTable>
                    </div>
                </template>

                <template #tokens>
                    <div class="flex flex-col gap-4 pt-4">
                        <Callout v-if="showTokenCallout" tone="success" :title="callout.title">
                            <div class="flex flex-col gap-2">
                                <CopyField :value="plainTextToken ?? ''" :label="callout.copyLabel" />
                                <p class="text-sm">{{ callout.note }}</p>
                            </div>
                            <template #actions>
                                <Button variant="ghost" size="sm" @click="tokenCalloutDismissed = true">{{ callout.dismiss }}</Button>
                            </template>
                        </Callout>

                        <!-- Hidden rather than shown and then refused: TokenController::store() requires
                             MEMBERSHIP of the addressed organization, which an operator account looking at a
                             customer's portal does not have. `may_mint_tokens` is that question, answered
                             once on the server. -->
                        <form v-if="mayMint" class="flex flex-wrap items-end gap-3" @submit.prevent="submitToken">
                            <FormField v-slot="{ attrs }" id="token_name" label="Name" :error="tokenForm.errors.name" class="w-52">
                                <Input v-bind="attrs" v-model="tokenForm.name" placeholder="ci-token" autocomplete="off" />
                            </FormField>
                            <FormField v-slot="{ attrs }" label="Läuft ab" :error="expiresError" class="w-40">
                                <SelectField v-bind="attrs" v-model="expiry" :options="TOKEN_EXPIRY_CHOICES" />
                            </FormField>
                            <FormField
                                v-if="offersAbilityPicker"
                                v-slot="{ attrs }"
                                id="token_ability"
                                label="Recht"
                                :error="tokenForm.errors.ability"
                                class="w-40"
                            >
                                <SelectField v-bind="attrs" v-model="tokenForm.ability" :options="abilityOptions" />
                            </FormField>
                            <Button type="submit" :disabled="!tokenForm.name" :loading="tokenForm.processing">Token erstellen</Button>
                            <p v-if="!offersAbilityPicker && abilityNote" class="self-center text-xs text-muted-foreground">{{ abilityNote }}</p>
                        </form>

                        <div class="flex flex-col gap-3">
                            <FilterBar label="Tokens filtern">
                                <template #search>
                                    <SearchField
                                        :model-value="tokenTable.search.value"
                                        label="Suchen…"
                                        placeholder="Suchen…"
                                        @update:model-value="(value) => tokenTable.setSearch(value)"
                                    />
                                </template>
                                <SearchSelect
                                    v-model="tokenAbilityFilter"
                                    :options="abilityFilterOptions"
                                    placeholder="Recht"
                                    aria-label="Recht"
                                    class="w-44"
                                />
                                <template #actions>
                                    <Button v-if="tokenTable.hasActiveFilters.value" variant="ghost" size="sm" @click="tokenTable.reset()">
                                        Zurücksetzen
                                    </Button>
                                </template>
                                <template #count>
                                    <ResultCount :shown="tokenTable.matchCount.value" :total="tokenTable.totalCount.value" :label="tokenCount" />
                                </template>
                            </FilterBar>

                            <DataTable
                                :columns="tokenHead"
                                :rows="tokenTable.visibleRows.value"
                                :row-key="(token: TokenRow) => token.id"
                                :sort="tokenSort"
                                sort-cycle="asc-desc"
                                :column-menu="false"
                                :empty-text="registryTableEmpty('tokens', tokenTable.hasActiveFilters.value)"
                                aria-label="Zugriffstokens"
                                @update:sort="pressTokenSort"
                            >
                                <template #cell:name="{ row }"
                                    ><span class="font-mono break-words whitespace-normal">{{ row.name }}</span></template
                                >
                                <template #cell:ability="{ row }">{{ abilityLabel(row.ability) }}</template>
                                <template #cell:last_used_at="{ row }">
                                    <span class="text-muted-foreground">{{ row.last_used_at ?? 'nie' }}</span>
                                </template>
                                <template #cell:actions="{ row }">
                                    <Button variant="ghost" size="icon" aria-label="Token widerrufen" @click="askRevoke(row)">
                                        <Trash2 class="size-4 text-destructive" />
                                    </Button>
                                </template>
                            </DataTable>
                        </div>
                    </div>
                </template>
            </Tabs>
        </div>

        <ConfirmDialog
            :open="revokeOpen"
            tone="danger"
            :title="revoke.title"
            :subject="revoke.subject"
            :description="revoke.description"
            :confirm-label="REVOKE_DIALOG_LABELS.confirm"
            :cancel-label="REVOKE_DIALOG_LABELS.cancel"
            :busy="revokeBusy"
            @update:open="onRevokeOpen"
            @confirm="confirmRevoke"
        />
    </AppLayout>
</template>
