<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { Button, Dialog, FormField, Input } from '@noix-dev/brix-vue';
import { watch } from 'vue';
import { CREATE_COPY } from '../organizations';

/**
 * The create dialog: name and slug, never an operator. The index owns `open`. Every close (Cancel,
 * Escape, the X, a save) resets the values and the errors, so the next opening is empty.
 */
const props = defineProps<{
    open: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const form = useForm({
    name: '',
    slug: '',
});

watch(
    () => props.open,
    (open) => {
        if (!open) {
            form.reset();
            form.clearErrors();
        }
    },
);

function submit() {
    form.post(route('admin.organizations.store'), {
        preserveScroll: true,
        onSuccess: () => emit('update:open', false),
    });
}
</script>

<template>
    <!-- Not dismissable while the POST runs: closing resets the form, and a 422 would land on an empty, closed form. -->
    <Dialog :open="props.open" :title="CREATE_COPY.title" size="md" @update:open="(value: boolean) => !form.processing && emit('update:open', value)">
        <form id="create-organization-form" class="flex flex-col gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" :label="CREATE_COPY.name" :error="form.errors.name">
                <Input v-bind="attrs" v-model="form.name" :placeholder="CREATE_COPY.namePlaceholder" autocomplete="off" />
            </FormField>
            <FormField v-slot="{ attrs }" :label="CREATE_COPY.slug" :error="form.errors.slug">
                <Input v-bind="attrs" v-model="form.slug" :placeholder="CREATE_COPY.slugPlaceholder" autocomplete="off" class="font-mono" />
            </FormField>
        </form>

        <template #footer>
            <Button variant="ghost" type="button" :disabled="form.processing" @click="emit('update:open', false)">{{ CREATE_COPY.cancel }}</Button>
            <Button type="submit" form="create-organization-form" :loading="form.processing">{{ CREATE_COPY.create }}</Button>
        </template>
    </Dialog>
</template>
