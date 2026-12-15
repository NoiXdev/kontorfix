<script setup lang="ts">
import PackagePicker from '@/components/kontorfix/PackagePicker.vue';
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import StatusPill from '@/components/kontorfix/StatusPill.vue';
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { Link, router, usePage } from '@inertiajs/vue3';
import { Badge, Button, Callout, Card, CardContent, DataTable, type DataTableColumn } from '@noix-dev/brix-vue';
import { CalendarClock, Plus, Trash2 } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import AvailableUntilField from '../../packages/partials/AvailableUntilField.vue';
import {
    addPackagesLabel,
    attachErrorMessage,
    availabilityLabel,
    availabilityNote,
    availabilityOf,
    editAvailabilityLabel,
    editingAfterExpand,
    editorErrors,
    endsImmediately,
    expiryConsequence,
    immediateWithdrawalNote,
    PACKAGES_TAB_COPY,
    type AssignedPackage,
    type NameHolding,
    withoutPick,
} from '../packageAssignment';
import { TAB_HEADINGS } from '../registryPage';
import DetachPackageDialog from './DetachPackageDialog.vue';

/**
 * The Pakete tab of the registry page (V41, V42): the assign box, and one block per assigned
 * package, its note or its availability editor kept under it.
 *
 * Every sentence comes from `../packageAssignment`, and every fact it turns on (`in_force`,
 * `manageable`, `owned_by_registry_org`, `today`) comes from the server and is never re-derived.
 */
const props = defineProps<{
    groupId: string;
    packages: AssignedPackage[];
    // The application's own calendar day (`YYYY-MM-DD`), never the browser's.
    today: string;
}>();

const copy = PACKAGES_TAB_COPY;
const page = usePage();
const errors = computed(() => (page.props.errors ?? {}) as Record<string, string>);

// The PackageType enum's own labels, shared to the frontend via Inertia: the console names
// ecosystems in one place.
const { label: registryTypeLabel } = useRegistryTypes();

function holdingFor(pkg: AssignedPackage): NameHolding {
    return { ownedByRegistryOrg: pkg.owned_by_registry_org, type: pkg.type, typeLabel: registryTypeLabel(pkg.type) };
}

function noteFor(pkg: AssignedPackage): string | null {
    return availabilityNote(availabilityOf(pkg), holdingFor(pkg));
}

// --- Assign ---
// Must match PackagePicker.vue's own local `Pkg`.
const packagesToAdd = ref<{ id: string; name: string; type: 'composer' | 'npm' | 'python' | 'docker'; shared: boolean }[]>([]);
const attaching = ref(false);
// The error bag is page-wide and the editor reads `package_ids` too, so the callout shows only
// what the last attach drew.
const attachSubmitted = ref(false);
const attachError = computed(() => (attachSubmitted.value ? attachErrorMessage(errors.value) : null));

function addPackages() {
    if (packagesToAdd.value.length === 0 || attaching.value) {
        return;
    }
    attachSubmitted.value = true;
    submittedId.value = null;
    router.post(
        route('admin.groups.packages.store', props.groupId),
        { package_ids: packagesToAdd.value.map((p) => p.id) },
        {
            preserveScroll: true,
            onStart: () => (attaching.value = true),
            // A refusal keeps the picks, so the operator can drop the refused one and retry.
            onSuccess: () => (packagesToAdd.value = []),
            onFinish: () => (attaching.value = false),
        },
    );
}

// The quick-create already attached the package to this registry, so the table catches up now
// rather than on the next visit. The picker also pushed it into the picks, which would show it
// as a pending add, so it is dropped from them.
function onCreated(pkg: { id: string }) {
    packagesToAdd.value = withoutPick(packagesToAdd.value, pkg.id);
    router.reload({ only: ['packages', 'stats'] });
}

