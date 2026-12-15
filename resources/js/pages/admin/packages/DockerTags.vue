<script setup lang="ts">
import ActivityTimeline from '@/components/kontorfix/ActivityTimeline.vue';
import { dockerDomainNote, dockerNoRegistryMessage, dockerSetupSnippet } from '@/components/kontorfix/dockerSetup';
import RetentionRulesEditor from '@/components/kontorfix/RetentionRulesEditor.vue';
import ScanFindings, { type ScanCard } from '@/components/kontorfix/ScanFindings.vue';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { Button as LegacyButton } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { postRetentionPreview, useRetentionPreview, type RetentionPreviewRequest } from '@/composables/useRetentionPreview';
import { createScanAwait } from '@/composables/useScanAwait';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatBytes } from '@/lib/bytes';
import { NO_SPACE_FREED_YET } from '@/pages/admin/retention/policies';
import { type BreadcrumbItem } from '@/types';
import { Head, router, usePage } from '@inertiajs/vue3';
import {
    Button,
    Callout,
    Card,
    CardContent,
    CodeSnippet,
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
import PackageAdministration from './partials/PackageAdministration.vue';
import PackageRegistries from './partials/PackageRegistries.vue';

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
        inline_rules: { type: string; count?: number | string; days?: number | string; pattern?: string }[] | null;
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

// --- Retention card state (Task 10 rebuilds it) ---

const retentionOptions = computed(() => [
    { value: '', label: 'Instanz-Vorgabe (keine eigene Richtlinie)' },
    ...props.retention.policies.map((p) => ({ value: p.id, label: p.name })),
]);

const selectedPolicy = ref<string>(props.retention.selected_policy_id ?? '');
const savingPolicy = ref(false);

function saveRetentionPolicy() {
    savingPolicy.value = true;

    router.put(
        route('admin.packages.retention.update', props.package.id),
        { retention_policy_id: selectedPolicy.value || null },
        { preserveScroll: true, onFinish: () => (savingPolicy.value = false) },
    );
}

// --- Inline rules: anonymous, valid only for this repository, tier 0 of the chain. ---

const editingInline = ref(false);
const inlineRules = ref<{ type: string; count?: number | string; days?: number | string; pattern?: string }[]>(props.retention.inline_rules ?? []);
const savingInline = ref(false);
// Populated from the 422's `retention_rules` message (e.g. a `keep_matching` rule with an
// empty pattern, which the client guard below does not catch) and cleared on the next
// attempt — never on onFinish, or a failed save would wipe both the input AND the message
// that explains why it wasn't saved.
const inlineRulesError = ref<string | null>(null);

// A keep-rule OR the untagged window — the same reading the server enforces.
const inlineSavable = computed(() => inlineRules.value.some((r) => r.type !== 'never_delete'));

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
            // must not close the editor or discard what the operator typed — both would
            // happen silently under the old onFinish-only handling, losing the input with no
            // explanation on screen.
            onError: (errors) => {
                inlineRulesError.value = errors.retention_rules ?? 'Speichern fehlgeschlagen.';
            },
            onFinish: () => {
                savingInline.value = false;
            },
        },
    );
}

function clearInlineRules() {
    savingInline.value = true;
    inlineRulesError.value = null;

    router.put(
        route('admin.packages.retention.update', props.package.id),
        { retention_rules: null },
        {
            preserveScroll: true,
            // Same reasoning as saveInlineRules(): only a successful clear closes the editor
            // and empties the local ref. Without this, a failed clear would still show the
            // just-deleted rules gone from the screen while the server kept them — reopening
            // the editor to save again would silently resurrect them from stale local state.
            onSuccess: () => {
                editingInline.value = false;
                inlineRules.value = [];
            },
            onError: (errors) => {
                inlineRulesError.value = errors.retention_rules ?? 'Entfernen fehlgeschlagen.';
            },
            onFinish: () => {
                savingInline.value = false;
            },
        },
    );
}

const retentionConfirmOpen = ref(false);
const applyingRetention = ref(false);

