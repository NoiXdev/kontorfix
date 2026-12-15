<script setup lang="ts">
import {
    Badge,
    Button,
    Callout,
    ConfirmDialog,
    Dialog,
    FormField,
    Input,
    RadioGroup,
    SearchSelect,
    SelectField,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-vue';
import { router } from '@inertiajs/vue3';
import { Pencil, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import AvailableUntilField from './AvailableUntilField.vue';
import {
    ASSIGNMENT_DIALOG,
    assignmentActionLabels,
    assignmentDialogTitle,
    availableUntilLabel,
    boundsLabel,
    boundsModeOptions,
    boundsPreview,
    configuredLabel,
    detectMajorLine,
    effectiveBounds,
    excludesAllVersions,
    FREIGABEN_COPY,
    groupByOrganization,
    licenceActionLabels,
    licenceEditorTitle,
    majorLineLabel,
    REMOVAL_DIALOG_LABELS,
    revokeAssignmentDialog,
    revokeLicenceDialog,
    statusLabel,
    unplacedErrors,
    type AssignableGroup,
    type AssignmentRow,
    type BoundsMode,
    type LicensableOrganization,
    type OrganizationLicenceRow,
} from './freigaben';
import LizenzEditor, { type LicencePreview } from './LizenzEditor.vue';

const props = defineProps<{
    packageId: string;
    // Docker carries no version bounds concept at all (AssignmentWriter refuses any bound
    // on one) — the editor hides the bounds radios entirely for it rather than offering a
    // choice the server would only refuse. Named defensively: today no Docker package ever
    // reaches this component (PackageController::show() redirects one to its own page
    // before this tab's props are built), but the guard costs nothing to keep honest.
    packageType: 'composer' | 'npm' | 'python' | 'docker';
    // Whether "Für andere Organisationen freigeben" is on for THIS package — the
    // prerequisite the "Organisationen" block's empty state names. Needed as its own prop
    // rather than inferred from `licensableOrganizations`/`organizationLicences` being
    // empty: both are also empty for a package that IS shared when the caller simply
    // administers no organization in the active console scope (or every administered one
    // already holds a licence), and that case must not tell the operator the switch is off.
    shared: boolean;
    canManage: boolean;
    assignments: AssignmentRow[];
    // Every version this package has — order does not matter (see highestAdmittedForPreview()) —
    // for the editor's preview line only, never for anything the server needs to agree with.
    versions: string[];
    majorLines: string[];
    assignableGroups: AssignableGroup[];
    organizationLicences: OrganizationLicenceRow[];
    licensableOrganizations: LicensableOrganization[];
}>();

const grouped = computed(() => groupByOrganization(props.assignments));

const offersBounds = computed(() => props.packageType !== 'docker');

// One fixed column layout for every table on this tab (one per organization, plus the licences),
// so the bounds, until, status and actions columns sit at the same x in each. The name column
// takes what is left. Docker has no bounds column, in either table.
const columnWidths = computed(() => [undefined, ...(offersBounds.value ? ['w-48'] : []), 'w-32', 'w-28', 'w-28']);

// The effective window each registry row serves through its organization's licence
// (`effective_version_min`/`effective_version_max`/`narrowed_by_licence`/
// `emptied_by_licence` on `AssignmentRow`) is computed server-side by
// `PackageController::assignmentPayload()` via `VersionEntitlement::applyLicence()` — the
// exact rule the registry serve path itself uses. This component renders those fields
// directly and performs no version comparison of its own; an earlier version computed the
// effective window here with a string-splitting comparator that disagreed with the
// server's type-aware semver/PEP 440 ordering on non-numeric suffixes (e.g. `-beta1`).

// --- The licence editor dialog: shared between "Organisation freigeben" (create) and
// editing/removing an existing organization licence. Embeds LizenzEditor.vue, the same
// component the customer-page entry point will use. ---

type LicenceEditorMode = 'create' | 'edit';

const licenceEditorOpen = ref(false);
const licenceEditorMode = ref<LicenceEditorMode>('create');
const licenceEditorTarget = ref<OrganizationLicenceRow | null>(null);
const licenceEditorErrors = ref<Record<string, string>>({});
const licenceEditorSaving = ref(false);

const licenceEditorOptions = computed(() => props.licensableOrganizations.map((o) => ({ value: o.id, label: o.name })));

const licenceEditorInitial = computed(() => {
    const target = licenceEditorTarget.value;

    return target === null
        ? { id: null, availableUntil: '', versionMin: '', versionMax: '' }
        : {
              id: target.organization_id,
              availableUntil: target.available_until ?? '',
              versionMin: target.version_min ?? '',
              versionMax: target.version_max ?? '',
          };
});

function openLicenceEditor(row?: OrganizationLicenceRow) {
    licenceEditorMode.value = row ? 'edit' : 'create';
    licenceEditorTarget.value = row ?? null;
    licenceEditorErrors.value = {};
    licenceEditorOpen.value = true;
}

function closeLicenceEditor() {
    licenceEditorOpen.value = false;
}

const licencePreview = ref<LicencePreview | null>(null);

/**
 * Same preview as the customer page, with the roles of the two ids swapped: here the
 * ORGANISATION comes from the picker and the package is fixed. Server-side for the same
 * reason — see LizenzEditor's `preview` prop.
 */
async function fetchLicencePreview(payload: {
    id: string | null;
    available_until: string | null;
    version_min: string | null;
    version_max: string | null;
}) {
    const organizationId = licenceEditorMode.value === 'create' ? payload.id : (licenceEditorTarget.value?.organization_id ?? null);

    if (organizationId === null) {
        licencePreview.value = null;

        return;
    }

    licencePreview.value = null;

    try {
        const response = await fetch(route('admin.organizations.licences.preview', organizationId), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ...payload, package_id: props.packageId }),
        });

        licencePreview.value = response.ok ? await response.json() : null;
    } catch {
        licencePreview.value = null;
    }
}