// --- Table ---
const columns: DataTableColumn[] = [
    { key: 'name', label: copy.columns.name, cellClass: 'whitespace-normal break-words' },
    { key: 'type', label: copy.columns.type },
    { key: 'status', label: copy.columns.status },
    { key: 'availability', label: copy.columns.availability },
];

// --- Availability editor, one row at a time ---
const editingId = ref<string | null>(null);
const editedUntil = ref('');
const saving = ref(false);
// The row whose editor was last submitted; its refusals show there and nowhere else.
const submittedId = ref<string | null>(null);

function editAvailability(pkg: AssignedPackage) {
    editingId.value = pkg.id;
    editedUntil.value = pkg.available_until ?? '';
}

function cancelAvailability() {
    editingId.value = null;
    editedUntil.value = '';
    // Reopening the row would otherwise bring back the refusal it was cancelled out of.
    submittedId.value = null;
}

function toggleEditor(pkg: AssignedPackage) {
    if (editingId.value === pkg.id) {
        cancelAvailability();
    } else {
        editAvailability(pkg);
    }
}

// A date already past is allowed (no `min`): it stops delivery at once and keeps the name
// blocked. The comparison runs against the SERVER's day.
const withdrawsImmediately = computed(() => endsImmediately(editedUntil.value, props.today));

function rowErrors(pkg: AssignedPackage): string[] {
    return editorErrors(errors.value, submittedId.value, pkg.id);
}

function saveAvailability(pkg: AssignedPackage) {
    if (saving.value) {
        return;
    }
    submittedId.value = pkg.id;
    attachSubmitted.value = false;
    router.put(
        route('admin.groups.packages.update', [props.groupId, pkg.id]),
        { available_until: editedUntil.value === '' ? null : editedUntil.value },
        {
            preserveScroll: true,
            onStart: () => (saving.value = true),
            onSuccess: () => cancelAvailability(),
            onFinish: () => (saving.value = false),
        },
    );
}

// --- What opens under a row ---
//
// The note and the editor are brix's expanded panel under their package, so the main row gives
// up its separator and the note never reads as the next package's. A row is open while its
// editor is open or while it has a note; a note is never hidden.
const expandedKeys = computed(() => props.packages.filter((pkg) => editingId.value === pkg.id || noteFor(pkg) !== null).map((pkg) => pkg.id));

// The caret and Escape only open or close the editor (`editingAfterExpand`).
function onExpandedKeys(next: (string | number)[]) {
    const editing = editingAfterExpand(props.packages, expandedKeys.value, next, editingId.value);
    if (editing === editingId.value) {
        return;
    }
    const pkg = props.packages.find((row) => row.id === editing);
    if (pkg === undefined) {
        cancelAvailability();
    } else {
        editAvailability(pkg);
    }
}

// --- Detach (V42) ---
const detachOpen = ref(false);
const detachTarget = ref<{ id: string; name: string; holding: NameHolding } | null>(null);