function applyRetention() {
    applyingRetention.value = true;

    router.post(
        route('admin.packages.retention.apply', props.package.id),
        {},
        {
            preserveScroll: true,
            onFinish: () => {
                applyingRetention.value = false;
                retentionConfirmOpen.value = false;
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
                    <div class="pt-4">
                        <div class="flex max-w-3xl flex-col gap-4 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                            <div v-if="props.retention.label" class="text-sm">
                                <span class="font-medium">{{ props.retention.label }}</span>
                                <span class="ml-2 text-xs text-muted-foreground">
                                    {{
                                        props.retention.tier === 'inline'
                                            ? 'eigene Regeln, nur dieses Repository'
                                            : props.retention.tier === 'package'
                                              ? 'diesem Repository zugewiesen'
                                              : 'geerbt von der Instanz-Vorgabe'
                                    }}
                                </span>
                                <ul class="mt-2 list-inside list-disc text-muted-foreground">
                                    <li v-for="rule in props.retention.rules" :key="rule">{{ rule }}</li>
                                </ul>
                            </div>
                            <p v-else class="text-sm text-muted-foreground">
                                Keine Richtlinie aufgelöst — es wird nichts entfernt. Alle Tags bleiben, bis eine Richtlinie zugewiesen oder eine
                                Instanz-Vorgabe gesetzt wird.
                            </p>

                            <div
                                v-if="props.retention.can_assign"
                                class="space-y-4 border-t border-sidebar-border/70 pt-4 dark:border-sidebar-border"
                            >
                                <div class="flex items-end gap-3">
                                    <div class="grid w-72 gap-1">
                                        <label class="text-xs font-medium" for="retention-policy">Richtlinie</label>
                                        <SearchableSelect id="retention-policy" v-model="selectedPolicy" :options="retentionOptions" />
                                    </div>
                                    <LegacyButton variant="outline" :disabled="savingPolicy" @click="saveRetentionPolicy">Zuweisen</LegacyButton>
                                </div>

                                <!-- Inline rules win over everything (tier 0): stated where they are edited. -->
                                <div class="space-y-3">
                                    <div class="flex items-center gap-3">
                                        <LegacyButton variant="outline" size="sm" @click="editingInline = !editingInline">
                                            {{
                                                editingInline
                                                    ? 'Eigene Regeln ausblenden'
                                                    : props.retention.inline_rules
                                                      ? 'Eigene Regeln bearbeiten'
                                                      : 'Eigene Regeln anlegen'
                                            }}
                                        </LegacyButton>
                                        <p class="text-xs text-muted-foreground">
                                            Eigene Regeln gelten nur für dieses Repository und gehen jeder Richtlinie vor.
                                        </p>
                                    </div>

                                    <template v-if="editingInline">
                                        <RetentionRulesEditor v-model="inlineRules" :rule-types="props.retention.rule_types" compact />
                                        <div class="flex items-center gap-3">
                                            <LegacyButton :disabled="savingInline || !inlineSavable" @click="saveInlineRules"
                                                >Eigene Regeln speichern</LegacyButton
                                            >
                                            <LegacyButton
                                                v-if="props.retention.inline_rules"
                                                variant="outline"
                                                :disabled="savingInline"
                                                @click="clearInlineRules"
                                            >
                                                Eigene Regeln entfernen
                                            </LegacyButton>
                                            <p v-if="!inlineSavable" class="text-xs text-muted-foreground">
                                                Mindestens eine Behalte-Regel oder die Ungetaggt-Regel ist nötig.
                                            </p>
                                        </div>
                                        <p v-if="inlineRulesError" class="text-sm text-destructive">{{ inlineRulesError }}</p>

                                        <!-- The unsaved rules above, evaluated live against this repository — visually apart
                                             from the saved-state dry run further down, which still reflects what is stored. -->
                                        <div class="space-y-2 rounded-lg border border-dashed border-copper/50 bg-copper/5 p-3">
                                            <p class="text-xs font-medium text-muted-foreground">
                                                Vorschau (ungespeichert) {{ inlinePreviewLoading ? '— läuft …' : '' }}
                                            </p>

                                            <ul v-if="inlinePreviewSummary.length > 0" class="list-inside list-disc text-sm text-muted-foreground">
                                                <li v-for="line in inlinePreviewSummary" :key="line">{{ line }}</li>
                                            </ul>

                                            <p v-if="inlinePreviewError" class="text-sm text-destructive">{{ inlinePreviewError }}</p>

                                            <table v-if="inlinePreviewTags" class="w-full text-sm">
                                                <thead>
                                                    <tr class="border-b border-sidebar-border/70 text-left dark:border-sidebar-border">
                                                        <th class="py-2 pr-4 font-medium">Tag</th>
                                                        <th class="py-2 pr-4 font-medium">Gepusht</th>
                                                        <th class="py-2 pr-4 font-medium">Entscheidung</th>
                                                        <th class="py-2 font-medium">Begründung</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr
                                                        v-for="tag in inlinePreviewTags"
                                                        :key="tag.name"
                                                        class="border-b border-sidebar-border/40 last:border-b-0 dark:border-sidebar-border/40"
                                                    >
                                                        <td class="py-2 pr-4 font-mono">{{ tag.name }}</td>
                                                        <td class="py-2 pr-4 text-muted-foreground">{{ tag.pushed_at ?? '—' }}</td>
                                                        <td class="py-2 pr-4">
                                                            <span v-if="tag.keep" class="text-emerald-600 dark:text-emerald-400">bleibt</span>
                                                            <span v-else class="text-destructive">wird entfernt</span>
                                                        </td>
                                                        <td class="py-2 text-muted-foreground">{{ tag.reason ?? '—' }}</td>
                                                    </tr>
                                                    <tr v-if="inlinePreviewTags.length === 0">
                                                        <td colspan="4" class="py-2 text-muted-foreground">Dieses Repository hat keine Tags.</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </template>
                                </div>
                            </div>

                            <div v-if="props.retention.dry_run" class="border-t border-sidebar-border/70 pt-4 dark:border-sidebar-border">
                                <div class="mb-2 flex items-center justify-between">
                                    <p class="text-sm">
                                        Nächster Lauf:
                                        <span class="font-medium text-destructive">{{ props.retention.dry_run.removed_count }}</span> Tag(s) würden
                                        entfernt, {{ props.retention.dry_run.kept_count }} bleiben.
                                    </p>
                                    <LegacyButton
                                        v-if="props.retention.can_assign"
                                        variant="destructive"
                                        size="sm"
                                        :disabled="props.retention.dry_run.removed_count === 0"
                                        @click="retentionConfirmOpen = true"
                                    >
                                        Jetzt anwenden
                                    </LegacyButton>
                                </div>
                                <table class="w-full text-sm">
                                    <thead>
                                        <tr class="border-b border-sidebar-border/70 text-left dark:border-sidebar-border">
                                            <th class="py-2 pr-4 font-medium">Tag</th>
                                            <th class="py-2 pr-4 font-medium">Gepusht</th>
                                            <th class="py-2 pr-4 font-medium">Entscheidung</th>
                                            <th class="py-2 font-medium">Begründung</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="tag in props.retention.dry_run.tags"
                                            :key="tag.name"
                                            class="border-b border-sidebar-border/40 last:border-b-0 dark:border-sidebar-border/40"
                                        >
                                            <td class="py-2 pr-4 font-mono">{{ tag.name }}</td>
                                            <td class="py-2 pr-4 text-muted-foreground">{{ tag.pushed_at ?? '—' }}</td>
                                            <td class="py-2 pr-4">
                                                <span v-if="tag.keep" class="text-emerald-600 dark:text-emerald-400">bleibt</span>
                                                <span v-else class="text-destructive">wird entfernt</span>
                                            </td>
                                            <td class="py-2 text-muted-foreground">{{ tag.reason ?? '—' }}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <Dialog v-model:open="retentionConfirmOpen">
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Retention auf „{{ props.package.name }}“ anwenden?</DialogTitle>
                                </DialogHeader>
                                <p class="text-sm">
                                    {{ props.retention.dry_run?.removed_count ?? 0 }} Tag(s) werden entfernt. Beim Anwenden wird neu ausgewertet.
                                </p>
                                <p class="text-sm text-muted-foreground">{{ NO_SPACE_FREED_YET }}</p>
                                <DialogFooter>
                                    <LegacyButton variant="outline" :disabled="applyingRetention" @click="retentionConfirmOpen = false"
                                        >Abbrechen</LegacyButton
                                    >
                                    <LegacyButton variant="destructive" :disabled="applyingRetention" @click="applyRetention">
                                        {{ applyingRetention ? 'Läuft …' : 'Anwenden' }}
                                    </LegacyButton>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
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
