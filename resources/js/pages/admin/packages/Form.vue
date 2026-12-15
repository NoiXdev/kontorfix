<script setup lang="ts">
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { Button, Callout, Checkbox, FormField, Input, Label, SearchSelect, SegmentedChoice, SelectField, SwitchField } from '@noix-dev/brix-vue';
import { computed, inject, ref, watch } from 'vue';
import {
    canChooseSourceMode,
    isGitMode as computeIsGitMode,
    isMirrorMode as computeIsMirrorMode,
    credentialChoices,
    credentialFromChoice,
    describeManifestOutcome,
    describeProbeFailure,
    effectiveSourceMode,
    initialSourceMode,
    modesFor,
    NAME_FROM_PROBE,
    NAME_PLACEHOLDERS,
    NO_CREDENTIAL_CHOICE,
    NO_MIRROR_SOURCE,
    NO_REGISTRIES,
    packageFormKey,
    PRIVATE_REPOSITORY_LABEL,
    PROBE_BUTTON,
    PROBE_BUTTON_BUSY,
    PROBE_COPY,
    probeTone,
    REGISTRIES_LABEL,
    sourceModeHelp,
    STORED_TOKEN_HELP,
    TOKEN_HELP,
    TOKEN_PLACEHOLDER,
    uploadCommand,
    versionsFound,
    type GitCredentialOption,
    type GroupOption,
    type MirrorSourceOption,
    type PackageFormData,
    type ProbeResult,
    type SourceModeMap,
} from './packageForm';

const props = defineProps<{
    groups: GroupOption[];
    registryTypes: string[];
    gitCredentials: GitCredentialOption[];
    mirrorSources: MirrorSourceOption[];
    sourceModes: SourceModeMap;
}>();

// Provided by Create.vue (see packageForm.ts) rather than passed as a prop: this form object
// is meant to be written into (`v-model="form.xxx"`), and an injected value is not subject to
// Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(packageFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via packageFormKey — see Create.vue.');
}
const form = injectedForm;

// The probe result also has to be readable from Create.vue: the submit button is disabled,
// and the probe-first gate re-checked, using the same value — so it travels as a v-model
// rather than living only in this component's local state (same technique as users'
// `accessMode`).
const probeResult = defineModel<ProbeResult | null>('probeResult', { default: null });

// What the success banner says about the manifest beyond „Repository erreichbar". Null when
// the probe discovered the name and there is nothing left to tell the operator.
const manifestNote = computed(() => (probeResult.value ? describeManifestOutcome(probeResult.value) : null));

// Type metadata (labels) comes from the shared single source.
const { options: typeOptionsFor } = useRegistryTypes();
// Only instance-enabled types are offered.
const typeOptions = computed(() => typeOptionsFor(props.registryTypes));

// Only the modes the server allows for this type (PackageSourceMode::allowedFor()), so the
// switch can never offer one that answers 422.
const sourceModeOptions = computed(() => modesFor(props.sourceModes, form.type));
const canChooseSource = computed(() => canChooseSourceMode(props.sourceModes, form.type));
const sourceHelp = computed(() => sourceModeHelp(sourceModeOptions.value.map((m) => m.value)));
// What the switch shows: the mode the form is really in, never a value the type refuses.
const currentSourceMode = computed(() => effectiveSourceMode(props.sourceModes, form.type, form.source_mode));
const isGitMode = computed(() => computeIsGitMode(props.sourceModes, form.type, form.source_mode));
const isMirrorMode = computed(() => computeIsMirrorMode(props.sourceModes, form.type, form.source_mode));
const isPublishMode = computed(() => !isGitMode.value && !isMirrorMode.value);
// The probe sentences of the source kind on screen.
const probeCopy = computed(() => (isGitMode.value ? PROBE_COPY.git : PROBE_COPY.mirror));

// Mirror sources are typed (Composer/npm/Python) the same way packages are — a Composer
// package cannot mirror an npm source — so the server-scoped `mirrorSources` prop (own
// organization) is narrowed here to the currently selected package type.
const mirrorSourceOptions = computed(() => props.mirrorSources.filter((s) => s.type === form.type).map((s) => ({ value: s.id, label: s.name })));

