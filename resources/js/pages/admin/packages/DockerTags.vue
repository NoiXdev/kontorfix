<script setup lang="ts">
import ActivityTimeline from '@/components/kontorfix/ActivityTimeline.vue';
import { dockerDomainNote, dockerNoRegistryMessage, dockerSetupSnippet } from '@/components/kontorfix/dockerSetup';
import RetentionRulesEditor from '@/components/kontorfix/RetentionRulesEditor.vue';
import ScanFindings, { type ScanCard } from '@/components/kontorfix/ScanFindings.vue';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { postRetentionPreview, useRetentionPreview, type RetentionPreviewRequest } from '@/composables/useRetentionPreview';
import { createScanAwait } from '@/composables/useScanAwait';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatBytes } from '@/lib/bytes';
import { hasRequiredRule, type RetentionRule } from '@/lib/retentionRules';
import { RULES_REQUIRED } from '@/pages/admin/retention/policies';
import { type BreadcrumbItem } from '@/types';
import { Head, router, usePage } from '@inertiajs/vue3';
import {
    Button,
    Callout,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CodeSnippet,
    ConfirmDialog,
    FormField,
    SelectField,
    StatSummary,
    StatTile,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
    Tabs,
} from '@noix-dev/brix-vue';
import { computed, onUnmounted, ref, watch } from 'vue';
import {
    abandonedSentence,
    abbreviateDigest,
    DOCKER_SNIPPET_LABEL,
    DOCKER_STAT_LABELS,
    dockerTabs,
    PACKAGE_TABS_LABEL,
    REPLACEMENT_LEAD,
    SCAN_AWAITING,
    SCAN_COLUMN,
    SCAN_GAVE_UP,
    scanButtonLabel,
    SHARED_SIZE,
    TAG_COLUMNS,
    TAG_TABLE_LABEL,
    type DockerTab,
} from './adminPackages';
import {
    APPLY_LABEL,
    applyDialog,
    ASSIGN_LABEL,
    DRY_RUN_TABLE_LABEL,
    DRY_RUN_TITLE,
    dryRunLine,
    INLINE_RULES_NOTE,
    inlineToggleLabel,
    INSTANCE_DEFAULT_CHOICE,
    NO_POLICY_RESOLVED,
    POLICY_LABEL,
    policyChoices,
    policyFromChoice,
    PREVIEW_LOADING,
    PREVIEW_TABLE_LABEL,
    PREVIEW_TITLE,
    REMOVE_FAILED,
    REMOVE_INLINE_LABEL,
    removeInlineDialog,
    SAVE_FAILED,
    SAVE_INLINE_LABEL,
    tierLabel,
    type RetentionDialogWords,
} from './dockerRetention';
import PackageAdministration from './partials/PackageAdministration.vue';
import PackageRegistries from './partials/PackageRegistries.vue';
import RetentionDecisions from './partials/RetentionDecisions.vue';

interface DockerPackage {
    id: string;
    type: 'docker';
    name: string;
    description: string | null;
    abandoned_at: string | null;
    replacement_package: string | null;
    abandonment_reason: string | null;
    shared: boolean;
}

interface GroupRow {
    id: string;
    name: string;
    slug: string;
    // The registry's path, from App\Services\Registry\RegistryUrl.
    url_path: string;
}

