<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import ActivityTimeline from '@/components/kontorfix/ActivityTimeline.vue';
import PackagePicker from '@/components/kontorfix/PackagePicker.vue';
import RegistrySetup from '@/components/kontorfix/RegistrySetup.vue';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import { SearchableSelect } from '@/components/ui/searchable-select';
import StatusPill from '@/components/kontorfix/StatusPill.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatBytes } from '@/lib/bytes';
import { type Severity } from '@/lib/severity';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/vue3';
import { Badge, Card, CardContent, PageHeader, StatSummary, StatTile, Tabs } from '@noix-dev/brix-vue';
import { CalendarClock, Copy, Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import {
    availabilityLabel,
    availabilityNote,
    availabilityOf,
    endsImmediately,
    expiryConsequence,
    immediateWithdrawalNote,
    type AssignedPackage,
    type NameHolding,
} from './packageAssignment';
import RegistryEdit from './partials/RegistryEdit.vue';
import { INDEX_COPY } from './registries';
import {
    DEFAULT_TAB,
    HEADER_COPY,
    headerLead,
    REGISTRY_TABS,
    REGISTRY_TABS_LABEL,
    STAT_COPY,
    TAB_HEADINGS,
    TAB_LABELS,
    type RegistryTab,
} from './registryPage';

interface GroupInfo {
    id: string;
    name: string;
    slug: string;
    public: boolean;
    portal_enabled: boolean;
    // Whether the OWNING organization's customer portal exists at all — see
    // Organization::portal_enabled's docblock. Not the same question as `portal_enabled`
    // above, which only answers whether this registry appears inside that portal once it
    // exists.
    organization_portal_enabled: boolean;
    organization: string | null;
    organization_id: string | null;
    // Supplied by App\Services\Registry\RegistryUrl — the URL form is stated once, in PHP.
    // `url_path` is the path as shown in the header, `url` the canonical URL as it stands,
    // and `url_pattern` that URL with `{registry}` where the slug goes, for the "and this is
    // what it becomes" half of the confirmation. Nothing here is assembled in this file.
    url_path: string;
    url: string;
    url_pattern: string;
}

// The assignment, not just the package: `shared` says whether other tenants receive it
// too, and `available_until`/`in_force` say whether this registry actually serves it right
// now. See `./packageAssignment` for what an expiry does — it is not what it looks like.
type PackageRow = AssignedPackage;

interface DomainRow {
    id: string;
    hostname: string;
}

interface UpstreamRow {
    id: string;
    type: string;
    url: string;
    policy: string;
}

interface TokenRow {
    id: string;
    name: string;
    ability: string;
    last_used_at?: string | null;
}

interface Setup {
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

interface ActivityRow {
    id: number;
    log_name: string | null;
    event: string | null;
    description: string;
    subject_type: string | null;
    subject_id: string | null;
    subject_label: string | null;
    causer: string | null;
    changes: Record<string, unknown>;
    created_at: string | null;
    created_at_exact: string | null;
}

const props = defineProps<{
    group: GroupInfo;
    packages: PackageRow[];
    domains: DomainRow[];
    upstreams: UpstreamRow[];
    tokens: TokenRow[];
    setup: Setup;
    // What this organization MAY serve (RegistryTypeService::effectiveFor()), not what is
    // already in the registry. This used to be `[...new Set(packages.map(p => p.type))]`
    // computed in this file, and a registry with no packages therefore showed no setup
    // instructions at all — the state every registry is in on the day it is created.
    types: string[];
    stats: { downloads: number; storage_bytes: number; packages: number };
    activities: ActivityRow[];
    // The application's own calendar day (`YYYY-MM-DD`), from the controller. Not derived
    // from the browser clock: the application runs in UTC and a browser west of it is on
    // the previous day for several hours, so the two would disagree about whether a chosen
    // date has already passed.
    today: string;
    // Whether the current caller may open admin.organizations.show — customer/organization
    // management is super-admin only (see EnsureSuperAdmin). Decided server-side rather than
    // re-derived here: see GroupController::show()'s docblock on the field of the same name.
    can_manage_organization: boolean;
    // The registry's own vulnerability-blocking threshold and grace period, plus whether
    // scanning is switched on for the instance at all — see GroupController::show()'s
    // docblock on the field of the same name for why `enabled` is not this registry's own
    // setting.
    scan_blocking: { enabled: boolean; severity: Severity | null; grace_days: number };
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.groups.index') },
    { title: props.group.name, href: route('admin.groups.show', props.group.id) },
];

// --- Tabs, in the URL (V38) ---
const tab = useUrlTab<RegistryTab>(() => REGISTRY_TABS, DEFAULT_TAB);
const tabItems = REGISTRY_TABS.map((value) => ({ value, label: TAB_LABELS[value] }));

// --- Package assignment (add existing/quick-created packages to this registry) ---
// Must match PackagePicker.vue's own local `Pkg` — same reasoning as GroupSheet.vue's copy.
const packagesToAdd = ref<{ id: string; name: string; type: 'composer' | 'npm' | 'python' | 'docker'; shared: boolean }[]>([]);

function addPackages() {
    if (packagesToAdd.value.length === 0) {
        return;
    }
    router.post(
        route('admin.groups.packages.store', props.group.id),
        { package_ids: packagesToAdd.value.map((p) => p.id) },
        {
            preserveScroll: true,
            onSuccess: () => {
                packagesToAdd.value = [];
            },
        },
    );
}

function removePackage(packageId: string) {
    router.delete(route('admin.groups.packages.destroy', [props.group.id, packageId]), { preserveScroll: true });
}

const newDomain = ref('');

function addDomain() {
    router.post(
        route('admin.domains.store'),
        { group_id: props.group.id, hostname: newDomain.value },
        {
            preserveScroll: true,
            onSuccess: () => {
                newDomain.value = '';
            },
        },
    );
}

function removeDomain(id: string) {
    router.delete(route('admin.domains.destroy', id), { preserveScroll: true });
}

const newUpstream = ref({
    type: 'composer' as 'composer' | 'npm' | 'python',
    url: '',
    policy: 'proxy' as 'proxy' | 'strict',
    auth_token: '',
    priority: 0,
});

function addUpstream() {
    router.post(
        route('admin.upstreams.store'),
        {
            group_id: props.group.id,
            type: newUpstream.value.type,
            url: newUpstream.value.url,
            policy: newUpstream.value.policy,
            auth_token: newUpstream.value.auth_token || null,
            priority: newUpstream.value.priority,
        },
        {
            preserveScroll: true,
            onSuccess: () => {
                newUpstream.value = { type: 'composer', url: '', policy: 'proxy', auth_token: '', priority: 0 };
            },
        },
    );
}

function removeUpstream(id: string) {
    router.delete(route('admin.upstreams.destroy', id), { preserveScroll: true });
}

const pageProps = usePage();
// Attaching a hostname is operator-only server-side (routes/web.php) — a hostname is an
// instance-wide, globally unique claim. Detaching stays with the owning organization.
const isSuper = computed(() => (pageProps.props.auth as { can?: { super?: boolean } } | undefined)?.can?.super === true);
const canAttachDomain = isSuper;

// --- Availability of a single assignment (group_package.available_until) ---
//
// One row at a time: the editor opens on the row it edits, seeded with the day that row
// already carries. `editedUntil` is the raw `YYYY-MM-DD` of the date input; the empty string
// is "no date", which the server is sent as null.
const editingAssignment = ref<string | null>(null);
const editedUntil = ref('');
const savingAssignment = ref(false);

// A date already in the past is allowed, and is the safe way to withdraw a share: delivery
// stops at once while the name stays suppressed against the upstream, which detaching does
// not do. The field has no lower bound, so the consequence is spelled out while the operator
// is still choosing. The comparison lives in `./packageAssignment` and runs against the
// SERVER's day, never the browser's.
const withdrawsImmediately = computed(() => endsImmediately(editedUntil.value, props.today));

// The row whose editor was last submitted. The error bag is page-wide, so without this a
// refusal on one assignment would still be showing in the editor of the next row the
// operator opens, against a package it says nothing about.
const submittedAssignment = ref<string | null>(null);

function editAvailability(pkg: PackageRow) {
    editingAssignment.value = pkg.id;
    editedUntil.value = pkg.available_until ?? '';
}

function cancelAvailability() {
    editingAssignment.value = null;
    editedUntil.value = '';
    // Otherwise reopening the same row after cancelling brings back the refusal it was
    // cancelled out of — stale rather than misleading, but there is nothing to say.
    submittedAssignment.value = null;
}

/**
 * Whether a second row follows this package's main row — the editor, or the consequence
 * note. Stated once because the main row's separator and those two rows' `v-if`s have to
 * agree; when they drifted apart the note rendered below the separator and read as the next
 * package's.
 */
function hasBlockRow(pkg: PackageRow): boolean {
    return editingAssignment.value === pkg.id || noteFor(pkg) !== null;
}

/**
 * What the copy needs about this row: whether the organization already holds the name — the
 * one thing in the text an operator can act on wrongly — and how to name the ecosystem, which
 * the rule is per. The label comes from the PackageType enum through the shared composable,
 * so the console names ecosystems in one place.
 */
// The PackageType enum's own labels, shared to the frontend via Inertia. Not a table here:
// the console names ecosystems in one place.
const { label: registryTypeLabel } = useRegistryTypes();

function holdingFor(pkg: PackageRow): NameHolding {
    return { ownedByRegistryOrg: pkg.owned_by_registry_org, type: pkg.type, typeLabel: registryTypeLabel(pkg.type) };
}

/** This row's consequence note. */
function noteFor(pkg: PackageRow): string | null {
    return availabilityNote(availabilityOf(pkg), holdingFor(pkg));
}

// The guard that refuses a name collision (App\Services\Package\SharedAssignment) keys its
// refusal `package_ids` — the key every other writer of this pivot uses. It is not this
// form's field name, but it is the guard's, and restating the rule under a second key would
// be a second statement of it. The one sentence prepended here is context, not a second
// statement: the guard's own text names the conflict and the remedy but not what was refused,
// which on the attach path is obvious and here is not.
//
// Shown only on the row that was actually submitted; the error bag itself is page-wide.
const assignmentErrors = computed(() => {
    const errors =
        submittedAssignment.value !== null && submittedAssignment.value === editingAssignment.value
            ? (pageProps.props.errors as Record<string, string> | undefined)
            : undefined;

    return {
        available_until: errors?.available_until,
        collision:
            errors?.package_ids === undefined ? undefined : `Die Verfügbarkeit der Zuweisung kann nicht geändert werden: ${errors.package_ids}`,
    };
});

function saveAvailability(packageId: string) {
    savingAssignment.value = true;
    submittedAssignment.value = packageId;
    router.put(
        route('admin.groups.packages.update', [props.group.id, packageId]),
        { available_until: editedUntil.value === '' ? null : editedUntil.value },
        {
            preserveScroll: true,
            onSuccess: () => cancelAvailability(),
            onFinish: () => {
                savingAssignment.value = false;
            },
        },
    );
}

const plainTextToken = computed(() => (pageProps.props.flash as { plainTextToken?: string } | undefined)?.plainTextToken ?? null);
const tokenCalloutDismissed = ref(false);
watch(plainTextToken, (v) => {
    if (v) {
        tokenCalloutDismissed.value = false;
    }
});
const showTokenCallout = computed(() => !!plainTextToken.value && !tokenCalloutDismissed.value);

const tokenForm = useForm({
    organization_id: props.group.organization_id,
    group_id: props.group.id,
    name: '',
    ability: 'read' as 'read' | 'publish',
});

function submitToken() {
    tokenForm.post(route('admin.tokens.store'), { preserveScroll: true, onSuccess: () => tokenForm.reset('name') });
}

function destroyToken(id: string) {
    router.delete(route('admin.tokens.destroy', id), { preserveScroll: true, onBefore: () => confirm('Token wirklich widerrufen?') });
}

const tokenCopied = ref(false);

async function copyToken() {
    if (!plainTextToken.value) {
        return;
    }
    try {
        await navigator.clipboard.writeText(plainTextToken.value);
        tokenCopied.value = true;
        setTimeout(() => (tokenCopied.value = false), 2000);
    } catch {
        tokenCopied.value = false;
    }
}
</script>

<template>
    <Head :title="props.group.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <header class="flex flex-col gap-3">
                <!-- brix draws the description as plain text, so the address is no longer set in mono. -->
                <PageHeader :title="props.group.name" :description="headerLead(props.group.url_path, props.group.organization)">
                    <template #badges>
                        <Badge :tone="props.group.public ? 'success' : 'neutral'">
                            {{ props.group.public ? HEADER_COPY.public : HEADER_COPY.private }}
                        </Badge>
                        <Badge v-if="!props.group.portal_enabled" tone="neutral" :title="INDEX_COPY.collectionTitle">
                            {{ INDEX_COPY.collection }}
                        </Badge>
                    </template>
                    <!-- The activity log is operator-only (V38); anyone else would land on a 403. -->
                    <template v-if="isSuper" #actions>
                        <Link
                            :href="route('admin.activity.index', { subject_type: 'Group', subject_id: props.group.id })"
                            class="text-sm text-primary-on-wash underline-offset-4 hover:underline"
                        >
                            {{ HEADER_COPY.activity }}
                        </Link>
                    </template>
                </PageHeader>

                <!-- Rolled up over every assigned package, lapsed assignments included. -->
                <StatSummary class="w-fit">
                    <StatTile
                        size="summary"
                        :label="STAT_COPY.downloads"
                        :value="props.stats.downloads.toLocaleString('de-DE')"
                        :detail="STAT_COPY.downloadsDetail"
                    />
                    <StatTile size="summary" :label="STAT_COPY.storage" :value="formatBytes(props.stats.storage_bytes)" />
                    <StatTile size="summary" :label="STAT_COPY.packages" :value="props.stats.packages" />
                </StatSummary>
            </header>

            <Tabs
                :items="tabItems"
                :model-value="tab"
                kind="tabs"
                :list-label="REGISTRY_TABS_LABEL"
                @update:model-value="tab = $event as RegistryTab"
            >
                <template #bearbeiten>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.bearbeiten }}</h2>
                        <RegistryEdit
                            :group="props.group"
                            :can-manage-organization="props.can_manage_organization"
                            :scan-blocking="props.scan_blocking"
                        />
                    </div>
                </template>

                <template #pakete>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.pakete }}</h2>
                        <section class="flex flex-col gap-4">
                            <div class="flex flex-col gap-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                                <div>
                                    <h2 class="text-sm font-medium">Pakete zuweisen</h2>
                                    <p class="text-xs text-muted-foreground">
                                        Vorhandenes Paket suchen oder direkt neu anlegen, dann dieser Registry hinzufügen.
                                    </p>
                                </div>
                                <PackagePicker v-model="packagesToAdd" create-button :create-group-id="props.group.id" />
                                <div>
                                    <Button type="button" :disabled="packagesToAdd.length === 0" @click="addPackages">
                                        <Plus class="size-4" />
                                        {{ packagesToAdd.length > 0 ? `${packagesToAdd.length} Paket(e) hinzufügen` : 'Hinzufügen' }}
                                    </Button>
                                </div>
                            </div>

                            <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Name</th>
                                            <th class="px-4 py-3 font-medium">Typ</th>
                                            <th class="px-4 py-3 font-medium">Status</th>
                                            <th class="px-4 py-3 font-medium">Verfügbarkeit</th>
                                            <th class="px-4 py-3 font-medium">Aktionen</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <template v-for="pkg in props.packages" :key="pkg.id">
                                            <!-- The separator belongs to the LAST row of this package's block, so
                                             the main row gives it up whenever the note or the editor follows it.
                                             Keeping it here would put the red 404 explanation below a separator,
                                             where it reads as belonging to the next package — an outage warning
                                             attributed to the wrong package is worse than none. -->
                                            <tr
                                                :class="
                                                    hasBlockRow(pkg)
                                                        ? ''
                                                        : 'border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border'
                                                "
                                            >
                                                <td class="px-4 py-3 font-mono">
                                                    <!-- Same rule as the row actions below, for the same reason: an
                                                     operator who may not manage this assignment is not permitted on
                                                     the package page either, so a link there answers 403. Offering
                                                     it and refusing it is the defect the hidden actions avoid; the
                                                     name is still shown, because they are entitled to know what
                                                     their registry carries — only not to open it. -->
                                                    <div class="flex items-center gap-2">
                                                        <Link
                                                            v-if="pkg.manageable"
                                                            :href="route('admin.packages.show', pkg.id)"
                                                            class="hover:underline"
                                                        >
                                                            {{ pkg.name }}
                                                        </Link>
                                                        <span v-else>{{ pkg.name }}</span>
                                                        <SharedBadge v-if="pkg.shared" />
                                                    </div>
                                                </td>
                                                <td class="px-4 py-3">{{ pkg.type }}</td>
                                                <td class="px-4 py-3"><StatusPill :status="pkg.sync_status" /></td>
                                                <td class="px-4 py-3">
                                                    <!-- The whole point of this column: an assignment past its date used
                                                     to look exactly like a live one here, while the registry served
                                                     nothing and the customer's build got a 404. -->
                                                    <span
                                                        :class="
                                                            cn(
                                                                'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium',
                                                                pkg.in_force
                                                                    ? 'border-sidebar-border/70 text-muted-foreground dark:border-sidebar-border'
                                                                    : 'border-destructive/30 bg-destructive/10 text-destructive',
                                                            )
                                                        "
                                                    >
                                                        {{ availabilityLabel(availabilityOf(pkg)) }}
                                                    </span>
                                                </td>
                                                <td class="px-4 py-3">
                                                    <!-- Hidden rather than disabled for an assignment this operator may not
                                                     manage: both actions answer 403, and the registry's own admin is not
                                                     the one who decides whether their customer keeps a shared package.
                                                     The label names the OWNING organization, not the operator: the guard
                                                     asks about the package's `organization_id`, and only the sharing gate
                                                     asks about `is_operator`. Identical today, but a label promising
                                                     something the rule does not check is how copy starts drifting. -->
                                                    <div v-if="pkg.manageable" class="flex items-center gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            :aria-label="`Verfügbarkeit von ${pkg.name} bearbeiten`"
                                                            @click="editingAssignment === pkg.id ? cancelAvailability() : editAvailability(pkg)"
                                                        >
                                                            <CalendarClock class="size-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label="Paket aus Registry entfernen"
                                                            @click="removePackage(pkg.id)"
                                                        >
                                                            <Trash2 class="size-4 text-destructive" />
                                                        </Button>
                                                    </div>
                                                    <span v-else class="text-xs text-muted-foreground"
                                                        >Von der Eigentümer-Organisation verwaltet</span
                                                    >
                                                </td>
                                            </tr>
                                            <!-- What this assignment currently means for the customer. Shown without
                                             opening the editor, because the operator reading a failing build needs
                                             the diagnosis, not a form. -->
                                            <tr
                                                v-if="noteFor(pkg) && editingAssignment !== pkg.id"
                                                class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                                            >
                                                <td
                                                    colspan="5"
                                                    class="px-4 pb-3 text-xs"
                                                    :class="pkg.in_force ? 'text-muted-foreground' : 'text-destructive'"
                                                >
                                                    {{ noteFor(pkg) }}
                                                </td>
                                            </tr>
                                            <tr
                                                v-if="editingAssignment === pkg.id"
                                                class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                                            >
                                                <td colspan="5" class="px-4 pb-4">
                                                    <div class="flex flex-col gap-2">
                                                        <Label :for="`available-until-${pkg.id}`">Verfügbar bis (leer = unbefristet)</Label>
                                                        <!-- No `min`: a date already past is legitimate, and is the only
                                                         way to say "stop delivering now, keep the name blocked". -->
                                                        <Input :id="`available-until-${pkg.id}`" v-model="editedUntil" type="date" class="max-w-xs" />
                                                        <p class="max-w-2xl text-xs text-muted-foreground">
                                                            {{ expiryConsequence(holdingFor(pkg)) }}
                                                        </p>
                                                        <p v-if="withdrawsImmediately" class="max-w-2xl text-xs text-copper-hi">
                                                            {{ immediateWithdrawalNote(holdingFor(pkg)) }}
                                                        </p>
                                                        <InputError :message="assignmentErrors.available_until" />
                                                        <InputError :message="assignmentErrors.collision" />
                                                        <div class="flex gap-2">
                                                            <Button size="sm" :disabled="savingAssignment" @click="saveAvailability(pkg.id)">
                                                                Speichern
                                                            </Button>
                                                            <Button variant="outline" size="sm" @click="cancelAvailability">Abbrechen</Button>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        </template>
                                        <tr v-if="props.packages.length === 0">
                                            <td colspan="5" class="px-4 py-8 text-center text-muted-foreground">
                                                Noch keine Pakete in dieser Registry.
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                </template>

                <template #domains>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.domains }}</h2>
                        <section class="flex flex-col gap-3">
                            <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                                <ul v-if="props.domains.length > 0" class="divide-y divide-sidebar-border/70 dark:divide-sidebar-border">
                                    <li v-for="domain in props.domains" :key="domain.id" class="flex items-center justify-between gap-4 px-4 py-3">
                                        <span class="font-mono text-sm">{{ domain.hostname }}</span>
                                        <Button variant="ghost" size="icon" aria-label="Domain entfernen" @click="removeDomain(domain.id)">
                                            <Trash2 class="size-4 text-destructive" />
                                        </Button>
                                    </li>
                                </ul>
                                <p v-else class="px-4 py-8 text-center text-sm text-muted-foreground">Keine Domains hinterlegt.</p>
                            </div>
                            <form v-if="canAttachDomain" class="flex flex-wrap items-end gap-3" @submit.prevent="addDomain">
                                <div class="flex flex-col gap-1.5">
                                    <label for="new-domain" class="text-sm font-medium">Hostname</label>
                                    <input
                                        id="new-domain"
                                        v-model="newDomain"
                                        type="text"
                                        placeholder="packages.example.test"
                                        class="w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:ring-1 focus:ring-ring focus:outline-hidden"
                                    />
                                </div>
                                <Button type="submit">Hinzufügen</Button>
                            </form>
                            <p v-else class="text-sm text-muted-foreground">
                                Neue Hostnamen werden vom Betreiber der Instanz eingetragen — ein Hostname gilt instanzweit.
                            </p>
                        </section>
                    </div>
                </template>

                <template #upstreams>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.upstreams }}</h2>
                        <section class="flex flex-col gap-3">
                            <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Typ</th>
                                            <th class="px-4 py-3 font-medium">URL</th>
                                            <th class="px-4 py-3 font-medium">Policy</th>
                                            <th class="px-4 py-3 font-medium">Aktionen</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="upstream in props.upstreams"
                                            :key="upstream.id"
                                            class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                                        >
                                            <td class="px-4 py-3">{{ upstream.type }}</td>
                                            <td class="px-4 py-3 font-mono text-muted-foreground">{{ upstream.url }}</td>
                                            <td class="px-4 py-3">{{ upstream.policy }}</td>
                                            <td class="px-4 py-3">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label="Upstream entfernen"
                                                    @click="removeUpstream(upstream.id)"
                                                >
                                                    <Trash2 class="size-4 text-destructive" />
                                                </Button>
                                            </td>
                                        </tr>
                                        <tr v-if="props.upstreams.length === 0">
                                            <td colspan="4" class="px-4 py-8 text-center text-muted-foreground">Keine Upstreams konfiguriert.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <form class="flex flex-wrap items-end gap-3" @submit.prevent="addUpstream">
                                <div class="flex flex-col gap-1.5">
                                    <label for="new-upstream-type" class="text-sm font-medium">Typ</label>
                                    <SearchableSelect
                                        id="new-upstream-type"
                                        v-model="newUpstream.type"
                                        class="min-w-40"
                                        :options="[
                                            { value: 'composer', label: 'composer' },
                                            { value: 'npm', label: 'npm' },
                                            { value: 'python', label: 'python' },
                                        ]"
                                    />
                                </div>
                                <div class="flex flex-col gap-1.5">
                                    <label for="new-upstream-url" class="text-sm font-medium">URL</label>
                                    <input
                                        id="new-upstream-url"
                                        v-model="newUpstream.url"
                                        type="text"
                                        placeholder="https://repo.packagist.org"
                                        class="w-full min-w-64 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:ring-1 focus:ring-ring focus:outline-hidden"
                                    />
                                </div>
                                <div class="flex flex-col gap-1.5">
                                    <label for="new-upstream-policy" class="text-sm font-medium">Policy</label>
                                    <SearchableSelect
                                        id="new-upstream-policy"
                                        v-model="newUpstream.policy"
                                        class="min-w-40"
                                        :options="[
                                            { value: 'proxy', label: 'proxy' },
                                            { value: 'strict', label: 'strict' },
                                        ]"
                                    />
                                </div>
                                <div class="flex flex-col gap-1.5">
                                    <label for="new-upstream-priority" class="text-sm font-medium">Priorität</label>
                                    <input
                                        id="new-upstream-priority"
                                        v-model.number="newUpstream.priority"
                                        type="number"
                                        min="0"
                                        class="w-24 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:ring-1 focus:ring-ring focus:outline-hidden"
                                    />
                                </div>
                                <div class="flex flex-col gap-1.5">
                                    <label for="new-upstream-token" class="text-sm font-medium">Auth-Token (optional)</label>
                                    <input
                                        id="new-upstream-token"
                                        v-model="newUpstream.auth_token"
                                        type="password"
                                        autocomplete="off"
                                        placeholder="für private Upstreams"
                                        class="w-full min-w-56 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:ring-1 focus:ring-ring focus:outline-hidden"
                                    />
                                </div>
                                <Button type="submit">Hinzufügen</Button>
                            </form>
                        </section>
                    </div>
                </template>

                <template #tokens>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.tokens }}</h2>
                        <section class="flex flex-col gap-4">
                            <div v-if="showTokenCallout" class="rounded-xl border border-copper/30 bg-copper/10 p-4">
                                <div class="flex items-start justify-between gap-4">
                                    <div class="min-w-0 flex-1 space-y-2">
                                        <p class="font-medium text-copper-hi">Neuer Token erstellt</p>
                                        <p
                                            class="rounded-md border border-copper/20 bg-background/60 px-3 py-2 font-mono text-sm break-all select-all"
                                        >
                                            {{ plainTextToken }}
                                        </p>
                                        <p class="text-sm text-muted-foreground">
                                            Dieser Token wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.
                                        </p>
                                    </div>
                                    <div class="flex shrink-0 items-center gap-2">
                                        <Button variant="outline" size="sm" @click="copyToken">
                                            <Copy class="size-4" />
                                            {{ tokenCopied ? 'Kopiert!' : 'Kopieren' }}
                                        </Button>
                                        <Button variant="ghost" size="sm" @click="tokenCalloutDismissed = true">Schließen</Button>
                                    </div>
                                </div>
                            </div>

                            <form
                                class="grid gap-4 rounded-xl border border-sidebar-border/70 p-4 sm:grid-cols-[1fr_auto_auto] sm:items-end dark:border-sidebar-border"
                                @submit.prevent="submitToken"
                            >
                                <div class="grid gap-2">
                                    <Label for="token_name">Name</Label>
                                    <Input id="token_name" v-model="tokenForm.name" placeholder="ci-token" autocomplete="off" />
                                    <InputError :message="tokenForm.errors.name" />
                                </div>

                                <div class="grid gap-2">
                                    <Label for="token_ability">Recht</Label>
                                    <SearchableSelect
                                        id="token_ability"
                                        v-model="tokenForm.ability"
                                        :options="[
                                            { value: 'read', label: 'Lesen' },
                                            { value: 'publish', label: 'Veröffentlichen' },
                                        ]"
                                    />
                                    <InputError :message="tokenForm.errors.ability" />
                                </div>

                                <Button type="submit" :disabled="tokenForm.processing">
                                    <Plus class="size-4" />
                                    Token erstellen
                                </Button>
                            </form>

                            <div class="overflow-x-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                                <table class="w-full text-left text-sm">
                                    <thead class="border-b border-sidebar-border/70 bg-muted/50 dark:border-sidebar-border">
                                        <tr>
                                            <th class="px-4 py-3 font-medium">Name</th>
                                            <th class="px-4 py-3 font-medium">Recht</th>
                                            <th class="px-4 py-3 font-medium">Aktionen</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="token in props.tokens"
                                            :key="token.id"
                                            class="border-b border-sidebar-border/70 last:border-0 dark:border-sidebar-border"
                                        >
                                            <td class="px-4 py-3 font-mono">{{ token.name }}</td>
                                            <td class="px-4 py-3">{{ token.ability }}</td>
                                            <td class="px-4 py-3">
                                                <Button variant="ghost" size="icon" aria-label="Token widerrufen" @click="destroyToken(token.id)">
                                                    <Trash2 class="size-4 text-destructive" />
                                                </Button>
                                            </td>
                                        </tr>
                                        <tr v-if="props.tokens.length === 0">
                                            <td colspan="3" class="px-4 py-8 text-center text-muted-foreground">Noch keine Tokens erstellt.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                </template>

                <template #einrichtung>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.einrichtung }}</h2>
                        <RegistrySetup
                            :snippets="props.setup"
                            :types="props.types"
                            audience="operator"
                            store-route="admin.tokens.store"
                            :store-payload="{ organization_id: props.group.organization_id, group_id: props.group.id }"
                            :personal-tokens="props.tokens"
                        />
                    </div>
                </template>

                <template #aktivitaet>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.aktivitaet }}</h2>
                        <Card>
                            <CardContent>
                                <ActivityTimeline :activities="props.activities" compact />
                            </CardContent>
                        </Card>
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