function saveLicenceEditor(payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }) {
    licenceEditorSaving.value = true;
    licenceEditorErrors.value = {};

    const options = {
        preserveScroll: true,
        onSuccess: () => closeLicenceEditor(),
        onError: (errors: Record<string, string>) => {
            licenceEditorErrors.value = errors;
        },
        onFinish: () => {
            licenceEditorSaving.value = false;
        },
    };

    if (licenceEditorMode.value === 'create') {
        router.post(
            route('admin.organizations.licences.store', payload.id ?? ''),
            {
                package_id: props.packageId,
                available_until: payload.available_until,
                version_min: payload.version_min,
                version_max: payload.version_max,
            },
            options,
        );
    } else {
        const organizationId = licenceEditorTarget.value?.organization_id ?? '';
        router.put(
            route('admin.organizations.licences.update', [organizationId, props.packageId]),
            {
                available_until: payload.available_until,
                version_min: payload.version_min,
                version_max: payload.version_max,
            },
            options,
        );
    }
}

// --- Both removals ask first, in one brix danger dialog (V30). The dialog's words live in
// their own ref, apart from `removalOpen`, so they stay while the dialog closes. ---

const removalOpen = ref(false);
const removalBusy = ref(false);
const removal = ref(revokeAssignmentDialog(''));
const removalUrl = ref<string | null>(null);

function askRemoveLicence(row: OrganizationLicenceRow) {
    // Removing a licence lifts only the org-wide ceiling; the dialog says so.
    removal.value = revokeLicenceDialog(row.organization_name);
    removalUrl.value = route('admin.organizations.licences.destroy', [row.organization_id, props.packageId]);
    removalOpen.value = true;
}

// --- The editor dialog: shared between "Registry freigeben" (create) and editing a row. ---

type EditorMode = 'create' | 'edit';

