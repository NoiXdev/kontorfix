<script setup lang="ts">
import type { InertiaForm } from '@inertiajs/vue3';
import { Checkbox, FormField, Input, SwitchField } from '@noix-dev/brix-vue';
import { computed, inject, watch } from 'vue';
import { webhookEventOptions, webhookFormKey, type WebhookEditFormData, type WebhookEventKey } from './webhookForm';
import { FORM_COPY, REMOVE_SECRET, secretPlaceholder, SIGNATURE_HINT } from './webhooks';

const props = defineProps<{
    mode: 'create' | 'edit';
    // Edit mode only: whether a secret is stored. Never the secret itself.
    hasSecret?: boolean;
}>();

// Provided by Create.vue / Edit.vue (see webhookForm.ts) rather than passed as a prop: this form
// object is meant to be written into (`v-model="form.xxx"`), and an injected value is not subject
// to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(webhookFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via webhookFormKey — see Create.vue / Edit.vue.');
}
const form = injectedForm;
// The edit-only fields exist only when Edit.vue provided the wider form.
const editForm = form as unknown as InertiaForm<WebhookEditFormData>;

const secretLabel = computed(() => (props.mode === 'edit' ? FORM_COPY.secretEdit : FORM_COPY.secretCreate));
const removing = computed(() => props.mode === 'edit' && editForm.remove_secret === true);

// V69: removing the secret clears what was typed; the input is disabled while it is on.
watch(removing, (on) => {
    if (on) {
        form.secret = '';
    }
});

function toggleEvent(value: WebhookEventKey, checked: boolean) {
    if (checked) {
        if (!form.events.includes(value)) {
            form.events = [...form.events, value];
        }
    } else {
        form.events = form.events.filter((e) => e !== value);
    }
}
</script>

<template>
    <FormField v-slot="{ attrs }" :label="FORM_COPY.url" :hint="mode === 'edit' ? FORM_COPY.urlEditHint : undefined" :error="form.errors.url">
        <Input v-bind="attrs" v-model="form.url" :placeholder="FORM_COPY.urlPlaceholder" autocomplete="off" class="font-mono" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="secretLabel" :error="form.errors.secret">
        <Input
            v-bind="attrs"
            v-model="form.secret"
            type="password"
            autocomplete="off"
            :disabled="removing"
            :placeholder="mode === 'edit' ? secretPlaceholder(hasSecret === true) : undefined"
        />
        <p class="mt-1 text-xs text-muted-foreground">
            {{ SIGNATURE_HINT.before }}<span class="font-mono">{{ SIGNATURE_HINT.code }}</span
            >{{ SIGNATURE_HINT.after }}
        </p>
        <SwitchField
            v-if="mode === 'edit' && hasSecret"
            v-model="editForm.remove_secret"
            side="start"
            :label="REMOVE_SECRET.label"
            :description="REMOVE_SECRET.hint"
            class="mt-2"
        />
    </FormField>

    <fieldset class="flex flex-col gap-2">
        <legend class="mb-1 text-sm font-semibold">{{ FORM_COPY.events }}</legend>
        <div class="flex flex-col gap-2">
            <label v-for="option in webhookEventOptions" :key="option.value" class="flex items-center gap-2 text-sm">
                <Checkbox
                    :model-value="form.events.includes(option.value)"
                    @update:model-value="(checked: boolean) => toggleEvent(option.value, checked)"
                />
                {{ option.label }}
            </label>
        </div>
        <p v-if="form.errors.events" role="alert" class="text-sm text-destructive">{{ form.errors.events }}</p>
    </fieldset>

    <FormField v-if="mode === 'edit'" :error="editForm.errors.enabled">
        <SwitchField v-model="editForm.enabled" side="start" :label="FORM_COPY.enabled" :description="FORM_COPY.enabledHint" />
    </FormField>
</template>
