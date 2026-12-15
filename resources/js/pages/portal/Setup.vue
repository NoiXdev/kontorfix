<script setup lang="ts">
import { type OrgDockerGroup } from '@/components/kontorfix/dockerSetup';
import RegistrySetup from '@/components/kontorfix/RegistrySetup.vue';
import { useTableState, type ColumnDef } from '@/composables/useTableState';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/vue3';
import {
    Button,
    ConfirmDialog,
    DataTable,
    FilterBar,
    ResultCount,
    SearchField,
    SearchSelect,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { orgTokenScopeWarning, orgTokensEmptyMessage, orgTokensHeading, setupIntro } from './portalSetup';
import { NO_FILTER_MATCH } from './portalPackages';
import { abilityChoices, REVOKE_DIALOG_LABELS, revokeDialog, tokenCountLabel } from './portalTokens';

/**
 * SetupSnippetBuilder::forOrganization()'s payload verbatim — see that method's doc comment
 * for the three ways it differs from for(Group), which RegistrySetup.vue's own `Snippets`
 * interface now accepts as well (Task 7 made every text field there optional and added
 * `dockerGroups` for exactly this shape).
 */
interface Snippets {
    composer?: string;
    auth?: string;
    npm?: string;
    pip?: string;
    dockerHost?: string;
    dockerGroups?: OrgDockerGroup[];
}

interface TokenRow {
    id: string;
    name: string;
    ability: 'read' | 'publish';
    last_used_at: string | null;
    // Raw ISO timestamp, sort-only — matches RegistryController::show()'s identical field on
    // the per-registry token list, which this page's own revoke table shares its shape with.
    last_used_at_iso: string | null;
}

const props = defineProps<{
    // The organization the URL addresses — the first segment of every link this page builds.
    orgSlug: string;
    snippets: Snippets;
    // What this organization MAY serve (RegistryTypeService::effectiveFor()) — the same prop
    // RegistryController::show() sends its own Einrichtung tab, gating the same steps.
    types: string[];
    // The caller's OWN org-wide tokens (`group_id IS NULL`) — never a group-bound one, and
    // never a colleague's. See SetupController::show()'s doc comment. Fed to BOTH
    // RegistrySetup's "Vorhandene Tokens" dropdown (names only, values hidden) and this
    // page's own revoke table below — the only place in the portal an org-wide token can be
    // revoked from at all, since `registries.show`'s own token list is scoped to one group
    // and structurally excludes a `group_id IS NULL` row.
    tokens: TokenRow[];
    // Whether the "Veröffentlichen" ability may be offered on this tab's mint form —
    // RegistryTokenPolicy::create(), asked directly by SetupController rather than read off
    // the shared `portal.may_publish_tokens` prop: this page has no group in hand at all.
    can_publish: boolean;
}>();

const page = usePage<SharedData>();
// Membership — the same question TokenController::store() answers before it mints, and the
// same prop portal/Registry.vue reads for its own mint form. `?? false`: no addressed
// organization means no portal token to mint.
const mayMint = computed(() => page.props.portal?.may_mint_tokens ?? false);

// Same gate as portal/Registry.vue's token-ability filter: an ability the viewer may not mint can
// still exist on a token they already hold, so the filter only limits which of the EXISTING rows
// are shown. It does not limit what may be revoked.
const abilityOptions = computed(() => abilityChoices(props.can_publish));

function abilityLabel(ability: 'read' | 'publish'): string {
    return ability === 'publish' ? 'Veröffentlichen' : 'Lesen';
}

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
            options: abilityOptions.value,
            match: (row, value) => row.ability === value,
        },
    },
});

// brix's head wants its own column shape; `sortable` is opt-in there, the reverse of `ColumnDef`.
const tokenHead: DataTableColumn[] = tokenColumns.map((column) => ({
    key: column.key,
    label: column.label,
    sortable: column.sortable !== false,
}));

const tokenSort = computed((): TableSort =>
    tokenTable.sortKey.value === null ? null : { column: tokenTable.sortKey.value, direction: tokenTable.sortDirection.value },
);

function pressTokenSort(next: TableSort) {
    if (next !== null) {
        tokenTable.toggleSort(next.column);
    }
}

const tokenAbilityFilter = computed({
    get: () => tokenTable.filterValues.ability.value || null,
    set: (value: string | number | null) => tokenTable.setFilter('ability', value === null ? '' : String(value)),
});

const tokenCount = computed(() => tokenCountLabel(tokenTable.matchCount.value, tokenTable.totalCount.value, tokenTable.hasActiveFilters.value));

// V19: the button next to the table opens the create form in the box above.
const setup = ref<InstanceType<typeof RegistrySetup> | null>(null);

function openCreate() {
    setup.value?.openCreate();
}

// V14. The same revoke flow as portal/Registry.vue: the dialog's content outlives `revoking`, or it
// would go blank during its close animation. The delete is TokenController::destroy() through the
// existing `portal.tokens.destroy` route, the only place an org-wide (`group_id IS NULL`) token can
// be revoked from (PortalSetupTest pins the ownership rules).
const revoking = ref<TokenRow | null>(null);
const revokeBusy = ref(false);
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

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Einrichtung', href: `/c/${props.orgSlug}/setup` }];
</script>

<template>
    <Head title="Einrichtung" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <div>
                <h1 class="text-xl font-semibold">Einrichtung</h1>
                <!-- The sentence lives in the tested module, not here — see portalSetup.ts. -->
                <p class="mt-1 text-sm text-muted-foreground">{{ setupIntro() }}</p>
            </div>

            <RegistrySetup
                ref="setup"
                :snippets="props.snippets"
                :types="props.types"
                audience="customer"
                store-route="portal.tokens.store"
                :store-route-params="props.orgSlug"
                :personal-tokens="props.tokens"
                :may-mint="mayMint"
                :may-publish="props.can_publish"
                :token-scope-note="orgTokenScopeWarning()"
            />

            <section class="flex flex-col gap-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="text-lg font-semibold">{{ orgTokensHeading() }}</h2>
                    <Button v-if="mayMint" variant="outline" size="sm" type="button" @click="openCreate">
                        <Plus class="size-4" data-icon="inline-start" />
                        Token erstellen
                    </Button>
                </div>

                <FilterBar label="Tokens filtern">
                    <template #search>
                        <SearchField
                            :model-value="tokenTable.search.value"
                            label="Suchen…"
                            placeholder="Suchen…"
                            @update:model-value="(value) => tokenTable.setSearch(value)"
                        />
                    </template>
                    <SearchSelect v-model="tokenAbilityFilter" :options="abilityOptions" placeholder="Recht" aria-label="Recht" class="w-44" />
                    <template #actions>
                        <Button v-if="tokenTable.hasActiveFilters.value" variant="ghost" size="sm" @click="tokenTable.reset()"> Zurücksetzen </Button>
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
                    :empty-text="tokenTable.hasActiveFilters.value ? NO_FILTER_MATCH : orgTokensEmptyMessage()"
                    aria-label="Organisationsweite Tokens"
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
            </section>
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