function resetProbe() {
    probeResult.value = null;
}

// Switching type resets the source mode to that type's first (default) allowed mode —
// composer → git, npm → publish — so a type never lands on a mode it refuses. Also resets the
// probe. SearchSelect emits `null` when cleared; it is not clearable here, so that is ignored.
function onTypeChange(type: string | number | null) {
    if (typeof type !== 'string') {
        return;
    }
    form.type = type as PackageFormData['type'];
    form.source_mode = initialSourceMode(props.sourceModes, form.type) as PackageFormData['source_mode'];
    onSourceModeChange();
}

function onSourceModeSelect(mode: string) {
    form.source_mode = mode as PackageFormData['source_mode'];
    onSourceModeChange();
}

// Leaving git-mirror mode discards the repository config so a publish package isn't created
// with stale git fields; leaving mirror mode does the same for the mirror-source fields.
// Since a type change always lands on that type's DEFAULT mode (never 'mirror' —
// PackageSourceMode::allowedFor() always lists Git or Publish first), this alone also covers
// a type switch made while mirror mode was selected.
function onSourceModeChange() {
    if (!isGitMode.value) {
        form.repository_url = '';
        form.is_private = false;
        form.repository_token = '';
        form.git_credential_id = '';
    }
    if (!isMirrorMode.value) {
        form.mirror_source_id = '';
        form.mirror_name = '';
    } else if (form.mirror_name.trim() === '') {
        // Defaults the "Name bei der Quelle" field to the package name — the common case
        // where the local name matches the upstream one — without overwriting a value the
        // operator already typed.
        form.mirror_name = form.name;
    }
    resetProbe();
}

// Clearing the private toggle discards any entered token/credential. `Switch` has no
// `change` event of its own — it only updates `form.is_private` — so this runs off a
// watcher on that value instead of a `<input type="checkbox" @change="...">`.
function onPrivateToggle() {
    if (!form.is_private) {
        form.repository_token = '';
        form.git_credential_id = '';
        resetProbe();
    }
}

watch(() => form.is_private, onPrivateToggle);

const credentialOptions = computed(() => credentialChoices(props.gitCredentials));

function onCredentialChange(choice: string) {
    form.git_credential_id = credentialFromChoice(choice);
    resetProbe();
}

// Probe-first for git types: check the repository (and read its manifest) before creating.
const probing = ref(false);

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

// Renders a failed probe: the real reason in the probe banner, plus — for a 422 — the
// message under the field it belongs to, where the operator is already looking. Pass null
// when fetch threw and there is no response.
async function showProbeFailure(response: Response | null) {
    const failure = await describeProbeFailure(response);
    probeResult.value = { ok: false, error: failure.message, versions: [] };
    // Only fields this form actually has: the errors bag is whatever the server sent, and
    // `setError` on a key that is not part of the form data would put a message nowhere any
    // InputError renders. The banner above carries the message either way.
    const fields = Object.keys(form.data());
    for (const [field, message] of Object.entries(failure.errors)) {
        if (fields.includes(field)) {
            form.setError(field as keyof PackageFormData, message);
        }
    }
}

async function probeRepository() {
    if (probing.value || form.repository_url.trim() === '') {
        return;
    }
    probing.value = true;
    probeResult.value = null;
    form.clearErrors();

    try {
        const response = await fetch('/admin/packages/probe', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                type: form.type,
                repository_url: form.repository_url,
                repository_token: form.repository_token,
                git_credential_id: form.git_credential_id || null,
            }),
        });

        if (!response.ok) {
            // The reason lives in the response body — reporting every failure as "bitte
            // erneut versuchen" hid it, and for a git-sourced type „Anlegen" stays disabled
            // until the probe succeeds, so an unreadable rejection is an unusable mask.
            // Same helper as PackagePicker.vue, which calls this same endpoint.
            await showProbeFailure(response);
            return;
        }

        const result: ProbeResult = await response.json();
        probeResult.value = result;
        if (result.ok && result.name) {
            form.name = result.name;
        }
    } catch {
        // No response at all (offline, DNS, aborted): the one case a retry can fix.
        await showProbeFailure(null);
    } finally {
        probing.value = false;
    }
}

