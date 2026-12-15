<script setup lang="ts">
import ActivityTimeline from '@/components/kontorfix/ActivityTimeline.vue';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import StatusPill from '@/components/kontorfix/StatusPill.vue';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { useOperatorChannel, type PackagePayload } from '@/composables/useOperatorChannel';
import { usePackageSyncStatus } from '@/composables/usePackageSyncStatus';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatBytes } from '@/lib/bytes';
import { formatDayOrDash } from '@/lib/dates';
import { type SyncStatus } from '@/lib/syncStatusPoll';
import { tabQuery } from '@/lib/urlTabs';
import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
    Card,
    CardContent,
    CodeSnippet,
    FormField,
    Input,
    Label,
    Prose,
    SearchSelect,
    SelectField,
    StatSummary,
    StatTile,
    SwitchField,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
    Tabs,
} from '@noix-dev/brix-vue';
import { ExternalLink } from 'lucide-vue-next';
import { computed, nextTick, ref } from 'vue';
import {
    abandonedSentence,
    dependenciesHeading,
    DIST_COLUMNS,
    DIST_TABLE_LABEL,
    distKind,
    downloadCount,
    INSTALL_SNIPPET_LABEL,
    MIRROR_FORM,
    mirrorLine,
    NO_DEPENDENCIES,
    NO_INSTALL_COMMAND,
    PACKAGE_TABS_LABEL,
    packageTabs,
    README_IMAGES_NOTE,
    readmeFallback,
    REPLACEMENT_LEAD,
    RESYNC_LABEL,
    SOURCE_FORM,
    STAT_LABELS,
    statFigures,
    SYNC_FAILED_TITLE,
    SYNC_STALE_NOTE,
    syncedAtLine,
    tokenLabel,
    tokenState,
    VERSION_LABEL,
    versionCountLabel,
    VERSIONS_EMPTY,
    versionUsage,
    type PackageTab,
} from './adminPackages';
import Freigaben from './partials/Freigaben.vue';
import type { AssignableGroup, AssignmentRow, LicensableOrganization, OrganizationLicenceRow } from './partials/freigaben';
import PackageAdministration from './partials/PackageAdministration.vue';
import PackageRegistries from './partials/PackageRegistries.vue';
import { credentialChoices, credentialFromChoice, NO_CREDENTIAL_CHOICE, PRIVATE_REPOSITORY_LABEL, TOKEN_PLACEHOLDER } from './packageForm';

interface Dependencies {
    runtime: Record<string, string>;
    dev: Record<string, string>;
}

interface VersionRow {
    version: string;
    released_at: string | null;
    reference: string | null;
    dependencies: Dependencies;
    // Null for a viewer who may not manage the package's assignments — see
    // PackageController::show()'s trim: this is a cross-customer usage figure, the exact
    // same aggregate `stats.downloads` is built from, just unsummed.
    download_count: number | null;
    dist_size: number | null;
}