interface TagRow {
    name: string;
    digest: string | null;
    platform: string | null;
    // Null exactly when this tag's manifest is also named by another tag — the template
    // renders "geteilt" rather than repeating the manifest's full size for every tag that
    // points at it (see PackageController::showDocker()'s doc comment).
    size_bytes: number | null;
    shared: boolean;
    pushed_at: string | null;
    // The KEY into `props.scans`, never the card itself: two tags on one image share one
    // verdict, and carrying the card per tag serialised the same findings once per name
    // pointing at it. Null (and a manifest id `scans` does not know) both mean NOT CHECKED
    // — never "no findings" (ScanCardPresenter's own docblock); the column renders the two
    // differently.
    manifest_id: string | null;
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
    package: DockerPackage;
    canSharePackages: boolean;
    groups: GroupRow[];
    sharedElsewhere: number;
    // Where a Docker client reaches THIS repository — the package-scoped twin of
    // SetupSnippetBuilder's registry-level Docker fields. `host` is null only when the
    // repository is in no registry this viewer can see; a registry without a custom domain
    // is addressed on the instance host, with `repository_prefix` in front of the name.
    access: { host: string | null; repository_prefix: string | null; has_domain: boolean };
    tags: TagRow[];
    stats: { tag_count: number; occupied_bytes: number; shared_bytes: number };
    activities: ActivityRow[];
    // Which policy resolves for this repository and from which tier, what the next run
    // would remove, and the selector — shown to the owning organization's admin (or a
    // super-admin) via `can_assign`. `policies` lists only PUBLISHED (global) policies for
    // a non-super caller; a super-admin also sees unpublished ones.
    retention: {
        policy: { id: string; name: string } | null;
        tier: 'inline' | 'package' | 'instance' | null;
        label: string | null;
        rules: string[];
        dry_run: {
            kept_count: number;
            removed_count: number;
            tags: { name: string; pushed_at: string | null; keep: boolean; reason: string | null }[];
        } | null;
        can_assign: boolean;
        selected_policy_id: string | null;
        inline_rules: RetentionRule[] | null;
        rule_types: { value: string; label: string; shield: boolean; untagged: boolean }[];
        policies: { id: string; name: string }[];
    };
    // Whether the scanner is switched on at all (KONTORFIX_SCANNER_ENABLED) — the same
    // switch ScanCardPresenter itself reads. The scan column and "Jetzt prüfen" are hidden
    // entirely when this is false, rather than shown disabled: offering a trigger
    // ScanController::store() would refuse with a 409 explains nothing a hidden column
    // does not already say.
    scan_enabled: boolean;
    // One card per MANIFEST, keyed by its id — see TagRow.manifest_id. Empty while
    // `scan_enabled` is false, in which case the whole column is hidden anyway.
    scans: Record<string, ScanCard>;
}>();

/**
 * The verdict for a tag's image, or null for NOT CHECKED.
 *
 * `?? null` rather than `?? undefined`: `ScanFindings` distinguishes "nobody has looked yet"
 * from "we looked and found nothing" on exactly this value, and only `null` says the former.
 */
function scanFor(tag: TagRow): ScanCard | null {
    return tag.manifest_id === null ? null : (props.scans[tag.manifest_id] ?? null);
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Pakete', href: '/admin/packages' },
    { title: props.package.name, href: route('admin.packages.show', props.package.id) },
];

// --- Tabs, in the URL (V25). Every viewer of this page manages the repository. ---
const tabs = computed(() => dockerTabs(props.tags.length));

const tab = useUrlTab<DockerTab>(() => tabs.value.map((t) => t.value), 'tags');

// --- Scanning: one manifest at a time, addressed by digest (see Admin\ScanController::store()). ---
const queueingDigest = ref<string | null>(null);

// After „Jetzt prüfen“ the cell waits for the verdict without a reload (V33): a partial reload
// of `scans` only, with backoff. It reads the page's props rather than this component's, which
// follow only on the next render. A partial reload carries no flash, so it never toasts.
const page = usePage<{ scans: Record<string, ScanCard> }>();

const scanAwait = createScanAwait({
    reload: () =>
        new Promise<void>((resolve) => {
            router.reload({ only: ['scans'], onFinish: () => resolve(), onCancel: () => resolve() });
        }),
    read: (manifestId) => page.props.scans[manifestId] ?? null,
});

onUnmounted(() => scanAwait.stop());

function scanState(tag: TagRow) {
    return tag.manifest_id === null ? 'idle' : scanAwait.state(tag.manifest_id);
}

function scanNow(tag: TagRow) {
    if (tag.digest === null) {
        return;
    }

    // The card before the trigger: a fast scanner may have answered by the time the POST
    // returns, and the wait then ends at once.
    const manifestId = tag.manifest_id;
    const baseline = scanFor(tag);

    queueingDigest.value = tag.digest;

    router.post(
        route('admin.packages.scan', props.package.id),
        { digest: tag.digest },
        {
            preserveScroll: true,
            // Only an accepted trigger waits: a refused one (422 `digest`, 409 scanner off)
            // starts no polling.
            onSuccess: () => {
                if (manifestId !== null) {
                    scanAwait.start(manifestId, baseline);
                }
            },
            onFinish: () => (queueingDigest.value = null),
        },
    );
}

// --- Aufbewahrung: the resolved policy, its assignment, own rules, preview and dry run. ---

const policyOptions = computed(() => policyChoices(props.retention.policies));
const policyChoice = ref<string>(props.retention.selected_policy_id ?? INSTANCE_DEFAULT_CHOICE);
const savingPolicy = ref(false);

