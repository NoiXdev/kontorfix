<script setup lang="ts">
import { abilityChoices, TOKEN_EXPIRY_CHOICES, type TokenExpiryChoice } from '@/pages/portal/portalTokens';
import { FormField, Input, SearchSelect, SegmentedChoice, SelectField } from '@noix-dev/brix-vue';
import { computed, inject, watch } from 'vue';
import { FORM_COPY, groupHint, groupOptionsFor } from './tokens';
import { tokenFormKey } from './tokenForm';

interface OrganizationOption {
    id: string;
    name: string;
}

interface GroupOption {
    id: string;
    name: string;
    organization_id: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    groups: GroupOption[];
}>();

// The expiry lives beside the form (V58): „Nie“ posts exactly the payload it always did, so the
// parent owns it and Create.vue adds `expires_at` on submit.
const expiry = defineModel<TokenExpiryChoice>('expiry', { required: true });

// Provided by Create.vue (see tokenForm.ts) rather than passed as a prop: this form object is
// meant to be written into (`v-model="form.xxx"`), and an injected value is not subject to
// Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(tokenFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via tokenFormKey — see Create.vue.');
}
const form = injectedForm;

const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));
// A registry can only be chosen once the organization is: without one only „Alle Registries“ is offered.
const groupChoices = computed(() => [
    { value: '', label: FORM_COPY.allGroups },
    ...(form.organization_id === '' ? [] : groupOptionsFor(props.groups, form.organization_id)),
]);
const organizationName = computed(() => props.organizations.find((o) => o.id === form.organization_id)?.name ?? null);
const abilityOptions = abilityChoices(true);

// `expires_at` is not a key of the form's data, so its server error is read through a wider type.
const expiresError = computed(() => (form.errors as Record<string, string | undefined>).expires_at);

const organizationModel = computed<string | number | null>({
    get: () => form.organization_id || null,
    set: (value) => (form.organization_id = value === null ? '' : String(value)),
});

const groupModel = computed<string | number | null>({
    get: () => form.group_id,
    set: (value) => (form.group_id = value === null ? '' : String(value)),
});

watch(
    () => form.organization_id,
    () => {
        form.group_id = '';
    },
);
</script>

<template>
    <FormField v-slot="{ attrs }" :label="FORM_COPY.name" :error="form.errors.name">
        <Input v-bind="attrs" v-model="form.name" :placeholder="FORM_COPY.namePlaceholder" autocomplete="off" class="font-mono" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.organization" :error="form.errors.organization_id">
        <SearchSelect v-bind="attrs" v-model="organizationModel" :options="orgOptions" :placeholder="FORM_COPY.choose" :clearable="false" />
    </FormField>

    <FormField
        v-slot="{ attrs }"
        :label="FORM_COPY.group"
        :hint="groupHint(organizationName) ?? undefined"
        :error="form.errors.group_id"
    >
        <SearchSelect v-bind="attrs" v-model="groupModel" :options="groupChoices" :clearable="false" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.ability" :error="form.errors.ability">
        <SegmentedChoice v-bind="attrs" v-model="form.ability" :options="abilityOptions" :group-label="FORM_COPY.ability" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.expires" :hint="FORM_COPY.expiresHint" :error="expiresError" class="max-w-60">
        <SelectField v-bind="attrs" v-model="expiry" :options="TOKEN_EXPIRY_CHOICES" />
    </FormField>
</template>