interface GroupRow {
    id: string;
    name: string;
    slug: string;
    // The registry's path, from App\Services\Registry\RegistryUrl — the slug alone is only
    // the second of the address's two segments.
    url_path: string;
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

interface PythonDistRow {
    filename: string;
    version: string;
    filetype: string;
    // Both null for a viewer who may not manage the package's assignments — see
    // VersionRow's download_count/dist_size for why.
    size: number | null;
    download_count: number | null;
    uploaded_at: string | null;
}

const props = defineProps<{
    package: {
        id: string;
        type: 'composer' | 'npm' | 'python';
        source_mode: 'publish' | 'git';
        is_git_sourced: boolean;
        name: string;
        description: string | null;
        readme_html: string | null;
        repository_url: string | null;
        git_credential_id: string | null;
        has_repository_token: boolean;
        sync_status: 'pending' | 'syncing' | 'synced' | 'failed';
        sync_error: string | null;
        synced_at: string | null;
        abandoned_at: string | null;
        replacement_package: string | null;
        abandonment_reason: string | null;
        shared: boolean;
        // The mirror source this package imports from, for a mirror-sourced package; null
        // for every other source mode (git, publish). See PackageController::show().
        // `source_id`/`source_name` both go null together when the assigned MirrorSource was
        // deleted (nullOnDelete) — source_mode stays 'mirror', so `mirror` itself stays
        // non-null and the retarget form below is the fix path.
        mirror: { source_id: string | null; source_name: string | null; mirror_name: string } | null;
    };
    versions: VersionRow[];
    pythonDists: PythonDistRow[];
    gitCredentials: { id: string; name: string; provider: string }[];
    // The retarget form's source picker: reusable mirror sources this package could point
    // at instead, already scoped server-side to its own organization and type. Null for
    // every non-mirror package — see PackageController::show().
    mirrorSources: { id: string; name: string }[] | null;
    groups: GroupRow[];
    sharedElsewhere: number;
    /**
     * The Installation tab's command, built by `SetupSnippetBuilder::installCommand()` from a
     * real registry's address — never assembled here.
     *
     * It WAS assembled here, as `{composer: …, npm: …, python: `pip install ${name}`}`: the
     * registry-less pip command that resolves against PyPI and installs a stranger's package
     * of the same name, still being printed on the operator's side after the portal stopped.
     * A command needs a registry, and only the server knows which of this package's registries
     * it is (see PackageController::show()).
     *
     * Null when the package is in no registry this viewer can see — there is no address to
     * build one from, and no command is the honest answer. Docker never arrives here: show()
     * redirects a Docker repository to its own page.
     */
    install: string | null;
    stats: { downloads: number; storage_bytes: number; versions: number };
    activities: ActivityRow[];
    // Whether the viewer holds the share-packages ability — passed from the server rather
    // than re-derived here, since the rule behind it (super-admin, or an operator-org
    // maintainer once the instance setting allows it) is not something the client knows.
    canSharePackages: boolean;
    // The "Freigaben" tab — see Admin\PackageController::show() and ./partials/freigaben.ts
    // for the shapes and the reasoning behind each of them.
    can_manage_assignments: boolean;
    assignments: AssignmentRow[];
    major_lines: string[];
    assignable_groups: AssignableGroup[];
    organization_licences: OrganizationLicenceRow[];
    licensable_organizations: LicensableOrganization[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Pakete', href: '/admin/packages' },
    { title: props.package.name, href: route('admin.packages.show', props.package.id) },
];

// Version selector: defaults to the newest version (props.versions[0], guaranteed by VersionOrder::sort()).
const selectedVersion = ref<string>(props.versions[0]?.version ?? '');

// SearchSelect speaks `string | number | null`; the picker has no clear button, so a null only
// arrives if brix sends one anyway, and then the choice stays.
const versionModel = computed({
    get: () => selectedVersion.value,
    set: (value: string | number | null) => {
        if (value !== null) {
            selectedVersion.value = String(value);
        }
    },
});

const currentVersion = computed(() => props.versions.find((v) => v.version === selectedVersion.value) ?? null);

const versionOptions = computed(() => props.versions.map((v) => ({ value: v.version, label: v.version })));

const dependencyColumns = computed(() =>
    currentVersion.value === null
        ? []
        : (['runtime', 'dev'] as const).map((kind) => {
              const entries = Object.entries(currentVersion.value!.dependencies[kind]);

              return { kind, heading: dependenciesHeading(kind, entries.length), entries };
          }),
);

// --- Edit repository source ---
const isGitSourced = computed(() => props.package.is_git_sourced);

// A publish-mode package may still carry a repository_url — reference-only, and exactly
// what the npm migration leaves behind. SyncPackage's failure message tells that operator
// to remove the URL, so the tab holding the field has to open for them too; gating it on
// is_git_sourced alone made the recommended remedy unreachable.
//
// `can_manage_assignments`, first: since the Freigaben tab's viewing guard widened to admit
// a customer who only RECEIVES a shared package, `repository_url` is null and
// `is_git_sourced` alone can no longer decide this tab for that viewer — the server already
// withholds every field this tab would render (PackageController::show()'s trim), and the
// tab itself must not open on nothing to edit that belongs to another organization anyway.
const canEditSource = computed(() => props.can_manage_assignments && (isGitSourced.value || props.package.repository_url !== null));

// --- Tabs, in the URL (V25) ---
// The tab list is this viewer's: a receiving viewer opening `?tab=verwaltung` lands on
// Übersicht, because useUrlTab re-validates against the list.
const tabs = computed(() =>
    packageTabs({
        type: props.package.type,
        canEditSource: canEditSource.value,
        canManage: props.can_manage_assignments,
        versions: props.versions.length,
        dists: props.pythonDists.length,
    }),
);

const tab = useUrlTab<PackageTab>(() => tabs.value.map((t) => t.value), 'uebersicht');

// The README empty state points at the tab that actually replaces "Versionen" for this
// package type — Python shows "Distributionen" there instead.
const readmeFallbackParts = computed(() => readmeFallback(props.package.type));

const installationHref = tabQuery<PackageTab>('installation', 'uebersicht');

// The README fallback's link switches tabs in place, and the link's own panel unmounts with it.
// Focus goes to the Installation panel (brix's tab panels are focusable), not to the document.
const tabsRef = ref<{ $el: HTMLElement } | null>(null);

async function openInstallationTab() {
    tab.value = 'installation';
    await nextTick();
    tabsRef.value?.$el.querySelector<HTMLElement>('[data-testid="tabpanel-installation"]')?.focus();
}

// --- Header figures (V28: withheld figures read "—" for a receiving viewer) ---
const figures = computed(() => statFigures(props.stats, !props.can_manage_assignments));

// The Freigaben editor's preview line only — see freigaben.ts's highestAdmittedForPreview()
// for why the order this arrives in does not matter. Python is file-centric, so its
// versions come from the dist list rather than package_versions, same as `stats` above.
const freigabenVersions = computed(() =>
    props.package.type === 'python' ? props.pythonDists.map((d) => d.version) : props.versions.map((v) => v.version),
);

const credentialOptions = computed(() => credentialChoices(props.gitCredentials));

const sourceForm = useForm({
    repository_url: props.package.repository_url ?? '',
    is_private: props.package.git_credential_id !== null || props.package.has_repository_token,
    git_credential_id: props.package.git_credential_id ?? '',
    repository_token: '',
});

function saveSource() {
    sourceForm
        .transform((d) => ({
            repository_url: d.repository_url,
            git_credential_id: d.is_private ? d.git_credential_id || null : null,
            repository_token: d.is_private && !d.git_credential_id ? d.repository_token || null : null,
            // Switching to public (or to a managed credential) clears any inline token.
            remove_token: !d.is_private || !!d.git_credential_id,
        }))
        .put(route('admin.packages.update', props.package.id), {
            preserveScroll: true,
            onSuccess: () => (sourceForm.repository_token = ''),
        });
}

// Retries a sync without touching the stored source — the only other way was re-submitting
// the form above with the same values. Offered on the Quelle tab for git-sourced packages and
// in the header's mirror line for mirror packages (V33); the server refuses only a
// publish-based package, with 409. The server sets the package back to `pending` before it
// queues the job, so the re-render carries a non-terminal status and the seed watcher in
// usePackageSyncStatus re-arms the polling below. Before it did, the status came back as the
// old `synced`/`failed`, polling stood down, and only a broadcast receiver saw the new run.
const resyncForm = useForm({});

function resyncPackage() {
    resyncForm.post(route('admin.packages.resync', props.package.id), { preserveScroll: true });
}

// --- Retarget mirror source ---
// The mirror line's "Ändern" affordance — same inline-edit shape as the retention card's
// "Eigene Regeln bearbeiten" toggle on DockerTags.vue: a ref gates a small form, opening it
// (re-)seeds the form from the current props rather than trusting useForm's one-time initial
// snapshot, since a prior successful save already changed what those props hold.
const editingMirror = ref(false);

const mirrorSourceOptions = computed(() => (props.mirrorSources ?? []).map((s) => ({ value: s.id, label: s.name })));

const mirrorForm = useForm({
    mirror_source_id: props.package.mirror?.source_id ?? '',
    mirror_name: props.package.mirror?.mirror_name ?? '',
});

// SearchSelect speaks `string | number | null`; the form keeps a string, '' for none.
const mirrorSourceModel = computed({
    get: () => mirrorForm.mirror_source_id || null,
    set: (value: string | number | null) => {
        mirrorForm.mirror_source_id = value === null ? '' : String(value);
    },
});

function openMirrorEdit() {
    mirrorForm.mirror_source_id = props.package.mirror?.source_id ?? '';
    mirrorForm.mirror_name = props.package.mirror?.mirror_name ?? '';
    mirrorForm.clearErrors();
    editingMirror.value = true;
}

function cancelMirrorEdit() {
    mirrorForm.clearErrors();
    editingMirror.value = false;
}

// Posts to the same endpoint the create-time probe/save already uses
// (Admin\PackageController::update() dispatches to updateMirror() for a mirror-sourced
// package) — no new server route, this is purely the UI this task adds in front of it. A
// successful save re-dispatches SyncMirrorPackage when the source/name actually changed
// (updateMirror()'s own job). The server sets the package to `pending` before it queues the
// run, so the re-render re-arms the sync-status polling below, as for resync.
function saveMirror() {
    mirrorForm.put(route('admin.packages.update', props.package.id), {
        preserveScroll: true,
        onSuccess: () => {
            editingMirror.value = false;
        },
    });
}

// The displayed sync status. Local state, so neither source below mutates the prop.
//
// The broadcast used to be the only source, and it is the one that can be missed: creating
// a package dispatches SyncPackage and redirects straight here, so a small repository is
// routinely synced before this browser has finished subscribing — and the event goes to a
// channel nobody had joined. The composable therefore also reconciles against the server
// until the status is terminal, which is likewise the only thing that corrects the badge
// when realtime is off (no Reverb key at build time) or the account may not subscribe.
//
// The seed is passed as a getter, not a snapshot: Inertia sets `preserveState: true` for
// post/put/patch/delete, so „Jetzt synchronisieren“ re-renders this page with `sync_status`
// back at `pending` (the server's resync sets it) without remounting the component. Reading
// the prop once would have left the badge frozen on the previous terminal value.
const {
    status: syncStatus,
    error: syncError,
    stale: syncStatusStale,
    apply: applySyncStatus,
} = usePackageSyncStatus(
    props.package.id,
    () => ({
        status: props.package.sync_status,
        error: props.package.sync_error,
    }),
    // `admin.packages.syncStatus` keeps `assertCanTouchPackage()` — it was never widened
    // alongside this page's own viewing guard — so a receiving customer on a shared
    // package polling it would just 403 in a loop and end in a false "veraltet" notice.
    // Only a managing viewer can trigger a resync in the first place, so there is nothing
    // for a non-managing one to poll for.
    props.can_manage_assignments,
);

function applyStatus(p: PackagePayload) {
    if (p.id !== props.package.id) {
        return;
    }
    applySyncStatus({ status: p.sync_status as SyncStatus, error: p.error ?? null });
}

// The composable decides whether this account may subscribe at all.
useOperatorChannel({
    onSynced: applyStatus,
    onFailed: applyStatus,
});
</script>

<template>
    <Head :title="props.package.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <header class="flex flex-col gap-3">
                <div class="flex flex-wrap items-center gap-3">
                    <h1 class="font-mono text-2xl font-semibold break-words">{{ props.package.name }}</h1>
                    <TypeBadge :type="props.package.type" />
                    <StatusPill :status="syncStatus" />
                    <!-- Spec §6 wants the marker on the detail page, not only in the listing.
                         Here rather than only on the toggle in Verwaltung: that toggle renders
                         behind `canSharePackages`, so without this an operator who may not
                         change the flag saw no sign the package was shared at all. -->
                    <SharedBadge v-if="props.package.shared" />
                </div>
                <p v-if="props.package.description" class="max-w-2xl text-sm text-muted-foreground">
                    {{ props.package.description }}
                </p>
                <div
                    v-if="props.package.repository_url || props.package.synced_at"
                    class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground"
                >
                    <a
                        v-if="props.package.repository_url"
                        :href="props.package.repository_url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex min-w-0 items-center gap-1.5 break-words text-primary-on-wash hover:underline"
                    >
                        <ExternalLink class="size-3.5 shrink-0" />
                        {{ props.package.repository_url }}
                    </a>
                    <span v-if="props.package.synced_at">{{ syncedAtLine(props.package.synced_at) }}</span>
                </div>

                <div v-if="props.package.mirror" class="flex flex-col gap-2">
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <!-- The MirrorSource was deleted (nullOnDelete) — source_mode stays
                             'mirror', so the warning (not the whole line) is what disappears
                             once a new source is assigned via the form below. -->
                        <span :class="props.package.mirror.source_name ? 'text-muted-foreground' : 'text-warning-on-wash'">
                            {{ mirrorLine(props.package.mirror.source_name, props.package.mirror.mirror_name) }}
                        </span>
                        <Button v-if="!editingMirror" type="button" variant="link" size="sm" class="h-auto p-0" @click="openMirrorEdit">
                            {{ MIRROR_FORM.edit }}
                        </Button>
                        <!-- V33: a mirror package resyncs from here; git packages keep theirs on
                             the Quelle tab. Managing viewers only, as the route itself. -->
                        <Button
                            v-if="props.can_manage_assignments"
                            type="button"
                            variant="outline"
                            size="sm"
                            :loading="resyncForm.processing"
                            @click="resyncPackage"
                        >
                            {{ RESYNC_LABEL }}
                        </Button>
                    </div>

                    <form
                        v-if="editingMirror"
                        class="flex max-w-xl flex-wrap items-start gap-3 rounded-lg border border-border p-3"
                        @submit.prevent="saveMirror"
                    >
                        <FormField v-slot="{ attrs }" :label="MIRROR_FORM.source" :error="mirrorForm.errors.mirror_source_id" class="w-56">
                            <SearchSelect v-bind="attrs" v-model="mirrorSourceModel" :options="mirrorSourceOptions" :clearable="false" />
                        </FormField>
                        <FormField v-slot="{ attrs }" :label="MIRROR_FORM.name" :error="mirrorForm.errors.mirror_name" class="w-56">
                            <Input v-bind="attrs" v-model="mirrorForm.mirror_name" autocomplete="off" class="font-mono" />
                        </FormField>
                        <div class="flex items-center gap-2 self-end">
                            <Button
                                type="submit"
                                size="sm"
                                :loading="mirrorForm.processing"
                                :disabled="!mirrorForm.mirror_source_id || mirrorForm.mirror_name.trim() === ''"
                            >
                                {{ MIRROR_FORM.save }}
                            </Button>
                            <Button type="button" variant="outline" size="sm" :disabled="mirrorForm.processing" @click="cancelMirrorEdit">
                                {{ MIRROR_FORM.cancel }}
                            </Button>
                        </div>
                    </form>
                </div>

                <Callout v-if="syncError" tone="danger" :title="SYNC_FAILED_TITLE">
                    <p class="break-words">{{ syncError }}</p>
                </Callout>
                <!-- The page stopped polling before the sync reached an answer. Saying so beats
                     leaving a badge that has quietly frozen on "Wartet" or "Läuft…". -->
                <Callout v-if="syncStatusStale" tone="warning" role="status" class="w-fit">{{ SYNC_STALE_NOTE }}</Callout>

                <StatSummary class="w-fit">
                    <StatTile size="summary" :label="STAT_LABELS.downloads" :value="figures.downloads" />
                    <StatTile size="summary" :label="STAT_LABELS.storage" :value="figures.storage" />
                    <StatTile size="summary" :label="STAT_LABELS.versions" :value="figures.versions" />
                </StatSummary>
            </header>

            <Callout v-if="props.package.abandoned_at" tone="warning">
                <p>
                    {{ abandonedSentence(props.package.abandoned_at) }}
                    <template v-if="props.package.replacement_package">
                        {{ REPLACEMENT_LEAD }} <strong class="font-mono">{{ props.package.replacement_package }}</strong
                        >.
                    </template>
                </p>
                <p v-if="props.package.abandonment_reason">{{ props.package.abandonment_reason }}</p>
            </Callout>

            <Tabs
                ref="tabsRef"
                :items="tabs"
                :model-value="tab"
                kind="tabs"
                :list-label="PACKAGE_TABS_LABEL"
                @update:model-value="tab = $event as PackageTab"
            >
                <template #uebersicht>
                    <div class="pt-4">
                        <!-- Stored HTML is sanitised at write time by ReadmeRenderer: raw HTML is
                             stripped, unsafe link schemes are refused, and every <img> is unwrapped
                             to its alt text before it reaches this column. `v-html` sits on Prose
                             itself, as brix requires; the offset of 2 draws a README's h1 as a level 3. -->
                        <div v-if="props.package.readme_html" class="rounded-xl border border-border bg-card p-6">
                            <Prose :heading-offset="2" v-html="props.package.readme_html" />
                            <p class="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">{{ README_IMAGES_NOTE }}</p>
                        </div>
                        <p v-else class="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
                            {{ readmeFallbackParts.before
                            }}<a
                                :href="installationHref"
                                class="font-medium text-primary-on-wash hover:underline"
                                @click.prevent="openInstallationTab"
                                >{{ readmeFallbackParts.link }}</a
                            >{{ readmeFallbackParts.after }}
                        </p>
                    </div>
                </template>

                <template #installation>
                    <div class="pt-4">
                        <!-- The command comes whole from the server (SetupSnippetBuilder), built from a
                             real registry's address. No registry this viewer can see means no address,
                             and a command without one is what this tab was fixed to stop printing. -->
                        <CodeSnippet v-if="props.install !== null" :code="props.install" :label="INSTALL_SNIPPET_LABEL" />
                        <p v-else class="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
                            {{ NO_INSTALL_COMMAND }}
                        </p>
                    </div>
                </template>

                <template #registries>
                    <div class="pt-4">
                        <PackageRegistries :groups="props.groups" :shared-elsewhere="props.sharedElsewhere" />
                    </div>
                </template>

                <template #freigaben>
                    <div class="pt-4">
                        <Freigaben
                            :package-id="props.package.id"
                            :package-type="props.package.type"
                            :shared="props.package.shared"
                            :can-manage="props.can_manage_assignments"
                            :assignments="props.assignments"
                            :versions="freigabenVersions"
                            :major-lines="props.major_lines"
                            :assignable-groups="props.assignable_groups"
                            :organization-licences="props.organization_licences"
                            :licensable-organizations="props.licensable_organizations"
                        />
                    </div>
                </template>

                <template v-if="canEditSource" #quelle>
                    <div class="pt-4">
                        <Card class="max-w-xl">
                            <CardContent>
                                <form class="flex flex-col gap-4" @submit.prevent="saveSource">
                                    <p v-if="!isGitSourced" class="text-sm text-muted-foreground">{{ SOURCE_FORM.publishNote }}</p>

                                    <FormField v-slot="{ attrs }" :label="SOURCE_FORM.url" :error="sourceForm.errors.repository_url">
                                        <Input
                                            v-bind="attrs"
                                            v-model="sourceForm.repository_url"
                                            :placeholder="SOURCE_FORM.urlPlaceholder"
                                            autocomplete="off"
                                            class="font-mono"
                                        />
                                    </FormField>

                                    <SwitchField v-model="sourceForm.is_private" side="start" :label="PRIVATE_REPOSITORY_LABEL" />

                                    <template v-if="sourceForm.is_private">
                                        <FormField v-if="props.gitCredentials.length" v-slot="{ attrs }" :label="SOURCE_FORM.storedToken">
                                            <SelectField
                                                v-bind="attrs"
                                                class="max-w-xs"
                                                :model-value="sourceForm.git_credential_id || NO_CREDENTIAL_CHOICE"
                                                :options="credentialOptions"
                                                @update:model-value="
                                                    (choice: string) => (sourceForm.git_credential_id = credentialFromChoice(choice))
                                                "
                                            />
                                        </FormField>
                                        <FormField
                                            v-if="!sourceForm.git_credential_id"
                                            v-slot="{ attrs }"
                                            :label="tokenLabel(props.package.has_repository_token)"
                                            :hint="tokenState(props.package.has_repository_token)"
                                        >
                                            <Input
                                                v-bind="attrs"
                                                v-model="sourceForm.repository_token"
                                                type="password"
                                                :placeholder="TOKEN_PLACEHOLDER"
                                                autocomplete="off"
                                                class="font-mono"
                                            />
                                        </FormField>
                                    </template>

                                    <div class="flex flex-wrap items-center gap-3">
                                        <Button type="submit" :loading="sourceForm.processing">
                                            {{ isGitSourced ? SOURCE_FORM.saveAndSync : SOURCE_FORM.save }}
                                        </Button>
                                        <Button
                                            v-if="isGitSourced"
                                            type="button"
                                            variant="outline"
                                            :loading="resyncForm.processing"
                                            @click="resyncPackage"
                                        >
                                            {{ RESYNC_LABEL }}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                </template>

                <template v-if="props.package.type === 'python'" #distributionen>
                    <div class="pt-4">
                        <div class="rounded-xl border border-border bg-card px-2">
                            <Table :aria-label="DIST_TABLE_LABEL">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead v-for="column in DIST_COLUMNS" :key="column">{{ column }}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <TableRow v-for="dist in props.pythonDists" :key="dist.filename">
                                        <TableCell class="font-mono break-words whitespace-normal">{{ dist.filename }}</TableCell>
                                        <TableCell class="font-mono">{{ dist.version }}</TableCell>
                                        <TableCell
                                            ><Badge tone="neutral">{{ distKind(dist.filetype) }}</Badge></TableCell
                                        >
                                        <TableCell class="text-muted-foreground">{{ formatBytes(dist.size) }}</TableCell>
                                        <TableCell class="text-muted-foreground">{{ downloadCount(dist.download_count) }}</TableCell>
                                        <TableCell class="text-muted-foreground">{{ formatDayOrDash(dist.uploaded_at) }}</TableCell>
                                    </TableRow>
                                    <TableEmpty v-if="props.pythonDists.length === 0" :colspan="DIST_COLUMNS.length" class="text-muted-foreground">
                                        Noch keine Distributionen hochgeladen (via <code>twine upload</code>).
                                    </TableEmpty>
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </template>

                <template v-else #versionen>
                    <section class="flex flex-col gap-4 pt-4">
                        <p
                            v-if="props.versions.length === 0"
                            class="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground"
                        >
                            {{ VERSIONS_EMPTY }}
                        </p>

                        <template v-else>
                            <div class="flex flex-wrap items-center gap-3">
                                <Label for="version-select">{{ VERSION_LABEL }}</Label>
                                <SearchSelect id="version-select" v-model="versionModel" :options="versionOptions" :clearable="false" class="w-64" />
                                <span class="text-xs text-muted-foreground">{{ versionCountLabel(props.versions.length) }}</span>
                            </div>

                            <div v-if="currentVersion" class="rounded-xl border border-border bg-card p-5">
                                <div class="flex flex-wrap items-baseline gap-3">
                                    <span class="font-mono text-lg font-semibold break-words">{{ currentVersion.version }}</span>
                                    <span class="text-sm text-muted-foreground">{{ formatDayOrDash(currentVersion.released_at) }}</span>
                                    <span v-if="currentVersion.reference" class="font-mono text-xs text-muted-foreground">
                                        {{ currentVersion.reference.slice(0, 12) }}
                                    </span>
                                    <!-- Omitted entirely, not shown as "0 Downloads", for a viewer who may not
                                         manage the package's assignments: both fields null together (see
                                         PackageController::show()'s trim), and a withheld cross-customer figure
                                         is not the same fact as a version nobody has downloaded yet. -->
                                    <span
                                        v-if="versionUsage(currentVersion.download_count, currentVersion.dist_size) !== null"
                                        class="ml-auto text-sm text-muted-foreground"
                                    >
                                        {{ versionUsage(currentVersion.download_count, currentVersion.dist_size) }}
                                    </span>
                                </div>

                                <div class="mt-5 grid gap-6 md:grid-cols-2">
                                    <div v-for="column in dependencyColumns" :key="column.kind">
                                        <h3 class="text-sm font-medium">{{ column.heading }}</h3>
                                        <p v-if="column.entries.length === 0" class="mt-2 text-sm text-muted-foreground">{{ NO_DEPENDENCIES }}</p>
                                        <ul v-else class="mt-2 space-y-1">
                                            <li
                                                v-for="[name, constraint] in column.entries"
                                                :key="name"
                                                class="flex flex-wrap gap-x-2 font-mono text-xs"
                                            >
                                                <span class="break-words">{{ name }}</span>
                                                <span class="text-muted-foreground">{{ constraint }}</span>
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </template>
                    </section>
                </template>

                <template v-if="props.can_manage_assignments" #aktivitaet>
                    <div class="pt-4">
                        <Card>
                            <CardContent>
                                <ActivityTimeline :activities="props.activities" compact />
                            </CardContent>
                        </Card>
                    </div>
                </template>

                <template v-if="props.can_manage_assignments" #verwaltung>
                    <div class="pt-4">
                        <PackageAdministration :package="props.package" :can-share-packages="props.canSharePackages" />
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
