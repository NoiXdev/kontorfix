<script setup lang="ts">
import SharedBadge from '@/components/kontorfix/SharedBadge.vue';
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import { describeProbeFailure } from '@/pages/admin/packages/packageForm';
import { Button, Callout, Chip, ChipGroup, FormField, Input, SearchField, SegmentedChoice, Spinner } from '@noix-dev/brix-vue';
import { computed, onUnmounted, ref, watch } from 'vue';
import { PICKER_COPY, searchLimitHint, withoutPicked } from './packagePicker';

type PackageType = 'composer' | 'npm' | 'python' | 'docker';

interface Pkg {
    id: string;
    name: string;
    type: PackageType;
    // Marked by App\Http\Controllers\Admin\PackageSearchController. A shared package is
    // owned by the operator organization and may be assigned to any registry — assigning
    // one hands a customer something other tenants receive too, so it is marked wherever it
    // is offered or selected rather than only in the package directory.
    shared: boolean;
}

const selected = defineModel<Pkg[]>({ default: () => [] });

// When set, a persistent "Neu anlegen" button is shown (not only when a search yields no
// results) — used on the registry package tab for an obvious quick-add.
//
// createGroupId is the registry the quick-add belongs to. A package created with no registry
// belongs to no organization, which makes it invisible in every listing (they all join through
// `groups`) and attachable by any tenant that still holds its id, so the server refuses one
// (422 on `group_ids`). Without a createGroupId the picker therefore offers no quick-create at
// all: in the create sheet the registry does not exist yet, and the panel could only fail (V37).
const props = withDefaults(defineProps<{ createButton?: boolean; createGroupId?: string }>(), {
    createButton: false,
    createGroupId: undefined,
});

const emit = defineEmits<{
    /** A package was quick-created and attached to `createGroupId` in the same request. */
    (e: 'created', pkg: Pkg): void;
}>();

const copy = PICKER_COPY;

const query = ref('');
const failed = ref(false);
// What the server returned for the current query, before the picks are taken out: the
// cut-off hint counts the server's page, not what is left of it.
const hits = ref<Pkg[]>([]);
const results = computed(() => withoutPicked(hits.value, selected.value));
const limitHint = computed(() => searchLimitHint(hits.value.length));
const loading = ref(false);
let requestToken = 0;

const canCreate = computed(() => props.createGroupId !== undefined && props.createGroupId !== '');

const creating = ref(false);
const createForm = ref<{ name: string; type: PackageType; repository_url: string; repository_token: string }>({
    name: '',
    type: 'composer',
    repository_url: '',
    repository_token: '',
});

// Publish-based types (npm, python, docker) have no git repository to probe, just a name.
const { isPublishBased, meta } = useRegistryTypes();
const isPublishType = computed(() => isPublishBased(createForm.value.type));
const createErrors = ref<Record<string, string>>({});
const createSubmitting = ref(false);
// The enum-driven type list (PackageType::metadata(), shared via `registryTypeMeta`) — not a
// hardcoded array. A hardcoded `['composer', 'npm', 'python']` here is exactly what left Docker
// repositories uncreatable through this quick-add for as long as it existed: PackageType's own
// docblock promises that adding a type means editing that enum, not chasing every hardcoded
// copy of its case list across the admin UI.
const createTypeOptions = computed(() => meta.value.map((m) => ({ value: m.value, label: m.label })));
// A `group_ids` refusal has no field of its own here, so it shows as the general error.
const generalError = computed(() => createErrors.value.general ?? createErrors.value.group_ids);

// Probe-first: the repository is checked and its metadata previewed before creation.
interface ProbeResult {
    ok: boolean;
    error?: string;
    name?: string | null;
    description?: string | null;
    default_branch?: string | null;
    versions: string[];
}
const probing = ref(false);
const probeResult = ref<ProbeResult | null>(null);

// A blank query empties the list at once and drops any answer still on its way.
watch(query, (value) => {
    if (value.trim() === '') {
        requestToken++;
        hits.value = [];
        loading.value = false;
        failed.value = false;
    }
});

async function search(value: string) {
    if (value.trim() === '') {
        return;
    }
    const token = ++requestToken;
    loading.value = true;
    failed.value = false;

    try {
        const response = await fetch(route('admin.package-search', { q: value }), {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        });

        if (token !== requestToken) {
            return;
        }

        if (!response.ok) {
            failed.value = true;
            hits.value = [];
            return;
        }

        const data: Pkg[] = await response.json();
        if (token === requestToken) {
            hits.value = data;
        }
    } catch {
        if (token === requestToken) {
            failed.value = true;
            hits.value = [];
        }
    } finally {
        if (token === requestToken) {
            loading.value = false;
        }
    }
}

function addPackage(pkg: Pkg) {
    selected.value = [...selected.value, pkg];
    query.value = '';
}

function removePackage(id: string) {
    selected.value = selected.value.filter((p) => p.id !== id);
}

function startCreate() {
    if (!canCreate.value) {
        return;
    }
    createForm.value = { name: '', type: 'composer', repository_url: '', repository_token: '' };
    createErrors.value = {};
    probeResult.value = null;
    creating.value = true;
}