function askDetach(pkg: AssignedPackage) {
    detachTarget.value = { id: pkg.id, name: pkg.name, holding: holdingFor(pkg) };
    detachOpen.value = true;
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <Card>
            <CardContent class="flex flex-col gap-3">
                <div>
                    <h3 class="text-sm font-medium">{{ copy.assignHeading }}</h3>
                    <p class="text-sm text-muted-foreground">{{ copy.assignLead }}</p>
                </div>
                <PackagePicker v-model="packagesToAdd" create-button :create-group-id="props.groupId" @created="onCreated" />
                <Callout v-if="attachError" tone="danger" hide-icon>{{ attachError }}</Callout>
                <div>
                    <Button type="button" :disabled="packagesToAdd.length === 0" :loading="attaching" @click="addPackages">
                        <Plus class="size-4" />
                        {{ addPackagesLabel(packagesToAdd.length) }}
                    </Button>
                </div>
            </CardContent>
        </Card>

        <DataTable
            :columns="columns"
            :rows="props.packages"
            :row-key="(pkg: AssignedPackage) => pkg.id"
            :row-label="(pkg: AssignedPackage) => pkg.name"
            :sort="null"
            :expanded-keys="expandedKeys"
            :column-menu="false"
            :empty-text="copy.empty"
            :aria-label="TAB_HEADINGS.pakete"
            @update:expanded-keys="onExpandedKeys"
        >
            <template #cell:name="{ row }">
                <!-- An operator who may not manage this assignment is not permitted on the package
                 page either, so the name is shown but not linked. -->
                <span class="inline-flex flex-wrap items-center gap-2">
                    <Link v-if="row.manageable" :href="route('admin.packages.show', row.id)" class="font-mono text-primary-on-wash hover:underline">{{
                        row.name
                    }}</Link>
                    <span v-else class="font-mono">{{ row.name }}</span>
                    <SharedBadge v-if="row.shared" />
                </span>
            </template>
            <template #cell:type="{ row }">{{ registryTypeLabel(row.type) }}</template>
            <template #cell:status="{ row }"><StatusPill :status="row.sync_status" /></template>
            <template #cell:availability="{ row }">
                <!-- The server says whether the row is in force; a lapsed one reads as danger. -->
                <Badge :tone="row.in_force ? 'neutral' : 'danger'">{{ availabilityLabel(availabilityOf(row)) }}</Badge>
            </template>

            <template #actions="{ row }">
                <!-- Hidden, not disabled, where this operator may not manage the assignment: both
                 actions would answer 403. -->
                <span v-if="row.manageable" class="inline-flex items-center gap-1">
                    <Button variant="ghost" size="icon" :aria-label="editAvailabilityLabel(row.name)" @click="toggleEditor(row)">
                        <CalendarClock class="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon" :aria-label="copy.detachLabel" @click="askDetach(row)">
                        <Trash2 class="size-4 text-destructive" />
                    </Button>
                </span>
                <span v-else class="text-xs break-words whitespace-normal text-muted-foreground">{{ copy.managedElsewhere }}</span>
            </template>

            <template #expanded="{ row }">
                <div v-if="editingId === row.id" class="flex flex-col gap-3 px-4 pt-3 break-words whitespace-normal">
                    <!-- No `min`: a date already past is legitimate, and is the only way to say
                     "stop delivering now, keep the name blocked". -->
                    <AvailableUntilField
                        :id="`available-until-${row.id}`"
                        v-model="editedUntil"
                        :label="copy.untilLabel"
                        :open-end-label="copy.openEnd"
                    />
                    <p class="max-w-2xl text-xs text-muted-foreground">{{ expiryConsequence(holdingFor(row)) }}</p>
                    <p v-if="withdrawsImmediately" class="max-w-2xl text-xs text-warning-on-wash">
                        {{ immediateWithdrawalNote(holdingFor(row)) }}
                    </p>
                    <p v-for="message in rowErrors(row)" :key="message" class="max-w-2xl text-sm text-destructive">{{ message }}</p>
                    <div class="flex gap-2">
                        <Button size="sm" :loading="saving" @click="saveAvailability(row)">{{ copy.save }}</Button>
                        <Button variant="outline" size="sm" @click="cancelAvailability">{{ copy.cancel }}</Button>
                    </div>
                </div>
                <!-- What this assignment currently means for the customer, without opening the
                 editor: the operator reading a failing build needs the diagnosis, not a form. -->
                <p
                    v-else-if="noteFor(row) !== null"
                    class="max-w-3xl px-4 pt-3 text-xs break-words whitespace-normal"
                    :class="row.in_force ? 'text-muted-foreground' : 'text-destructive'"
                >
                    {{ noteFor(row) }}
                </p>
            </template>
        </DataTable>

        <DetachPackageDialog v-model:open="detachOpen" :group-id="props.groupId" :target="detachTarget" />
    </div>
</template>
