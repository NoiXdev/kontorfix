<script setup lang="ts">
/**
 * The one licence editor, embedded by BOTH entry points. Only the picker's contents
 * differ — organizations on the package page, packages on the customer page — so the
 * options are a prop and this component owns no routing and no request: the host decides
 * where a submit goes. That is what keeps "two entry points" from becoming two UIs that
 * drift.
 *
 * The words and the save gate live in `lizenzEditor.ts`.
 */
import { Button, Callout, Dialog, FormField, Input, SearchSelect } from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
import AvailableUntilField from './AvailableUntilField.vue';
import {
    canSaveLicence,
    LICENCE_ACTIONS,
    LICENCE_EXPLANATION,
    LICENCE_FIELDS,
    LICENCE_PLACEHOLDERS,
    licencePreviewLines,
    pickerErrorPlacement,
    PICKER_PLACEHOLDER,
    type LicencePreview as Preview,
} from './lizenzEditor';

export type LicencePreview = Preview;

const props = defineProps<{
    open: boolean;
    mode: 'create' | 'edit';
    title: string;
    pickerLabel: string;
    options: Array<{ value: string; label: string }>;
    initial: { id: string | null; availableUntil: string; versionMin: string; versionMax: string };
    errors: Record<string, string>;
    saving: boolean;
    /**
     * What the currently entered window would do to the registries that already carry the
     * package. Computed by the server and handed down — this component never compares
     * versions itself (see `LicencePreview` in `lizenzEditor.ts`).
     *
     * `null` means "not asked yet, or in flight": the preview then says nothing at all
     * rather than showing a count that may be stale.
     */
    preview: LicencePreview | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    /** The host fetches; this component only says what the operator has typed so far. */
    (e: 'preview', payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }): void;
    (e: 'submit', payload: { id: string | null; available_until: string | null; version_min: string | null; version_max: string | null }): void;
}>();

// The fields hold strings; `''` is "nothing", which becomes `null` in the payload. The picker
// holds `null` for nothing picked, as brix `SearchSelect` does.
const id = ref<string | null>(props.initial.id);
const availableUntil = ref(props.initial.availableUntil);
const versionMin = ref(props.initial.versionMin);
const versionMax = ref(props.initial.versionMax);

function seed() {
    id.value = props.initial.id;
    availableUntil.value = props.initial.availableUntil;
    versionMin.value = props.initial.versionMin;
    versionMax.value = props.initial.versionMax;
}

// A host's `initial` is a computed over its target, so opening "create" twice in a row hands
// the same object: seeding on every open as well clears what a cancelled dialog left behind.
watch(() => props.initial, seed);
watch(
    () => props.open,
    (open) => {
        if (open) {
            previewStale.value = true;
            seed();
        }
    },
);

let previewTimer: ReturnType<typeof setTimeout> | undefined;

// Debounced: the operator types a version a character at a time, and every keystroke is a
// round trip otherwise. 400ms is long enough to stop mid-word requests and short enough
// that the answer is there before they reach for the save button.
watch([id, availableUntil, versionMin, versionMax], () => {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => emit('preview', payload()), 400);
});

function payload() {
    return {
        id: id.value === '' ? null : id.value,
        available_until: availableUntil.value === '' ? null : availableUntil.value,
        version_min: versionMin.value === '' ? null : versionMin.value,
        version_max: versionMax.value === '' ? null : versionMax.value,
    };
}

function submit() {
    emit('submit', payload());
}

const pickerError = computed(() => props.errors.package_id ?? props.errors.organization_id);
const pickerPlacement = computed(() => pickerErrorPlacement(props.mode));
const canSave = computed(() => canSaveLicence(props.mode, id.value, props.saving));
// A host keeps its last preview between opens, so the box stays hidden after an open until the
// host hands down its next answer (or clears it before fetching).
const previewStale = ref(props.open);
watch(
    () => props.preview,
    () => (previewStale.value = false),
);

const previewLines = computed(() => (props.preview === null || previewStale.value ? null : licencePreviewLines(props.preview)));

function onPick(value: string | number | null) {
    id.value = value === null ? null : String(value);
}
</script>

<template>
    <Dialog :open="props.open" :title="props.title" size="md" @update:open="emit('update:open', $event)">
        <div class="grid gap-4">
            <Callout v-if="pickerPlacement === 'callout' && pickerError" tone="danger" hide-icon>{{ pickerError }}</Callout>

            <FormField v-if="props.mode === 'create'" v-slot="{ attrs }" id="lizenz-ziel" :label="props.pickerLabel" :error="pickerError">
                <SearchSelect
                    v-bind="attrs"
                    :model-value="id"
                    :options="props.options"
                    :placeholder="PICKER_PLACEHOLDER"
                    @update:model-value="onPick"
                />
            </FormField>

            <AvailableUntilField
                id="lizenz-bis"
                v-model="availableUntil"
                :label="LICENCE_FIELDS.availableUntil"
                :error="props.errors.available_until"
            />

            <div class="grid grid-cols-2 gap-2">
                <FormField v-slot="{ attrs }" id="lizenz-min" :label="LICENCE_FIELDS.versionMin" :error="props.errors.version_min">
                    <Input v-bind="attrs" v-model="versionMin" class="font-mono" :placeholder="LICENCE_PLACEHOLDERS.versionMin" />
                </FormField>
                <FormField v-slot="{ attrs }" id="lizenz-max" :label="LICENCE_FIELDS.versionMax" :error="props.errors.version_max">
                    <Input v-bind="attrs" v-model="versionMax" class="font-mono" :placeholder="LICENCE_PLACEHOLDERS.versionMax" />
                </FormField>
            </div>

            <!-- Red only where it matters: the summary once a registry would be emptied, and the
                 emptied registries' own lines. -->
            <div v-if="previewLines" class="rounded-md border border-border p-3 text-xs">
                <p :class="previewLines.danger ? 'text-destructive' : 'text-muted-foreground'">{{ previewLines.summary }}</p>
                <ul v-if="previewLines.rows.length > 0" class="mt-1 space-y-0.5">
                    <li
                        v-for="(line, index) in previewLines.rows"
                        :key="props.preview?.registries[index]?.id ?? index"
                        :class="props.preview?.registries[index]?.emptied ? 'text-destructive' : 'text-muted-foreground'"
                    >
                        {{ line }}
                    </li>
                </ul>
            </div>

            <p class="text-xs text-muted-foreground">{{ LICENCE_EXPLANATION }}</p>
        </div>

        <template #footer>
            <Button variant="ghost" :disabled="props.saving" @click="emit('update:open', false)">{{ LICENCE_ACTIONS.cancel }}</Button>
            <Button :disabled="!canSave" :loading="props.saving" @click="submit">{{ LICENCE_ACTIONS.save }}</Button>
        </template>
    </Dialog>
</template>