const editorOpen = ref(false);
const editorMode = ref<EditorMode>('create');
const editorGroupId = ref('');
const editorGroupLabel = ref('');
const editorAvailableUntil = ref('');
const editorBoundsMode = ref<BoundsMode>('all');
const editorMajor = ref('');
const editorCustomMin = ref('');
const editorCustomMax = ref('');
const editorErrors = ref<Record<string, string>>({});
const editorSaving = ref(false);

const editorBounds = computed(() => effectiveBounds(editorBoundsMode.value, editorMajor.value, editorCustomMin.value, editorCustomMax.value));

const editorPreview = computed(() => boundsPreview(props.versions, editorBounds.value.min, editorBounds.value.max));

// The one thing this feature must never let an operator save without seeing — styled as a
// warning rather than the plain preview line once the bounds admit nothing at all.
const editorPreviewIsWarning = computed(() => props.versions.length > 0 && editorPreview.value.includes(FREIGABEN_COPY.excludesAll));

function resetEditor() {
    editorGroupId.value = '';
    editorGroupLabel.value = '';
    editorAvailableUntil.value = '';
    editorBoundsMode.value = 'all';
    editorMajor.value = '';
    editorCustomMin.value = '';
    editorCustomMax.value = '';
    editorErrors.value = {};
}

function openCreateEditor() {
    resetEditor();
    editorMode.value = 'create';
    editorGroupId.value = props.assignableGroups[0]?.id ?? '';
    editorOpen.value = true;
}

function openEditEditor(row: AssignmentRow) {
    resetEditor();
    editorMode.value = 'edit';
    editorGroupId.value = row.group_id;
    editorGroupLabel.value = `${row.organization_name} – ${row.group_name}`;
    editorAvailableUntil.value = row.available_until ?? '';

    if (row.version_min === null && row.version_max === null) {
        editorBoundsMode.value = 'all';
    } else {
        const major = detectMajorLine(row.version_min, row.version_max);
        if (major !== null) {
            editorBoundsMode.value = 'major';
            editorMajor.value = major;
        } else {
            editorBoundsMode.value = 'custom';
            editorCustomMin.value = row.version_min ?? '';
            editorCustomMax.value = row.version_max ?? '';
        }
    }

    editorOpen.value = true;
}

function closeEditor() {
    editorOpen.value = false;
}

const groupPickerOptions = computed(() => props.assignableGroups.map((g) => ({ value: g.id, label: `${g.organization_name} – ${g.name}` })));

function saveEditor() {
    editorSaving.value = true;
    editorErrors.value = {};

    const payload = {
        available_until: editorAvailableUntil.value === '' ? null : editorAvailableUntil.value,
        version_min: editorBounds.value.min,
        version_max: editorBounds.value.max,
    };

    const options = {
        preserveScroll: true,
        onSuccess: () => closeEditor(),
        onError: (errors: Record<string, string>) => {
            editorErrors.value = errors;
        },
        onFinish: () => {
            editorSaving.value = false;
        },
    };

    if (editorMode.value === 'create') {
        router.post(route('admin.packages.assignments.store', props.packageId), { group_id: editorGroupId.value, ...payload }, options);
    } else {
        router.put(route('admin.packages.assignments.update', [props.packageId, editorGroupId.value]), payload, options);
    }
}

function askRemoveAssignment(row: AssignmentRow) {
    // Per spec §4 as amended, detaching, unlike letting an assignment lapse, is the one act
    // that releases the package name back to the public index for this customer. That
    // consequence is not obvious from a bare trash icon, so the dialog names it.
    removal.value = revokeAssignmentDialog(row.group_name);
    removalUrl.value = route('admin.packages.assignments.destroy', [props.packageId, row.group_id]);
    removalOpen.value = true;
}

function onRemovalOpen(open: boolean) {
    if (!open && !removalBusy.value) {
        removalOpen.value = false;
        removalUrl.value = null;
    }
}

function confirmRemoval() {
    if (removalUrl.value === null) {
        return;
    }

    router.delete(removalUrl.value, {
        preserveScroll: true,
        onStart: () => (removalBusy.value = true),
        onFinish: () => {
            removalBusy.value = false;
            removalOpen.value = false;
            removalUrl.value = null;
        },
    });
}