function saveRetentionPolicy() {
    savingPolicy.value = true;

    router.put(
        route('admin.packages.retention.update', props.package.id),
        { retention_policy_id: policyFromChoice(policyChoice.value) },
        { preserveScroll: true, onFinish: () => (savingPolicy.value = false) },
    );
}

// --- Inline rules: anonymous, valid only for this repository, tier 0 of the chain. ---

const editingInline = ref(false);
const inlineRules = ref<RetentionRule[]>(props.retention.inline_rules ?? []);
const savingInline = ref(false);
// Populated from the 422's `retention_rules` message (e.g. a `keep_matching` rule with an
// empty pattern, which the client guard below does not catch) and cleared on the next
// attempt — never on onFinish, or a failed save would wipe both the input AND the message
// that explains why it wasn't saved.
const inlineRulesError = ref<string | null>(null);

// A keep rule OR the untagged window — the same reading the server enforces.
const inlineSavable = computed(() => hasRequiredRule(inlineRules.value, props.retention.rule_types));

// --- Live preview of the UNSAVED inline rules, while the editor is open. ---
//
// No repository picker, unlike the policy form's preview: the package being edited IS the
// one repository there is to try the rules against, so the same admin.packages.retention.
// preview endpoint is always called with THIS package's id.
const {
    summary: inlinePreviewSummary,
    tags: inlinePreviewTags,
    error: inlinePreviewError,
    loading: inlinePreviewLoading,
    schedule: scheduleInlinePreview,
    cancel: cancelInlinePreview,
} = useRetentionPreview();

function inlinePreviewRequest(): RetentionPreviewRequest {
    const rules = inlineRules.value;

    return (signal) => postRetentionPreview(route('admin.packages.retention.preview', props.package.id), { retention_rules: rules }, signal);
}

// Re-runs on every rule edit while the editor is open, debounced ~600ms with the stale
// request aborted (see useRetentionPreview.ts). Closing the editor, or emptying the rule
// set down to nothing, drops any pending/in-flight request and clears the shown result —
// an empty rule set would only earn a 422 from the server, not a preview worth showing.
watch([editingInline, inlineRules], () => {
    if (!editingInline.value || inlineRules.value.length === 0) {
        cancelInlinePreview();
        inlinePreviewSummary.value = [];
        inlinePreviewTags.value = null;
        inlinePreviewError.value = null;
        return;
    }

    scheduleInlinePreview(inlinePreviewRequest());
});

function saveInlineRules() {
    savingInline.value = true;
    inlineRulesError.value = null;

    router.put(
        route('admin.packages.retention.update', props.package.id),
        { retention_rules: inlineRules.value },
        {
            preserveScroll: true,
            // Only a successful save closes the editor and re-seeds from props — Inertia's
            // put/post/delete visits default to preserveState: true, so this component
            // instance survives the round trip and the local ref does not reset itself the
            // way a fresh mount would. Re-seeding trusts the response's (possibly
            // server-normalised) props rather than what was sent.
            onSuccess: () => {
                editingInline.value = false;
                inlineRules.value = props.retention.inline_rules ?? [];
            },
            // A 422 (e.g. the server refusing an empty pattern the client guard let through)
            // must not close the editor or discard what the operator typed.
            onError: (errors) => {
                inlineRulesError.value = errors.retention_rules ?? SAVE_FAILED;
            },
            onFinish: () => {
                savingInline.value = false;
            },
        },
    );
}

// „Eigene Regeln entfernen …“ asks first (V31). The words name only the repository, which
// does not change while the dialog closes, so they can be derived.
const removeInlineOpen = ref(false);
const removeInlineWords = computed(() => removeInlineDialog(props.package.name));
const removeInlineError = ref<string | null>(null);

function openRemoveInline() {
    removeInlineError.value = null;
    removeInlineOpen.value = true;
}

function onRemoveInlineOpen(value: boolean) {
    // A dismissal while the request runs would hide a dialog whose answer is still coming.
    if (!value && savingInline.value) {
        return;
    }
    removeInlineOpen.value = value;
}

function clearInlineRules() {
    if (savingInline.value) {
        return;
    }
    savingInline.value = true;
    inlineRulesError.value = null;
    removeInlineError.value = null;

    router.put(
        route('admin.packages.retention.update', props.package.id),
        { retention_rules: null },
        {
            preserveScroll: true,
            // Same reasoning as saveInlineRules(): only a successful clear closes the editor
            // and empties the local ref. A failed clear keeps the rules on screen, and the
            // dialog stays open with the refusal in it.
            onSuccess: () => {
                removeInlineOpen.value = false;
                editingInline.value = false;
                inlineRules.value = [];
            },
            onError: (errors) => {
                removeInlineError.value = errors.retention_rules ?? REMOVE_FAILED;
            },
            onFinish: () => {
                savingInline.value = false;
            },
        },
    );
}

