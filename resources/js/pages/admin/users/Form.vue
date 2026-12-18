<script setup lang="ts">
import { ROLE_OPTIONS } from '@/lib/roles';
import { Card, CardContent, FormField, Input, RadioGroup, SearchSelect, SelectField, SwitchField } from '@noix-dev/brix-vue';
import { computed, inject } from 'vue';
import { accessModeChange, FORM_COPY } from './users';
import { userFormKey } from './userForm';

interface OrganizationOption {
    id: string;
    name: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    mode: 'create' | 'edit';
}>();

// Provided by Create.vue / Edit.vue (see userForm.ts) rather than passed as a prop: this form
// object is meant to be written into (`v-model="form.name"`), and an injected value is not
// subject to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(userFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via userFormKey — see Create.vue / Edit.vue.');
}
const form = injectedForm;
const errors = computed(() => form.errors as Record<string, string | undefined>);

const copy = FORM_COPY;
const orgOptions = computed(() => props.organizations.map((o) => ({ value: o.id, label: o.name })));
const organizationId = computed<string | null>({
    get: () => form.organization_id || null,
    set: (value) => {
        form.organization_id = value ?? '';
    },
});

// --- Create-only: invite vs. set-password-directly ---
const accessMode = defineModel<'invite' | 'password'>('accessMode', { default: 'invite' });
const accessOptions = [
    { value: 'invite', label: copy.invite, description: copy.inviteHint },
    { value: 'password', label: copy.setPassword },
];

function setAccessMode(next: string) {
    accessMode.value = accessModeChange(next, form);
}
</script>

<template>
    <Card>
        <CardContent class="flex flex-col gap-4">
            <FormField v-slot="{ attrs }" :label="copy.name" :error="form.errors.name">
                <Input v-bind="attrs" v-model="form.name" :placeholder="copy.namePlaceholder" autocomplete="off" />
            </FormField>

            <FormField v-slot="{ attrs }" :label="copy.email" :hint="mode === 'edit' ? copy.emailHint : undefined" :error="form.errors.email">
                <Input v-bind="attrs" v-model="form.email" type="email" :placeholder="copy.emailPlaceholder" autocomplete="off" />
            </FormField>

            <FormField
                v-slot="{ attrs }"
                :label="mode === 'create' ? copy.organizationCreate : copy.organizationEdit"
                :error="form.errors.organization_id"
            >
                <SearchSelect v-bind="attrs" v-model="organizationId" :options="orgOptions" :placeholder="copy.organizationPlaceholder" />
            </FormField>

            <FormField
                v-slot="{ attrs }"
                :label="copy.role"
                :hint="copy.roleHint"
                :error="form.errors.role ?? (mode === 'edit' ? errors.user : undefined)"
            >
                <SelectField v-bind="attrs" v-model="form.role" :options="ROLE_OPTIONS" />
            </FormField>

            <FormField :error="form.errors.is_super_admin">
                <SwitchField v-model="form.is_super_admin" side="start" :label="copy.superAdmin" :description="copy.superAdminHint" />
            </FormField>

            <template v-if="mode === 'create'">
                <FormField v-slot="{ attrs }" :label="copy.access">
                    <RadioGroup
                        v-bind="attrs"
                        :model-value="accessMode"
                        :options="accessOptions"
                        :group-label="copy.access"
                        @update:model-value="setAccessMode"
                    />
                </FormField>

                <FormField v-if="accessMode === 'password'" v-slot="{ attrs }" :label="copy.password" :error="form.errors.password">
                    <Input v-bind="attrs" v-model="form.password" type="password" autocomplete="new-password" />
                </FormField>
            </template>
        </CardContent>
    </Card>
</template>
