<script setup lang="ts">
import { Button, Callout, Dialog, FormField, Input } from '@noix-dev/brix-vue';
import { nextTick, useId, watch } from 'vue';
import { PROOF_COPY, shouldRefocus } from '../account';

/**
 * Asks for the password before something that cannot be undone (account delete, 2FA disable, setup
 * cancel). The field is never `required`: an empty submit sends `password: ''` and the server routes
 * it to the confirmation screen, which the hint says. The owner sends the request and owns the
 * errors; the dialog only draws them. It stays open while `error` or `refusal` is set. `refusal`
 * is a refusal that is not about the password (the last super-admin) and is drawn as a danger
 * callout above the field.
 */
const props = defineProps<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    cancelLabel?: string;
    busy: boolean;
    error?: string;
    refusal?: string | null;
    refusalTitle?: string;
}>();

const password = defineModel<string>('password', { required: true });

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    (e: 'submit'): void;
}>();

const uid = useId();
const fieldId = `${uid}-password`;
const formId = `${uid}-form`;

// Brix places the focus on open (`initial-focus="first-field"`). After a failed submit the field
// keeps its place in the open dialog, so it is refocused by its id: brix `Input` exposes no focus().
function focusField() {
    void nextTick(() => document.getElementById(fieldId)?.focus());
}

// Keyed on the request ending as well as on the message, so the same refusal twice refocuses twice.
watch(
    () => [props.busy, props.error, props.refusal] as const,
    ([busy, error, refusal], [wasBusy, wasError, wasRefusal]) => {
        if (shouldRefocus({ busy: wasBusy }, { busy, open: props.open, error, refusal })) {
            focusField();
        } else if (props.open && (error !== wasError || refusal !== wasRefusal) && (error || refusal)) {
            // Today's trigger: a changed message outside a request still refocuses.
            focusField();
        }
    },
);
</script>

<template>
    <Dialog :open="props.open" :title="props.title" :description="props.description" size="md" initial-focus="first-field" :persistent="props.busy" @update:open="emit('update:open', $event)">
        <form :id="formId" class="flex flex-col gap-4" @submit.prevent="emit('submit')">
            <Callout v-if="props.refusal" tone="danger" :title="props.refusalTitle" role="alert">{{ props.refusal }}</Callout>
            <FormField :id="fieldId" :label="PROOF_COPY.label" :error="props.error" :hint="PROOF_COPY.hint">
                <template #default="{ attrs }">
                    <Input
                        v-bind="attrs"
                        v-model="password"
                        type="password"
                        autocomplete="current-password"
                        :placeholder="PROOF_COPY.placeholder"
                    />
                </template>
            </FormField>
        </form>
        <template #footer>
            <Button type="button" variant="secondary" :disabled="props.busy" @click="emit('update:open', false)">{{
                props.cancelLabel ?? PROOF_COPY.cancel
            }}</Button>
            <Button type="submit" variant="destructive" :form="formId" :loading="props.busy">{{ props.confirmLabel }}</Button>
        </template>
    </Dialog>
</template>