// --- Applying the saved policy now. ---
//
// The words live in their own ref, set when the dialog opens: the apply's answer brings a new
// dry run, and the count must not change under the reader while the dialog closes.
const applyOpen = ref(false);
const applyWords = ref<RetentionDialogWords>(applyDialog(props.package.name, 0));
const applyingRetention = ref(false);

function openApply() {
    applyWords.value = applyDialog(props.package.name, props.retention.dry_run?.removed_count ?? 0);
    applyOpen.value = true;
}

function onApplyOpen(value: boolean) {
    if (!value && applyingRetention.value) {
        return;
    }
    applyOpen.value = value;
}

function applyRetention() {
    if (applyingRetention.value) {
        return;
    }
    applyingRetention.value = true;

    router.post(
        route('admin.packages.retention.apply', props.package.id),
        {},
        {
            preserveScroll: true,
            onFinish: () => {
                applyingRetention.value = false;
                applyOpen.value = false;
            },
        },
    );
}

// The same commands and the same note RegistrySetup.vue renders for the registry-level
// Einrichtung tab, out of the same module — so the wording cannot drift between the two
// surfaces that both describe one registry's address.
const accessSnippet = computed(() =>
    props.access.host ? dockerSetupSnippet(props.access.host, props.access.repository_prefix ?? '', props.package.name) : null,
);
// Only when a registry was found and it has no custom domain: the commands above work as
// they stand, and this says what a hostname of its own would change. 'operator' — this page
// lives in /admin, and Registry → Domains is a page its readers can actually open.
const accessNote = computed(() => (props.access.host && !props.access.has_domain ? dockerDomainNote('operator') : null));
// The one case with no address at all.
const accessMissingMessage = computed(() => (props.access.host ? null : dockerNoRegistryMessage()));
</script>

