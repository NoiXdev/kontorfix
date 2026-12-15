<script setup lang="ts">
import OrgPortalHint from '@/components/kontorfix/OrgPortalHint.vue';
import PackagePicker from '@/components/kontorfix/PackagePicker.vue';
import { useForm } from '@inertiajs/vue3';
import { Button, Dialog, FormField, Input, SearchSelect, SwitchField } from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
import { SHEET_COPY, slugFromName } from './groupSheet';

// Must match `PackagePicker.vue`'s own (correct, wider) local `Pkg` — this component only
// ever receives package objects from `<PackagePicker v-model="selected">` below, and that
// component's search can return Python and Docker packages too. This file never reads
// `.type` (only `.id`, for `form.package_ids`), so a missing member here is never a live
// behaviour bug — strictVModel is what catches the two interfaces having silently drifted
// apart, most recently when Docker joined as a fourth type and this copy was not updated.
interface Pkg {
    id: string;
    name: string;
    type: 'composer' | 'npm' | 'python' | 'docker';
    shared: boolean;
}

interface OrgOption {
    id: string;
    name: string;
    // First segment of every registry URL, so the preview below can name it once the
    // operator has picked an owner.
    slug: string;
    // Whether this organization's customer portal exists at all — see
    // Organization::portal_enabled's docblock. Drives the hint under the "Im Kundenportal
    // anzeigen" switch below once this org is the picked (or default) owner.
    portal_enabled: boolean;
}

const props = withDefaults(
    defineProps<{
        organizations?: OrgOption[];
        // The registry URL form with both slugs left open, from RegistryUrl::template().
        // This sheet substitutes into it — it never assembles a registry URL itself.
        urlTemplate?: string;
        // What "Standard (Betreiber)" (the SearchableSelect's empty option) resolves to on
        // submit — the same organization ScopesToAdministeredOrgs::resolveCreationOrg()
        // picks: the active scope, else the caller's home organization. Needed because that
        // resolution happens server-side and cannot be recomputed from `organizations` alone.
        defaultOrganizationId?: string | null;
        defaultOrganizationPortalEnabled?: boolean;
        // Whether the current caller may open admin.organizations.show — customer/
        // organization management is super-admin only (see EnsureSuperAdmin).
        canManageOrganization?: boolean;
    }>(),
    {
        organizations: () => [],
        urlTemplate: '',
        defaultOrganizationId: null,
        defaultOrganizationPortalEnabled: true,
        canManageOrganization: false,
    },
);

const open = defineModel<boolean>('open', { default: false });

const emit = defineEmits<{
    close: [];
}>();

const form = useForm({
    name: '',
    slug: '',
    public: false,
    portal_enabled: true,
    organization_id: '',
    package_ids: [] as string[],
});

const origin = window.location.origin;

// The organization segment is only known once an owner is picked; "Standard (Betreiber)"
// leaves the choice to the server (active scope, else the user's own organization), so the
// preview names the segment instead of guessing a slug for it.
const orgSlug = computed(() => props.organizations.find((o) => o.id === form.organization_id)?.slug ?? '<organisation>');

const urlPreview = computed(() => origin + props.urlTemplate.replace('{organization}', orgSlug.value).replace('{registry}', form.slug || '…'));

// The owner this registry will actually belong to once submitted: the explicitly picked
// organization, or — for "Standard (Betreiber)" — whatever resolveCreationOrg() resolves to
// server-side (see `defaultOrganizationId`/`defaultOrganizationPortalEnabled` above). Reading
// the picked option from `organizations` rather than trusting the SearchableSelect's own
// state keeps this in one place with `orgSlug` above.
const selectedOrganization = computed(() => props.organizations.find((o) => o.id === form.organization_id));

const ownerPortalEnabled = computed(() =>
    form.organization_id ? (selectedOrganization.value?.portal_enabled ?? true) : props.defaultOrganizationPortalEnabled,
);

