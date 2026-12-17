<script setup lang="ts">
import { FormField, Input, SearchSelect, SegmentedChoice, SwitchField } from '@noix-dev/brix-vue';
import { computed, inject } from 'vue';
import { mirrorSourceFormKey } from './mirrorSourceForm';
import { FORM_COPY, tokenPlaceholder, typeLockedReason } from './mirrorSources';

interface OrganizationOption {
    id: string;
    name: string;
}

interface TypeOption {
    value: string;
    label: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    types: TypeOption[];
    mode: 'create' | 'edit';
    // Edit mode only: whether the source has a stored token — enables the "remove token" switch
    // and swaps the placeholder. Never the token itself.
    hasAuth?: boolean;
    // Edit mode only: how many packages use the source; any locks the type.
    packagesCount?: number;
}>();

// Provided by Create.vue / Edit.vue (see mirrorSourceForm.ts) rather than passed as a prop:
// this form object is meant to be written into (`v-model="form.xxx"`), and an injected value
// is not subject to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(mirrorSourceFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via mirrorSourceFormKey — see Create.vue / Edit.vue.');
}
const form = injectedForm;

const typeOptions = computed(() => props.types.map((t) => ({ value: t.value, label: t.label })));
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));

// The organization picker only renders while creating, where it always reads back a plain string.
const organizationModel = computed<string | number | null>({
    get: () => form.organization_id || null,
    set: (value) => (form.organization_id = value === null ? '' : String(value)),
});
const organizationName = computed(() => props.organizations.find((o) => o.id === form.organization_id)?.name ?? null);

const typeLock = computed(() => (props.mode === 'edit' ? typeLockedReason(props.packagesCount ?? 0) : null));
const tokenLabel = computed(() => (props.mode === 'edit' ? FORM_COPY.tokenEdit : FORM_COPY.tokenCreate));
</script>

<template>
    <FormField v-slot="{ attrs }" :label="FORM_COPY.name" :error="form.errors.name">
        <Input v-bind="attrs" v-model="form.name" :placeholder="FORM_COPY.namePlaceholder" autocomplete="off" />
    </FormField>

    <FormField v-if="mode === 'create' && orgOptions.length > 1" v-slot="{ attrs }" :label="FORM_COPY.organization" :error="form.errors.organization_id">
        <SearchSelect v-bind="attrs" v-model="organizationModel" :options="orgOptions" :placeholder="FORM_COPY.choose" :clearable="false" />
    </FormField>
    <div v-else-if="mode === 'edit'" class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ FORM_COPY.organization }}</span>
        <p class="text-sm">
            <span v-if="organizationName !== null" class="font-medium">{{ organizationName }}</span>
            <span class="text-muted-foreground"> · {{ FORM_COPY.organizationFixed }}</span>
        </p>
        <p v-if="form.errors.organization_id" role="alert" class="text-sm text-destructive">{{ form.errors.organization_id }}</p>
    </div>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.type" :hint="typeLock ?? undefined" :error="form.errors.type">
        <SegmentedChoice v-bind="attrs" v-model="form.type" :options="typeOptions" :group-label="FORM_COPY.type" :disabled="typeLock !== null" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.url" :error="form.errors.url">
        <Input v-bind="attrs" v-model="form.url" :placeholder="FORM_COPY.urlPlaceholder" autocomplete="off" class="font-mono" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="tokenLabel" :error="form.errors.auth_token">
        <Input
            v-bind="attrs"
            v-model="form.auth_token"
            type="password"
            :placeholder="tokenPlaceholder(mode, hasAuth === true)"
            autocomplete="off"
            class="font-mono"
        />
        <SwitchField v-if="mode === 'edit' && hasAuth" v-model="form.remove_auth_token" side="start" :label="FORM_COPY.removeToken" class="mt-2" />
    </FormField>
</template>
