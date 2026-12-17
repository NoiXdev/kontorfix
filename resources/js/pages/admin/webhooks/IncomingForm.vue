<script setup lang="ts">
import { FormField, Input, SegmentedChoice } from '@noix-dev/brix-vue';
import { inject } from 'vue';
import { incomingWebhookFormKey, incomingWebhookProviderOptions } from './webhookForm';
import { INCOMING_FORM_COPY } from './webhooks';

// Provided by IncomingCreate.vue (see webhookForm.ts) rather than passed as a prop: this
// form object is meant to be written into (`v-model="form.xxx"`), and an injected value is
// not subject to Vue's no-mutating-props rule the way a prop would be.
const injectedForm = inject(incomingWebhookFormKey);
if (!injectedForm) {
    throw new Error('IncomingForm.vue requires a form to be provided via incomingWebhookFormKey — see IncomingCreate.vue.');
}
const form = injectedForm;
</script>

<template>
    <FormField v-slot="{ attrs }" :label="INCOMING_FORM_COPY.name" :error="form.errors.name">
        <Input v-bind="attrs" v-model="form.name" :placeholder="INCOMING_FORM_COPY.namePlaceholder" autocomplete="off" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="INCOMING_FORM_COPY.provider" :hint="INCOMING_FORM_COPY.note" :error="form.errors.provider">
        <SegmentedChoice
            v-bind="attrs"
            v-model="form.provider"
            :options="incomingWebhookProviderOptions"
            :group-label="INCOMING_FORM_COPY.provider"
        />
    </FormField>
</template>