const ownerOrganizationId = computed(() => (form.organization_id ? form.organization_id : props.defaultOrganizationId));

const copy = SHEET_COPY;

const organizationOptions = computed(() => [
    { value: '', label: copy.defaultOrganization },
    ...props.organizations.map((o) => ({ value: o.id, label: o.name })),
]);

const selected = ref<Pkg[]>([]);
const slugTouched = ref(false);

watch(
    () => form.name,
    (name) => {
        if (slugTouched.value) {
            return;
        }
        form.slug = slugFromName(name);
    },
);

function onSlugInput() {
    slugTouched.value = true;
}

function resetForm() {
    form.reset();
    form.clearErrors();
    slugTouched.value = false;
    selected.value = [];
}

function submit() {
    form.package_ids = selected.value.map((p) => p.id);
    form.post(route('admin.groups.store'), {
        onSuccess: () => {
            emit('close');
            open.value = false;
            resetForm();
        },
    });
}

function onOpen(value: boolean) {
    if (!value) {
        close();
    }
}

function close() {
    open.value = false;
    emit('close');
    resetForm();
}
</script>

<template>
    <Dialog :open="open" edge="end" size="md" :title="copy.title" @update:open="onOpen">
        <form id="group-sheet-form" class="grid gap-5" @submit.prevent="submit">
            <p class="text-sm text-muted-foreground">{{ copy.lead }}</p>

            <FormField v-slot="{ attrs }" :label="copy.nameLabel" :error="form.errors.name">
                <Input v-bind="attrs" v-model="form.name" :placeholder="copy.namePlaceholder" autocomplete="off" />
            </FormField>

            <FormField v-slot="{ attrs }" :label="copy.slugLabel" :error="form.errors.slug">
                <Input
                    v-bind="attrs"
                    v-model="form.slug"
                    class="font-mono"
                    :placeholder="copy.slugPlaceholder"
                    autocomplete="off"
                    @update:model-value="onSlugInput"
                />
                <p class="mt-2 text-sm text-muted-foreground">
                    {{ copy.reachableAt }} <span class="font-mono break-words">{{ urlPreview }}</span>
                </p>
            </FormField>

            <FormField v-slot="{ attrs }" :label="copy.organizationLabel" :error="form.errors.organization_id">
                <SearchSelect v-bind="attrs" v-model="form.organization_id" :options="organizationOptions" :clearable="false" />
            </FormField>

            <FormField v-slot="{ attrs }" :error="form.errors.public">
                <SwitchField v-bind="attrs" v-model="form.public" side="start" :label="copy.publicLabel" />
            </FormField>

            <FormField v-slot="{ attrs }" :error="form.errors.portal_enabled">
                <SwitchField v-bind="attrs" v-model="form.portal_enabled" side="start" :label="copy.portalLabel" :description="copy.portalHelp" />
            </FormField>

            <!-- Reflects whichever organization the registry will actually belong to: the
                 picked owner, or — for "Standard (Betreiber)" — the server's own resolution. -->
            <OrgPortalHint
                :portal-enabled="ownerPortalEnabled"
                :can-manage-organization="canManageOrganization"
                :organization-id="ownerOrganizationId"
            />

            <!-- No `createGroupId`: the registry does not exist yet, so the picker offers no quick-create (V37). -->
            <!-- The picker is no single control, so the field's label names a group (like AvailableUntilField). -->
            <FormField id="group-packages" :label="copy.packagesLabel" :error="form.errors.package_ids">
                <div
                    role="group"
                    aria-labelledby="group-packages-label"
                    :aria-describedby="form.errors.package_ids ? 'group-packages-error' : undefined"
                >
                    <PackagePicker v-model="selected" />
                </div>
            </FormField>
        </form>

        <template #footer>
            <Button type="button" variant="ghost" @click="close">{{ copy.cancel }}</Button>
            <Button type="submit" form="group-sheet-form" :loading="form.processing">{{ copy.submit }}</Button>
        </template>
    </Dialog>
</template>