// Probe-first for mirror mode too, cloning probeRepository()'s fetch/result handling above:
// the same shared `probeResult` (so Create.vue's submit gate needs no mirror-specific branch)
// and the same failure-rendering helper, against the mirror endpoint instead of the git one.
const probingMirror = ref(false);

async function probeMirrorSource() {
    if (probingMirror.value || !form.mirror_source_id || form.mirror_name.trim() === '') {
        return;
    }
    probingMirror.value = true;
    probeResult.value = null;
    form.clearErrors();

    try {
        const response = await fetch('/admin/packages/probe-mirror', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                mirror_source_id: form.mirror_source_id,
                mirror_name: form.mirror_name,
            }),
        });

        if (!response.ok) {
            await showProbeFailure(response);
            return;
        }

        const result: ProbeResult = await response.json();
        probeResult.value = result;
        if (result.ok && result.name) {
            form.name = result.name;
        }
    } catch {
        // No response at all (offline, DNS, aborted): the one case a retry can fix.
        await showProbeFailure(null);
    } finally {
        probingMirror.value = false;
    }
}

function toggleGroup(groupId: string, checked: boolean) {
    if (checked) {
        form.group_ids.push(groupId);
    } else {
        form.group_ids = form.group_ids.filter((id) => id !== groupId);
    }
}
</script>