// Every error the dialog has no field for, the writer's `package_ids` refusal among them.
const editorUnplacedErrors = computed(() => unplacedErrors(editorErrors.value, ['group_id', 'available_until', 'version_min', 'version_max']));

const editorBoundsError = computed(() => [editorErrors.value.version_min, editorErrors.value.version_max].filter(Boolean).join(' ') || undefined);

const boundsOptions = computed(() => boundsModeOptions(props.majorLines.length > 0));

const majorOptions = computed(() => props.majorLines.map((major) => ({ value: major, label: majorLineLabel(major) })));
</script>

<template>
    <section class="flex flex-col gap-6">
        <p v-if="!props.canManage" class="text-sm text-muted-foreground">{{ FREIGABEN_COPY.notManaging }}</p>

        <template v-else>
            <!-- V30: „Registry freigeben“ stands above the list it adds to. -->
            <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between gap-2">
                    <h3 class="text-sm font-medium">{{ FREIGABEN_COPY.registriesHeading }}</h3>
                    <Button size="sm" :disabled="props.assignableGroups.length === 0" @click="openCreateEditor">{{ FREIGABEN_COPY.assign }}</Button>
                </div>
                <p v-if="props.assignableGroups.length === 0" class="text-xs text-muted-foreground">{{ FREIGABEN_COPY.noAssignableGroups }}</p>

                <p v-if="grouped.length === 0" class="rounded-xl border border-border px-4 py-8 text-center text-sm text-muted-foreground">
                    {{ FREIGABEN_COPY.noAssignments }}
                </p>

                <Table v-for="org in grouped" :key="org.organization_id" :class="[offersBounds ? 'min-w-[50rem]' : 'min-w-[36rem]', 'table-fixed']">
                    <colgroup>
                        <col v-for="(width, index) in columnWidths" :key="index" :class="width" />
                    </colgroup>
                    <TableHeader>
                        <TableRow>
                            <TableHead
                                :colspan="columnWidths.length"
                                class="text-sm font-medium tracking-normal break-words whitespace-normal text-foreground normal-case"
                            >
                                {{ org.organization_name }}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow v-for="row in org.rows" :key="row.group_id">
                            <TableCell class="break-words whitespace-normal">{{ row.group_name }}</TableCell>
                            <TableCell v-if="offersBounds" class="font-mono text-xs break-words whitespace-normal">
                                <!-- The PRIMARY value is what this row actually SERVES — the configured
                                     bounds narrowed (or emptied) by the organization's licence, computed
                                     server-side (see freigaben.ts's AssignmentRow docblock). A licence that
                                     empties the row entirely is stated in the danger text rather than
                                     rendered as an (impossible) bounds pair. -->
                                <span v-if="row.emptied_by_licence" class="font-sans text-destructive">{{ FREIGABEN_COPY.emptiedByLicence }}</span>
                                <template v-else>
                                    {{ boundsLabel(row.effective_version_min, row.effective_version_max) }}
                                    <!-- A saved bounds pair that admits nothing stays visible here, not just
                                         in the editor's live preview. Checked against the EFFECTIVE bounds,
                                         since that is what would actually be served. -->
                                    <Badge
                                        v-if="excludesAllVersions(props.versions, row.effective_version_min, row.effective_version_max)"
                                        tone="warning"
                                        class="ml-1 font-sans"
                                    >
                                        {{ FREIGABEN_COPY.excludesAll }}
                                    </Badge>
                                </template>
                                <!-- The row's OWN configured bounds, beneath the effective value only when
                                     the licence changes what is served: the editor reads these, never the
                                     effective ones. -->
                                <span v-if="row.narrowed_by_licence" class="mt-0.5 block font-sans text-muted-foreground">
                                    {{ configuredLabel(row.version_min, row.version_max) }}
                                </span>
                            </TableCell>
                            <TableCell class="text-xs break-words whitespace-normal text-muted-foreground">{{
                                availableUntilLabel(row.available_until)
                            }}</TableCell>
                            <TableCell>
                                <Badge :tone="row.in_force ? 'success' : 'danger'">{{ statusLabel(row.in_force) }}</Badge>
                            </TableCell>
                            <TableCell class="text-right">
                                <!-- Hidden rather than disabled for a row outside the active console
                                     scope: the writer would refuse both actions with a 403 (it asks
                                     assertAdministersGroupInScope() per row), and an offered button
                                     that only ever 403s is worse than none. -->
                                <div v-if="row.can_edit" class="flex items-center justify-end gap-1">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        :aria-label="assignmentActionLabels(row.group_name).edit"
                                        @click="openEditEditor(row)"
                                    >
                                        <Pencil />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        :aria-label="assignmentActionLabels(row.group_name).remove"
                                        @click="askRemoveAssignment(row)"
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                                <span v-else class="text-xs break-words whitespace-normal text-muted-foreground">{{
                                    FREIGABEN_COPY.otherScope
                                }}</span>
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </div>

            <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between gap-2">
                    <h3 class="text-sm font-medium">{{ FREIGABEN_COPY.organizationsHeading }}</h3>
                    <Button size="sm" variant="ghost" :disabled="props.licensableOrganizations.length === 0" @click="openLicenceEditor()">
                        {{ FREIGABEN_COPY.license }}
                    </Button>
                </div>
                <p
                    v-if="!props.shared && props.licensableOrganizations.length === 0 && props.organizationLicences.length === 0"
                    class="text-xs text-muted-foreground"
                >
                    {{ FREIGABEN_COPY.notShared }}
                </p>
                <p
                    v-else-if="props.licensableOrganizations.length === 0 && props.organizationLicences.length === 0"
                    class="text-xs text-muted-foreground"
                >
                    {{ FREIGABEN_COPY.nothingLicensable }}
                </p>
                <Table v-else-if="props.organizationLicences.length > 0" :class="[offersBounds ? 'min-w-[50rem]' : 'min-w-[36rem]', 'table-fixed']">
                    <colgroup>
                        <col v-for="(width, index) in columnWidths" :key="index" :class="width" />
                    </colgroup>
                    <TableBody>
                        <TableRow v-for="l in props.organizationLicences" :key="l.organization_id">
                            <TableCell class="break-words whitespace-normal">{{ l.organization_name }}</TableCell>
                            <TableCell v-if="offersBounds" class="font-mono text-xs break-words whitespace-normal">{{
                                boundsLabel(l.version_min, l.version_max)
                            }}</TableCell>
                            <TableCell class="text-xs break-words whitespace-normal text-muted-foreground">
                                <Badge v-if="l.expired" tone="danger">{{ FREIGABEN_COPY.expired }}</Badge>
                                <template v-else>{{ availableUntilLabel(l.available_until) }}</template>
                            </TableCell>
                            <!-- The registries' status column: a licence states its expiry in the
                                 until cell, so this one stays empty and only keeps the columns aligned. -->
                            <TableCell />
                            <TableCell class="text-right">
                                <div class="flex items-center justify-end gap-1">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        :aria-label="licenceActionLabels(l.organization_name).edit"
                                        @click="openLicenceEditor(l)"
                                    >
                                        <Pencil />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        :aria-label="licenceActionLabels(l.organization_name).remove"
                                        @click="askRemoveLicence(l)"
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </div>
        </template>

        <Dialog v-model:open="editorOpen" :title="assignmentDialogTitle(editorMode, editorGroupLabel)" size="md">
            <div class="flex flex-col gap-4">
                <!-- What no field shows, at the top: a `package_ids` refusal used to leave the
                     dialog open without a word. -->
                <Callout v-if="editorUnplacedErrors.length > 0" tone="danger" hide-icon>
                    <p v-for="message in editorUnplacedErrors" :key="message">{{ message }}</p>
                </Callout>

                <FormField
                    v-if="editorMode === 'create'"
                    v-slot="{ attrs }"
                    id="freigabe-group"
                    :label="ASSIGNMENT_DIALOG.group"
                    :error="editorErrors.group_id"
                >
                    <SearchSelect
                        v-bind="attrs"
                        :model-value="editorGroupId === '' ? null : editorGroupId"
                        :options="groupPickerOptions"
                        :placeholder="ASSIGNMENT_DIALOG.groupPlaceholder"
                        @update:model-value="editorGroupId = $event === null ? '' : String($event)"
                    />
                </FormField>

                <AvailableUntilField
                    id="freigabe-until"
                    v-model="editorAvailableUntil"
                    :label="ASSIGNMENT_DIALOG.availableUntil"
                    :error="editorErrors.available_until"
                />

                <FormField v-if="offersBounds" v-slot="{ attrs }" id="freigabe-bounds" :label="ASSIGNMENT_DIALOG.versions" :error="editorBoundsError">
                    <div class="flex flex-col gap-3">
                        <RadioGroup
                            v-bind="attrs"
                            name="freigabe-bounds-mode"
                            :model-value="editorBoundsMode"
                            :options="boundsOptions"
                            @update:model-value="editorBoundsMode = $event as BoundsMode"
                        />
                        <SelectField
                            v-if="editorBoundsMode === 'major'"
                            v-model="editorMajor"
                            class="max-w-40"
                            :aria-label="boundsOptions[1].label"
                            :options="majorOptions"
                            :placeholder="ASSIGNMENT_DIALOG.majorPlaceholder"
                        />
                        <div v-if="editorBoundsMode === 'custom'" class="flex flex-wrap items-center gap-2">
                            <Input
                                v-model="editorCustomMin"
                                :aria-label="ASSIGNMENT_DIALOG.customMin"
                                :placeholder="ASSIGNMENT_DIALOG.customMin"
                                class="max-w-32 font-mono"
                            />
                            <span class="text-sm text-muted-foreground">{{ ASSIGNMENT_DIALOG.customBetween }}</span>
                            <Input
                                v-model="editorCustomMax"
                                :aria-label="ASSIGNMENT_DIALOG.customMax"
                                :placeholder="ASSIGNMENT_DIALOG.customMax"
                                class="max-w-32 font-mono"
                            />
                        </div>
                        <Callout v-if="editorPreviewIsWarning" tone="warning" hide-icon class="text-xs">{{ editorPreview }}</Callout>
                        <p v-else class="text-xs text-muted-foreground">{{ editorPreview }}</p>
                    </div>
                </FormField>
            </div>

            <template #footer>
                <Button variant="ghost" :disabled="editorSaving" @click="closeEditor">{{ ASSIGNMENT_DIALOG.cancel }}</Button>
                <Button :disabled="editorSaving || (editorMode === 'create' && editorGroupId === '')" @click="saveEditor">
                    {{ editorSaving ? ASSIGNMENT_DIALOG.saving : ASSIGNMENT_DIALOG.save }}
                </Button>
            </template>
        </Dialog>

        <LizenzEditor
            :open="licenceEditorOpen"
            :mode="licenceEditorMode"
            :title="licenceEditorTitle(licenceEditorMode, licenceEditorTarget?.organization_name ?? '')"
            :picker-label="FREIGABEN_COPY.licencePicker"
            :options="licenceEditorOptions"
            :initial="licenceEditorInitial"
            :errors="licenceEditorErrors"
            :saving="licenceEditorSaving"
            :preview="licencePreview"
            @preview="fetchLicencePreview"
            @update:open="licenceEditorOpen = $event"
            @submit="saveLicenceEditor"
        />

        <ConfirmDialog
            :open="removalOpen"
            tone="danger"
            :title="removal.title"
            :subject="removal.subject"
            :description="removal.description"
            :confirm-label="REMOVAL_DIALOG_LABELS.confirm"
            :cancel-label="REMOVAL_DIALOG_LABELS.cancel"
            :busy="removalBusy"
            @update:open="onRemovalOpen"
            @confirm="confirmRemoval"
        />
    </section>
</template>
