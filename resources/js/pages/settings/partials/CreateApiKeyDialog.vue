<script setup lang="ts">
import { createRevealHandoff, revealHandoffKey } from '@/pages/admin/webhooks/revealHandoff';
import { useForm } from '@inertiajs/vue3';
import { Button, Callout, Dialog, FormField, Input, SegmentedChoice } from '@noix-dev/brix-vue';
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { inject, onBeforeUnmount, ref, watch } from 'vue';
import { API_KEYS_COPY, keyExpiry, type KeyPermission } from '../access';

/**
 * The key form. With a ceiling (`maxExpiresOn`, the server's last allowed day) the date is
 * required, bounded and pre-filled each time the dialog opens; the server's own message about
 * the ceiling shows on the field as it comes. A 403 or a lost connection says so in the dialog,
 * which stays open with the typed values. A success empties the whole form.
 */
const props = defineProps<{
    open: boolean;
    maxTtlDays: number;
    maxExpiresOn: string | null;
    minExpiresOn: string;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const COPY = API_KEYS_COPY.dialog;

const form = useForm<{ name: string; permission: KeyPermission; expires_at: string }>({
    name: '',
    permission: 'read',
    expires_at: '',
});

const createError = ref<string | null>(null);
const expiry = ref(keyExpiry(props.maxTtlDays, props.maxExpiresOn, props.minExpiresOn));

function reset() {
    form.reset();
    form.clearErrors();
    createError.value = null;
}

// Each opening starts clean and takes the server's earliest day again.
watch(
    () => props.open,
    (open) => {
        if (open) {
            reset();
            expiry.value = keyExpiry(props.maxTtlDays, props.maxExpiresOn, props.minExpiresOn);
            form.expires_at = expiry.value.preset;
        }
    },
);

function setPermission(value: string) {
    form.permission = value === 'write' ? 'write' : 'read';
}

function setName(value: string | number | undefined) {
    form.name = value === undefined ? '' : String(value);
}

// The page shows the new secret once this dialog is gone, so its return focus must not win.
const handoff = inject(revealHandoffKey, null) ?? createRevealHandoff(() => undefined);
onBeforeUnmount(() => handoff.release());

function close() {
    if (!form.processing) {
        emit('update:open', false);
    }
}

function submit() {
    createError.value = null;
    handoff.hold();

    form.transform((d) => ({ name: d.name, permission: d.permission, expires_at: d.expires_at || null })).post(route('api-keys.store'), {
        preserveScroll: true,
        onSuccess: () => {
            emit('update:open', false);
            reset();
        },
        onHttpException: () => {
            createError.value = API_KEYS_COPY.createFailed;
            return false;
        },
        onNetworkError: () => {
            createError.value = API_KEYS_COPY.createFailed;
            return false;
        },
    });
}
</script>

<template>
    <Dialog
        :open="props.open"
        :title="COPY.title"
        :description="COPY.description"
        size="md"
        initial-focus="first-field"
        :persistent="form.processing"
        @close-auto-focus="handoff.release"
        @update:open="(value: boolean) => (value ? emit('update:open', true) : close())"
    >
        <form id="create-api-key-form" class="flex flex-col gap-4" @submit.prevent="submit">
            <Callout v-if="createError !== null" tone="danger" role="alert">{{ createError }}</Callout>

            <FormField v-slot="{ attrs }" id="api_key_name" :label="COPY.name" :error="form.errors.name">
                <Input
                    v-bind="attrs"
                    :model-value="form.name"
                    :placeholder="COPY.namePlaceholder"
                    autocomplete="off"
                    class="font-mono"
                    @update:model-value="setName"
                />
            </FormField>

            <FormField v-slot="{ attrs }" :label="COPY.permission" :error="form.errors.permission">
                <SegmentedChoice
                    v-bind="attrs"
                    :model-value="form.permission"
                    :options="API_KEYS_COPY.permissionChoices"
                    :group-label="COPY.permission"
                    @update:model-value="setPermission"
                />
            </FormField>

            <FormField
                v-slot="{ attrs }"
                id="api_key_expires_at"
                :label="COPY.expires"
                :required="expiry.required"
                :error="form.errors.expires_at"
                :hint="expiry.hint"
            >
                <DatePicker v-bind="attrs" v-model="form.expires_at" :min="expiry.min" :max="expiry.max" />
            </FormField>
        </form>

        <template #footer>
            <Button type="button" variant="ghost" :disabled="form.processing" @click="close">{{ COPY.cancel }}</Button>
            <Button type="submit" form="create-api-key-form" :loading="form.processing">{{ COPY.submit }}</Button>
        </template>
    </Dialog>
</template>
