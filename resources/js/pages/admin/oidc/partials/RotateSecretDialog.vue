<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { Button, Dialog, FormField, Input } from '@noix-dev/brix-vue';
import { ref, watch } from 'vue';
import { ROTATE_COPY } from '../oidc';

/**
 * The client secret rotation (V86), in place of `window.prompt`. The index owns `open` and keeps
 * `target` set while the dialog closes. The secret is never shown back and never pre-filled: the
 * input is cleared whenever the dialog closes, and the value is hidden again. An empty submit says
 * so without sending; the server's own refusal is said under the field.
 */
const props = defineProps<{
    open: boolean;
    target: { id: string; name: string } | null;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const secret = ref('');
const revealed = ref(false);
const error = ref<string | null>(null);
const processing = ref(false);

watch(
    () => props.open,
    () => {
        // Cleared on open and on close, so a closed dialog never keeps the value.
        secret.value = '';
        revealed.value = false;
        error.value = null;
    },
);

function onOpen(value: boolean) {
    if (!value && processing.value) {
        return;
    }
    emit('update:open', value);
}

function setSecret(value: string | number | undefined) {
    secret.value = value === undefined ? '' : String(value);
    error.value = null;
}

function submit() {
    const target = props.target;
    if (target === null || processing.value) {
        return;
    }
    if (secret.value.trim() === '') {
        error.value = ROTATE_COPY.empty;
        return;
    }

    router.patch(
        route('admin.oidc.secret', target.id),
        { client_secret: secret.value },
        {
            preserveScroll: true,
            onBefore: () => {
                processing.value = true;
            },
            onError: (errors) => {
                error.value = errors.client_secret ?? ROTATE_COPY.failed;
            },
            onSuccess: () => {
                secret.value = '';
                emit('update:open', false);
            },
            onFinish: () => {
                processing.value = false;
            },
        },
    );
}
</script>

<template>
    <Dialog :open="props.open" :title="ROTATE_COPY.title" size="md" @update:open="onOpen">
        <form id="rotate-oidc-secret-form" class="flex flex-col gap-4" @submit.prevent="submit">
            <p class="font-medium">{{ props.target?.name }}</p>
            <FormField v-slot="{ attrs }" :id="`client_secret_${props.target?.id ?? ''}`" :label="ROTATE_COPY.field" :error="error ?? undefined">
                <div class="flex items-start gap-2">
                    <Input
                        v-bind="attrs"
                        :model-value="secret"
                        :type="revealed ? 'text' : 'password'"
                        autocomplete="off"
                        class="font-mono"
                        @update:model-value="setSecret"
                    />
                    <Button variant="ghost" type="button" @click="revealed = !revealed">
                        {{ revealed ? ROTATE_COPY.hide : ROTATE_COPY.show }}
                    </Button>
                </div>
            </FormField>
            <p class="text-sm text-muted-foreground">{{ ROTATE_COPY.note }}</p>
        </form>

        <template #footer>
            <Button variant="ghost" type="button" :disabled="processing" @click="onOpen(false)">{{ ROTATE_COPY.cancel }}</Button>
            <Button type="submit" form="rotate-oidc-secret-form" :loading="processing">{{ ROTATE_COPY.submit }}</Button>
        </template>
    </Dialog>
</template>