function cancelCreate() {
    creating.value = false;
    createErrors.value = {};
    probeResult.value = null;
}

// Any edit to type/url/token invalidates a previous probe — the metadata no longer applies.
function resetProbe() {
    probeResult.value = null;
}

function chooseType(value: string) {
    createForm.value.type = value as PackageType;
    resetProbe();
}

async function probeRepository() {
    if (probing.value || createForm.value.repository_url.trim() === '') {
        return;
    }
    probing.value = true;
    createErrors.value = {};
    probeResult.value = null;

    try {
        const response = await fetch(route('admin.packages.probe'), {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                type: createForm.value.type,
                repository_url: createForm.value.repository_url,
                repository_token: createForm.value.repository_token,
            }),
        });

        if (!response.ok) {
            await showProbeFailure(response);
            return;
        }

        const result: ProbeResult = await response.json();
        probeResult.value = result;

        // Adopt the discovered package name; fall back to the current search term.
        if (result.ok && result.name) {
            createForm.value.name = result.name;
        } else if (createForm.value.name.trim() === '') {
            createForm.value.name = query.value.trim();
        }
    } catch {
        // No response at all (offline, DNS, aborted): the one case a retry can fix.
        await showProbeFailure(null);
    } finally {
        probing.value = false;
    }
}

// Shared with the admin create mask (Form.vue), which posts to the same endpoint: a 422 lands
// on its field, everything else in the general error, and only a genuinely transient failure
// suggests trying again.
async function showProbeFailure(response: Response | null) {
    const failure = await describeProbeFailure(response);
    createErrors.value = Object.keys(failure.errors).length > 0 ? failure.errors : { general: failure.message };
}

// Laravel expects the decrypted CSRF token as an X-XSRF-TOKEN header (analogous to what
// Inertia's axios sends automatically).
function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

const canConfirmCreate = computed(() => createForm.value.name.trim() !== '' && (isPublishType.value || probeResult.value?.ok === true));

async function createPackage() {
    // Same probe-first gate as the disabled button, enforced here so Enter can't bypass it:
    // git-sourced types (Composer) require a successful probe before creation.
    if (createSubmitting.value || !canCreate.value || !canConfirmCreate.value) {
        return;
    }
    createSubmitting.value = true;
    createErrors.value = {};

    try {
        const response = await fetch(route('admin.packages.store'), {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            credentials: 'same-origin',
            body: JSON.stringify({ ...createForm.value, group_ids: [props.createGroupId] }),
        });

        if (response.status === 422) {
            const body = await response.json();
            const errors: Record<string, string> = {};
            for (const [key, messages] of Object.entries((body.errors ?? {}) as Record<string, string[]>)) {
                errors[key] = Array.isArray(messages) ? messages[0] : String(messages);
            }
            createErrors.value = errors;
            return;
        }

        if (!response.ok) {
            createErrors.value = { general: copy.createFailed };
            return;
        }

        const pkg: Pkg = await response.json();
        selected.value = [...selected.value, pkg];
        creating.value = false;
        probeResult.value = null;
        query.value = '';
        emit('created', pkg);
    } catch {
        createErrors.value = { general: copy.createFailed };
    } finally {
        createSubmitting.value = false;
    }
}

onUnmounted(() => {
    // Drops an answer still on its way: it has no list to land in any more.
    requestToken++;
});
</script>