<template>
    <Head :title="props.package.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <header class="flex flex-col gap-3">
                <div class="flex flex-wrap items-center gap-3">
                    <h1 class="font-mono text-2xl font-semibold break-words">{{ props.package.name }}</h1>
                    <TypeBadge type="docker" />
                    <SharedBadge v-if="props.package.shared" />
                </div>
                <p v-if="props.package.description" class="max-w-2xl text-sm text-muted-foreground">
                    {{ props.package.description }}
                </p>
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

            <Tabs :items="tabs" :model-value="tab" kind="tabs" :list-label="PACKAGE_TABS_LABEL" @update:model-value="tab = $event as DockerTab">
                <template #tags>
                    <section class="flex flex-col gap-4 pt-4">
                        <StatSummary class="w-fit">
                            <StatTile size="summary" :label="DOCKER_STAT_LABELS.occupied" :value="formatBytes(props.stats.occupied_bytes)" />
                            <StatTile size="summary" :label="DOCKER_STAT_LABELS.shared" :value="formatBytes(props.stats.shared_bytes)" />
                            <StatTile size="summary" :label="DOCKER_STAT_LABELS.tags" :value="String(props.stats.tag_count)" />
                        </StatSummary>

                        <div class="rounded-xl border border-border bg-card px-2">
                            <Table :aria-label="TAG_TABLE_LABEL">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead v-for="(column, i) in TAG_COLUMNS" :key="column" :class="i === 3 ? 'text-right' : undefined">
                                            {{ column }}
                                        </TableHead>
                                        <TableHead v-if="props.scan_enabled">{{ SCAN_COLUMN }}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <TableRow v-for="tag in props.tags" :key="tag.name" class="align-top">
                                        <TableCell class="font-mono break-words whitespace-normal">{{ tag.name }}</TableCell>
                                        <TableCell class="font-mono text-xs text-muted-foreground">{{ abbreviateDigest(tag.digest) }}</TableCell>
                                        <TableCell class="font-mono text-xs text-muted-foreground">{{ tag.platform ?? '—' }}</TableCell>
                                        <TableCell class="text-right font-mono">
                                            <span v-if="tag.shared" class="text-muted-foreground">{{ SHARED_SIZE }}</span>
                                            <template v-else>{{ formatBytes(tag.size_bytes) }}</template>
                                        </TableCell>
                                        <TableCell class="text-muted-foreground">{{ tag.pushed_at ?? '—' }}</TableCell>
                                        <TableCell v-if="props.scan_enabled" class="min-w-64 break-words whitespace-normal">
                                            <div class="flex flex-col">
                                                <!-- While the page waits, the old verdict would read as the new one. -->
                                                <ScanFindings v-if="scanState(tag) !== 'awaiting'" :scan="scanFor(tag)" />
                                                <!-- Always in the tree, so the sentence is announced when it appears. -->
                                                <p role="status" class="text-sm text-muted-foreground">
                                                    <span v-if="scanState(tag) === 'awaiting'" class="block">{{ SCAN_AWAITING }}</span>
                                                    <span v-else-if="scanState(tag) === 'gave_up'" class="mt-2 block">{{ SCAN_GAVE_UP }}</span>
                                                </p>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    class="mt-2 w-fit"
                                                    :loading="queueingDigest === tag.digest"
                                                    :disabled="tag.digest === null || scanState(tag) === 'awaiting'"
                                                    @click="scanNow(tag)"
                                                >
                                                    {{ scanButtonLabel(queueingDigest === tag.digest) }}
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                    <TableEmpty
                                        v-if="props.tags.length === 0"
                                        :colspan="TAG_COLUMNS.length + (props.scan_enabled ? 1 : 0)"
                                        class="text-muted-foreground"
                                    >
                                        Noch keine Tags gepusht (via <code>docker push</code>).
                                    </TableEmpty>
                                </TableBody>
                            </Table>
                        </div>
                    </section>
                </template>

                <template #zugang>
                    <div class="flex flex-col gap-3 pt-4">
                        <CodeSnippet v-if="accessSnippet" :code="accessSnippet" :label="DOCKER_SNIPPET_LABEL" />
                        <p v-if="accessNote" class="max-w-2xl text-sm text-muted-foreground">{{ accessNote }}</p>
                        <p
                            v-if="accessMissingMessage"
                            class="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground"
                        >
                            {{ accessMissingMessage }}
                        </p>
                    </div>
                </template>

                <template #registries>
                    <div class="pt-4">
                        <PackageRegistries :groups="props.groups" :shared-elsewhere="props.sharedElsewhere" />
                    </div>
                </template>

                <template #aufbewahrung>
                    <div class="grid items-start gap-6 pt-4 lg:grid-cols-[1.1fr_1fr]">
                        <Card class="min-w-0">
                            <CardHeader v-if="props.retention.label">
                                <CardTitle as="h3">
                                    {{ props.retention.label }}
                                    <span v-if="props.retention.tier" class="text-sm font-normal text-muted-foreground">
                                        · {{ tierLabel(props.retention.tier) }}
                                    </span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent class="flex flex-col gap-4">
                                <ul v-if="props.retention.label" class="list-inside list-disc text-sm text-muted-foreground">
                                    <li v-for="rule in props.retention.rules" :key="rule">{{ rule }}</li>
                                </ul>
                                <p v-else class="text-sm text-muted-foreground">{{ NO_POLICY_RESOLVED }}</p>

                                <template v-if="props.retention.can_assign">
                                    <div class="flex flex-wrap items-end gap-3 border-t border-border pt-4">
                                        <FormField v-slot="{ attrs }" id="retention-policy" :label="POLICY_LABEL" class="w-72 max-w-full">
                                            <SelectField v-bind="attrs" v-model="policyChoice" :options="policyOptions" />
                                        </FormField>
                                        <Button type="button" variant="outline" :loading="savingPolicy" @click="saveRetentionPolicy">
                                            {{ ASSIGN_LABEL }}
                                        </Button>
                                    </div>

                                    <!-- Inline rules win over everything (tier 0): stated where they are edited. -->
                                    <div class="flex flex-col gap-3 border-t border-border pt-4">
                                        <div class="flex flex-wrap items-center gap-3">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                :aria-expanded="editingInline"
                                                @click="editingInline = !editingInline"
                                            >
                                                {{ inlineToggleLabel(editingInline, props.retention.inline_rules !== null) }}
                                            </Button>
                                            <p class="text-xs text-muted-foreground">{{ INLINE_RULES_NOTE }}</p>
                                        </div>

                                        <template v-if="editingInline">
                                            <RetentionRulesEditor
                                                v-model="inlineRules"
                                                :rule-types="props.retention.rule_types"
                                                compact
                                                id-prefix="inline"
                                            />
                                            <div class="flex flex-wrap items-center gap-3">
                                                <Button type="button" :disabled="savingInline || !inlineSavable" @click="saveInlineRules">
                                                    {{ SAVE_INLINE_LABEL }}
                                                </Button>
                                                <Button
                                                    v-if="props.retention.inline_rules"
                                                    type="button"
                                                    variant="ghost"
                                                    :disabled="savingInline"
                                                    @click="openRemoveInline"
                                                >
                                                    {{ REMOVE_INLINE_LABEL }}
                                                </Button>
                                                <p v-if="!inlineSavable" class="text-xs text-muted-foreground">{{ RULES_REQUIRED }}</p>
                                            </div>
                                            <p v-if="inlineRulesError" role="alert" class="text-sm text-destructive">{{ inlineRulesError }}</p>
                                        </template>
                                    </div>
                                </template>
                            </CardContent>
                        </Card>

                        <div class="flex min-w-0 flex-col gap-6">
                            <!-- The unsaved rules, evaluated live against this repository: dashed on the
                                 primary wash, apart from the saved dry run below, which still reflects
                                 what is stored. -->
                            <section
                                v-if="editingInline"
                                aria-labelledby="inline-preview-title"
                                :aria-busy="inlinePreviewLoading"
                                class="flex flex-col gap-3 rounded-xl border border-dashed border-primary bg-primary/10 p-4 text-foreground"
                            >
                                <h3 id="inline-preview-title" class="text-sm font-medium">
                                    {{ PREVIEW_TITLE }}
                                    <span v-if="inlinePreviewLoading" class="font-normal"> — {{ PREVIEW_LOADING }}</span>
                                </h3>
                                <ul v-if="inlinePreviewSummary.length > 0" class="list-inside list-disc text-sm">
                                    <li v-for="line in inlinePreviewSummary" :key="line">{{ line }}</li>
                                </ul>
                                <p v-if="inlinePreviewError" class="text-sm text-destructive">{{ inlinePreviewError }}</p>
                                <RetentionDecisions v-if="inlinePreviewTags" :tags="inlinePreviewTags" :label="PREVIEW_TABLE_LABEL" on-wash />
                            </section>

                            <Card v-if="props.retention.dry_run" class="min-w-0">
                                <CardHeader>
                                    <CardTitle as="h3">{{ DRY_RUN_TITLE }}</CardTitle>
                                </CardHeader>
                                <CardContent class="flex flex-col gap-3">
                                    <div class="flex flex-wrap items-center justify-between gap-3">
                                        <p class="text-sm">
                                            {{ dryRunLine(props.retention.dry_run.removed_count, props.retention.dry_run.kept_count) }}
                                        </p>
                                        <Button
                                            v-if="props.retention.can_assign"
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            :disabled="props.retention.dry_run.removed_count === 0"
                                            @click="openApply"
                                        >
                                            {{ APPLY_LABEL }}
                                        </Button>
                                    </div>
                                    <RetentionDecisions :tags="props.retention.dry_run.tags" :label="DRY_RUN_TABLE_LABEL" />
                                </CardContent>
                            </Card>
                        </div>
                    </div>

                    <ConfirmDialog
                        :open="removeInlineOpen"
                        tone="danger"
                        :title="removeInlineWords.title"
                        :subject="removeInlineWords.subject"
                        :description="removeInlineWords.description"
                        :confirm-label="removeInlineWords.confirmLabel"
                        :cancel-label="removeInlineWords.cancelLabel"
                        :busy="savingInline"
                        :error="removeInlineError"
                        @update:open="onRemoveInlineOpen"
                        @confirm="clearInlineRules"
                    />

                    <ConfirmDialog
                        :open="applyOpen"
                        tone="danger"
                        :title="applyWords.title"
                        :description="applyWords.description"
                        :warning="applyWords.warning"
                        :confirm-label="applyWords.confirmLabel"
                        :cancel-label="applyWords.cancelLabel"
                        :busy="applyingRetention"
                        @update:open="onApplyOpen"
                        @confirm="applyRetention"
                    />
                </template>

                <template #aktivitaet>
                    <div class="pt-4">
                        <Card>
                            <CardContent>
                                <ActivityTimeline :activities="props.activities" compact />
                            </CardContent>
                        </Card>
                    </div>
                </template>

                <template #verwaltung>
                    <div class="pt-4">
                        <PackageAdministration :package="props.package" :can-share-packages="props.canSharePackages" />
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
