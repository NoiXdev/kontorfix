<script setup lang="ts">
import { Checkbox, FormField, Input, Label, SearchSelect, SelectField, SwitchField } from '@noix-dev/brix-vue';
import { computed, inject } from 'vue';
import { FORM_COPY } from './gitCredentials';
import { gitCredentialFormKey } from './gitCredentialForm';

interface OrganizationOption {
    id: string;
    name: string;
    is_operator: boolean;
}

interface ShareTargetOption {
    id: string;
    name: string;
}

interface ProviderOption {
    value: string;
    label: string;
    default_host: string | null;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    // Only ever non-empty when the currently targeted organization (see targetIsOperator
    // below) actually is the operator organization — see GitCredentialController.
    shareableOrganizations: ShareTargetOption[];
    providers: ProviderOption[];
    mode: 'create' | 'edit';
}>();

// Provided by Create.vue / Edit.vue (see gitCredentialForm.ts) rather than passed as a prop:
// this form object is meant to be written into (`v-model="form.xxx"`), and an injected value
// is not subject to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(gitCredentialFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via gitCredentialFormKey — see Create.vue / Edit.vue.');
}
const form = injectedForm;

const providerOptions = computed(() => props.providers.map((p) => ({ value: p.value, label: p.label })));
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

// A credential's token is only ever sent to this host. Known providers prefill it;
// self-hosted ("generic") installations must name their host explicitly.
const defaultHost = computed(() => props.providers.find((p) => p.value === form.provider)?.default_host ?? null);
const hostPlaceholder = computed(() => defaultHost.value ?? FORM_COPY.hostPlaceholderGeneric);

// The organization picker only renders while creating (never editing, where the credential's
// organization is fixed and the field isn't shown).
const organizationModel = computed<string | number | null>({
    get: () => form.organization_id || null,
    set: (value) => (form.organization_id = value === null ? '' : String(value)),
});

// Sharing only ever applies to an operator-owned credential. `form.organization_id` names
// the targeted organization in both modes: it changes live while creating (the picker
// above), and is fixed to the credential's own organization while editing.
const targetIsOperator = computed(() => props.organizations.find((o) => o.id === form.organization_id)?.is_operator ?? false);

// Sharing to the organization that already owns the credential grants nothing (it can
// already use its own token) — filtered out so the list only ever offers organizations
// the toggle would actually change something for.
const shareTargets = computed(() => props.shareableOrganizations.filter((o) => o.id !== form.organization_id));

// `shared_organization_ids.*` is not a key of the form's data, so the errors are read through a wider type.
const shareErrors = computed(() => {
    const errors = form.errors as Record<string, string | undefined>;

    return Object.entries(errors)
        .filter(([key]) => key === 'shared_organization_ids' || key.startsWith('shared_organization_ids.'))
        .map(([, message]) => message)
        .filter((message): message is string => message !== undefined);
});

function toggleShare(organizationId: string, checked: boolean) {
    form.shared_organization_ids = checked
        ? [...form.shared_organization_ids, organizationId]
        : form.shared_organization_ids.filter((id) => id !== organizationId);
}
</script>

<template>
    <FormField v-slot="{ attrs }" :label="FORM_COPY.name" :error="form.errors.name">
        <Input v-bind="attrs" v-model="form.name" :placeholder="FORM_COPY.namePlaceholder" autocomplete="off" />
    </FormField>

    <FormField v-if="mode === 'create' && orgOptions.length > 1" v-slot="{ attrs }" :label="FORM_COPY.organization" :error="form.errors.organization_id">
        <SearchSelect v-bind="attrs" v-model="organizationModel" :options="orgOptions" :placeholder="FORM_COPY.choose" :clearable="false" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.provider" :error="form.errors.provider">
        <SelectField v-bind="attrs" v-model="form.provider" :options="providerOptions" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.host" :hint="FORM_COPY.hostHint" :error="form.errors.host">
        <Input v-bind="attrs" v-model="form.host" :placeholder="hostPlaceholder" autocomplete="off" class="font-mono" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.username" optional :error="form.errors.username">
        <Input v-bind="attrs" v-model="form.username" :placeholder="FORM_COPY.usernamePlaceholder" autocomplete="off" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="`${FORM_COPY.token}${mode === 'edit' ? FORM_COPY.tokenKeepSuffix : ''}`" :error="form.errors.token">
        <Input v-bind="attrs" v-model="form.token" type="password" :placeholder="FORM_COPY.tokenPlaceholder" autocomplete="off" class="font-mono" />
    </FormField>

    <!-- Sharing only ever applies to a credential owned by the operator organization —
         a customer's own token cannot be shared with other customers at all. -->
    <div v-if="targetIsOperator" class="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <FormField :error="form.errors.is_global">
            <SwitchField v-model="form.is_global" side="start" :label="FORM_COPY.global" :description="FORM_COPY.globalHint" />
        </FormField>

        <fieldset v-if="!form.is_global" class="flex flex-col gap-2">
            <legend class="mb-2 text-sm font-semibold">{{ FORM_COPY.sharedWith }}</legend>
            <div class="max-h-40 space-y-2 overflow-y-auto rounded-md border border-border p-3">
                <div v-for="org in shareTargets" :key="org.id" class="flex items-center gap-2">
                    <Checkbox
                        :id="`share-${org.id}`"
                        :model-value="form.shared_organization_ids.includes(org.id)"
                        @update:model-value="(checked) => toggleShare(org.id, checked === true)"
                    />
                    <Label :for="`share-${org.id}`" class="font-normal">{{ org.name }}</Label>
                </div>
                <p v-if="shareTargets.length === 0" class="text-sm text-muted-foreground">{{ FORM_COPY.noOthers }}</p>
            </div>
            <p v-for="message in shareErrors" :key="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
        </fieldset>
    </div>
</template>