<template>
    <div class="space-y-3">
        <div class="flex items-center gap-2">
            <SearchField
                v-model="query"
                :label="copy.searchLabel"
                :placeholder="copy.searchPlaceholder"
                :debounce="200"
                autocomplete="off"
                class="flex-1"
                @search="search"
            />
            <Button v-if="createButton && canCreate && !creating" type="button" variant="outline" size="sm" @click="startCreate">
                {{ copy.createButton }}
            </Button>
        </div>

        <div v-if="query.trim() !== '' && !creating" class="rounded-md border border-border" :aria-busy="loading">
            <ul v-if="results.length > 0">
                <li v-for="pkg in results" :key="pkg.id" class="border-b border-border last:border-0">
                    <button
                        type="button"
                        class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                        @click="addPackage(pkg)"
                    >
                        <TypeBadge :type="pkg.type" />
                        <span class="font-mono break-words">{{ pkg.name }}</span>
                        <SharedBadge v-if="pkg.shared" />
                    </button>
                </li>
            </ul>

            <div v-if="loading" class="flex items-center gap-2 px-3 py-2">
                <Spinner size="sm" />
            </div>
            <p v-else-if="failed" class="px-3 py-2 text-sm text-destructive">{{ copy.searchFailed }}</p>
            <template v-else>
                <p v-if="limitHint" class="px-3 py-2 text-xs text-muted-foreground">{{ limitHint }}</p>
                <div v-if="results.length === 0" class="flex items-center justify-between gap-2 px-3 py-2">
                    <p class="text-sm text-muted-foreground">{{ copy.noHits }}</p>
                    <Button v-if="canCreate" type="button" variant="link" size="sm" @click="startCreate">{{ copy.createLink }}</Button>
                </div>
            </template>
        </div>

        <div v-if="creating && canCreate" class="space-y-3 rounded-md border border-border p-3">
            <p class="text-xs text-muted-foreground">{{ isPublishType ? copy.publishHelp : copy.gitHelp }}</p>

            <FormField :label="copy.typeLabel" :error="createErrors.type">
                <template #default="{ attrs }">
                    <SegmentedChoice
                        v-bind="attrs"
                        :model-value="createForm.type"
                        :options="createTypeOptions"
                        :group-label="copy.typeLabel"
                        @update:model-value="chooseType"
                    />
                </template>
            </FormField>

            <!-- Publish-based (npm/Python/Docker): no git repository, just the reserved name. -->
            <FormField v-if="isPublishType" :label="copy.nameLabel" :error="createErrors.name">
                <template #default="{ attrs }">
                    <Input
                        v-bind="attrs"
                        v-model="createForm.name"
                        type="text"
                        :placeholder="copy.publishNamePlaceholder(createForm.type)"
                        autocomplete="off"
                        class="font-mono"
                    />
                </template>
                <template #note>
                    <p class="text-xs text-muted-foreground">
                        {{ copy.publishNoteBefore }}<strong>{{ copy.publishNoteEmphasis }}</strong
                        >{{ copy.publishNoteMiddle }}<code>{{ copy.publishCommand(createForm.type) }}</code
                        >{{ copy.publishNoteAfter }}
                    </p>
                </template>
            </FormField>

            <template v-else>
                <FormField :label="copy.repositoryUrlLabel" :error="createErrors.repository_url">
                    <template #default="{ attrs }">
                        <div class="flex gap-2">
                            <Input
                                v-bind="attrs"
                                v-model="createForm.repository_url"
                                type="text"
                                :placeholder="copy.repositoryUrlPlaceholder"
                                autocomplete="off"
                                class="font-mono"
                                @update:model-value="resetProbe"
                                @keyup.enter="probeRepository"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                :loading="probing"
                                :disabled="createForm.repository_url.trim() === ''"
                                @click="probeRepository"
                            >
                                {{ probing ? copy.probeBusy : copy.probe }}
                            </Button>
                        </div>
                    </template>
                </FormField>

                <FormField :label="copy.tokenLabel" :hint="copy.tokenHelp">
                    <template #default="{ attrs }">
                        <Input
                            v-bind="attrs"
                            v-model="createForm.repository_token"
                            type="password"
                            :placeholder="copy.tokenPlaceholder"
                            autocomplete="off"
                            class="font-mono"
                            @update:model-value="resetProbe"
                        />
                    </template>
                </FormField>

                <!-- Probe failed to reach / read the repo -->
                <Callout v-if="probeResult && !probeResult.ok" tone="danger">
                    {{ probeResult.error ?? copy.probeUnreadable }}
                </Callout>

                <!-- Probe succeeded: preview discovered metadata before confirming -->
                <Callout v-if="probeResult && probeResult.ok" tone="success" :title="copy.probeReachable">
                    <div class="mt-2 space-y-3">
                        <FormField :label="copy.probedNameLabel(Boolean(probeResult.name))" :error="createErrors.name">
                            <template #default="{ attrs }">
                                <Input
                                    v-bind="attrs"
                                    v-model="createForm.name"
                                    type="text"
                                    :placeholder="copy.probedNamePlaceholder"
                                    autocomplete="off"
                                    class="font-mono"
                                />
                            </template>
                        </FormField>

                        <p v-if="probeResult.description" class="text-sm text-muted-foreground">{{ probeResult.description }}</p>

                        <p v-if="probeResult.versions.length > 0" class="text-xs text-muted-foreground">
                            {{ copy.versions(probeResult.versions) }}
                        </p>
                        <p v-else class="text-xs text-muted-foreground">{{ copy.noTags }}</p>
                    </div>
                </Callout>
            </template>

            <Callout v-if="generalError" tone="danger" role="alert">{{ generalError }}</Callout>

            <div class="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" @click="cancelCreate">{{ copy.cancel }}</Button>
                <Button type="button" size="sm" :loading="createSubmitting" :disabled="!canConfirmCreate" @click="createPackage">
                    {{ copy.confirmCreate }}
                </Button>
            </div>
        </div>

        <ChipGroup v-if="selected.length > 0" :label="copy.picksLabel">
            <!-- brix Chip takes its label as a string; the type and the shared marker ride in its
                 leading slot so every chip stays a direct child of the group (focus hand-off). -->
            <Chip
                v-for="pkg in selected"
                :key="pkg.id"
                kind="removable"
                :label="pkg.name"
                :remove-label="copy.remove(pkg.name)"
                class="[&_[data-slot=chip-label]]:font-mono"
                @remove="removePackage(pkg.id)"
            >
                <template #icon>
                    <span class="inline-flex items-center gap-1">
                        <TypeBadge :type="pkg.type" />
                        <SharedBadge v-if="pkg.shared" />
                    </span>
                </template>
            </Chip>
        </ChipGroup>
        <p v-else class="text-sm text-muted-foreground">{{ copy.nothingPicked }}</p>
    </div>
</template>