<template>
    <FormField v-slot="{ attrs }" label="Typ" :error="form.errors.type">
        <SearchSelect
            v-bind="attrs"
            :model-value="form.type"
            :options="typeOptions"
            :clearable="false"
            class="w-56"
            @update:model-value="onTypeChange"
        />
    </FormField>

    <!-- Only for a type with more than one allowed mode, and only with those modes. -->
    <FormField v-if="canChooseSource" v-slot="{ attrs }" label="Quelle" :hint="sourceHelp" :error="form.errors.source_mode">
        <SegmentedChoice
            v-bind="attrs"
            group-label="Quelle"
            :model-value="currentSourceMode"
            :options="sourceModeOptions"
            @update:model-value="onSourceModeSelect"
        />
    </FormField>

    <template v-if="isGitMode">
        <FormField v-slot="{ attrs }" label="Repository-URL" :error="form.errors.repository_url">
            <div class="flex gap-2">
                <Input
                    v-bind="attrs"
                    v-model="form.repository_url"
                    class="font-mono"
                    placeholder="https://git.example.com/vendor/paket.git"
                    autocomplete="off"
                    @update:model-value="resetProbe"
                    @keyup.enter.prevent="probeRepository"
                />
                <Button type="button" variant="outline" :disabled="probing || form.repository_url.trim() === ''" @click="probeRepository">
                    {{ probing ? PROBE_BUTTON_BUSY : PROBE_BUTTON }}
                </Button>
            </div>
        </FormField>

        <SwitchField v-model="form.is_private" side="start" :label="PRIVATE_REPOSITORY_LABEL" />

        <template v-if="form.is_private">
            <FormField
                v-if="props.gitCredentials.length"
                v-slot="{ attrs }"
                label="Gespeicherter Token"
                :hint="STORED_TOKEN_HELP"
                :error="form.errors.git_credential_id"
            >
                <SelectField
                    v-bind="attrs"
                    class="max-w-xs"
                    :model-value="form.git_credential_id || NO_CREDENTIAL_CHOICE"
                    :options="credentialOptions"
                    @update:model-value="onCredentialChange"
                />
            </FormField>

            <FormField
                v-if="!form.git_credential_id"
                v-slot="{ attrs }"
                label="Token einfügen"
                :hint="TOKEN_HELP"
                :error="form.errors.repository_token"
            >
                <Input
                    v-bind="attrs"
                    v-model="form.repository_token"
                    type="password"
                    :placeholder="TOKEN_PLACEHOLDER"
                    autocomplete="off"
                    @update:model-value="resetProbe"
                />
            </FormField>
        </template>
    </template>

    <template v-else-if="isMirrorMode">
        <FormField
            v-slot="{ attrs }"
            label="Mirror-Quelle"
            :hint="mirrorSourceOptions.length === 0 ? NO_MIRROR_SOURCE : undefined"
            :error="form.errors.mirror_source_id"
        >
            <SelectField
                v-bind="attrs"
                class="max-w-xs"
                :model-value="form.mirror_source_id"
                :options="mirrorSourceOptions"
                :disabled="mirrorSourceOptions.length === 0"
                @update:model-value="
                    (id: string) => {
                        form.mirror_source_id = id;
                        resetProbe();
                    }
                "
            />
        </FormField>

        <FormField v-slot="{ attrs }" label="Name bei der Quelle" :error="form.errors.mirror_name">
            <div class="flex gap-2">
                <Input
                    v-bind="attrs"
                    v-model="form.mirror_name"
                    class="font-mono"
                    autocomplete="off"
                    @update:model-value="resetProbe"
                    @keyup.enter.prevent="probeMirrorSource"
                />
                <Button
                    type="button"
                    variant="outline"
                    :disabled="probingMirror || !form.mirror_source_id || form.mirror_name.trim() === ''"
                    @click="probeMirrorSource"
                >
                    {{ probingMirror ? PROBE_BUTTON_BUSY : PROBE_BUTTON }}
                </Button>
            </div>
        </FormField>
    </template>

    <!-- The probe's answer, for git and mirror alike: reachable or not, and — since the probe
         also reads the manifest to fill the name in — what it found there. -->
    <template v-if="!isPublishMode">
        <Callout
            v-if="probeResult"
            :tone="probeTone(probeResult)"
            :title="probeResult.ok ? probeCopy.reachable : probeCopy.failed"
            :role="probeResult.ok ? 'status' : 'alert'"
        >
            <template v-if="probeResult.ok">
                <p>{{ probeResult.versions.length ? versionsFound(probeResult.versions.length) : probeCopy.noVersions }}</p>
                <!-- A line that asks for action stands out from the versions line. -->
                <p v-if="manifestNote" :class="manifestNote.tone === 'warning' ? 'font-medium' : undefined">{{ manifestNote.text }}</p>
                <!-- The mirror probe never sends a token over a plain-http source (see
                     UpstreamClient::isEncrypted()) — silently, unless this is shown. -->
                <p v-if="probeResult.warning" class="font-medium">{{ probeResult.warning }}</p>
            </template>
            <p v-else-if="probeResult.error">{{ probeResult.error }}</p>
        </Callout>
        <p v-else class="text-xs text-muted-foreground">{{ probeCopy.probeFirst }}</p>
    </template>

    <FormField v-slot="{ attrs }" label="Name" :hint="isGitMode ? NAME_FROM_PROBE : undefined" :error="form.errors.name">
        <Input v-bind="attrs" v-model="form.name" class="font-mono" :placeholder="NAME_PLACEHOLDERS[form.type]" autocomplete="off" />
    </FormField>

    <!-- Publish-based: no repository — the name is the reserved identifier; versions and
         metadata arrive with each upload. -->
    <Callout v-if="isPublishMode" tone="neutral" hide-icon>
        Publish-basiert: Der Name ist der <strong>reservierte Paketname</strong>. Versionen und Metadaten entstehen beim Upload (<code>{{
            uploadCommand(form.type)
        }}</code
        >) — kein Repository nötig.
    </Callout>

    <FormField v-slot="{ attrs }" :label="REGISTRIES_LABEL" :error="form.errors.group_ids">
        <div v-bind="attrs" role="group" class="max-h-40 space-y-2 overflow-y-auto rounded-md border p-3">
            <div v-for="group in props.groups" :key="group.id" class="flex items-center gap-2">
                <Checkbox
                    :id="`group-${group.id}`"
                    :model-value="form.group_ids.includes(group.id)"
                    @update:model-value="(checked) => toggleGroup(group.id, checked === true)"
                />
                <Label :for="`group-${group.id}`" class="font-normal">{{ group.name }}</Label>
            </div>
            <p v-if="props.groups.length === 0" class="text-sm text-muted-foreground">{{ NO_REGISTRIES }}</p>
        </div>
    </FormField>
</template>
