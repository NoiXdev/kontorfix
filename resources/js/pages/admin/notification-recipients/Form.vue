<script setup lang="ts">
import { type SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { Checkbox, FormField, Input, SwitchField } from '@noix-dev/brix-vue';
import { computed, inject } from 'vue';
import { recipientFormKey } from './recipientForm';
import { FORM_COPY } from './recipients';

// Provided by Create.vue (see recipientForm.ts) rather than passed as a prop: this form
// object is meant to be written into (`v-model="form.xxx"`), and an injected value is not
// subject to Vue's no-mutating-props rule the way a prop would be. Mirrors webhooks/Form.vue.
const injectedForm = inject(recipientFormKey);
if (!injectedForm) {
    throw new Error('Form.vue requires a form to be provided via recipientFormKey — see Create.vue.');
}
const form = injectedForm;

// The checkbox list is driven by the shared NotificationEvent metadata (HandleInertiaRequests),
// not a hardcoded list — a case added to the backend enum shows up here without a frontend edit.
const page = usePage<SharedData>();
const eventOptions = computed(() => page.props.notificationEventMeta ?? []);

function toggleEvent(value: string, checked: boolean) {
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
    <FormField v-slot="{ attrs }" :label="FORM_COPY.email" :error="form.errors.email">
        <Input v-bind="attrs" v-model="form.email" type="email" :placeholder="FORM_COPY.emailPlaceholder" autocomplete="off" class="font-mono" />
    </FormField>

    <FormField v-slot="{ attrs }" :label="FORM_COPY.name" :error="form.errors.name">
        <Input v-bind="attrs" v-model="form.name" autocomplete="off" />
    </FormField>

    <fieldset class="flex flex-col gap-2">
        <legend class="mb-1 text-sm font-semibold">{{ FORM_COPY.events }}</legend>
        <div class="flex flex-col gap-2">
            <label v-for="option in eventOptions" :key="option.value" class="flex items-center gap-2 text-sm">
                <Checkbox
                    :model-value="form.events.includes(option.value)"
                    @update:model-value="(checked: boolean) => toggleEvent(option.value, checked)"
                />
                {{ option.label }}
            </label>
        </div>
        <p v-if="form.errors.events" role="alert" class="text-sm text-destructive">{{ form.errors.events }}</p>
    </fieldset>

    <FormField :error="form.errors.enabled">
        <SwitchField v-model="form.enabled" side="start" :label="FORM_COPY.enabled" />
    </FormField>
</template>
