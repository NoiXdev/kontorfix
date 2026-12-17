<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { Button, Dialog, FormField, Input, SearchSelect } from '@noix-dev/brix-vue';
import { computed, watch } from 'vue';
import { DOMAINS_COPY } from '../domains';

/**
 * The add dialog (V47), operator only. The index owns `open`. Every close resets the form and its
 * errors, so the next opening is empty; a successful save closes it.
 */
const props = defineProps<{
    open: boolean;
    groups: { id: string; name: string }[];
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
}>();

const copy = DOMAINS_COPY.dialog;

const form = useForm({
    group_id: '',
    hostname: '',
});

const groupOptions = computed(() => props.groups.map((g) => ({ value: g.id, label: g.name })));

const groupId = computed({
    get: () => (form.group_id === '' ? null : form.group_id),
    set: (value: string | number | null) => (form.group_id = value === null ? '' : String(value)),
});

// Whatever closes the dialog (Cancel, Escape, the X, a save) leaves it empty for the next time.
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
    form.post(route('admin.domains.store'), {
        preserveScroll: true,
        onSuccess: () => emit('update:open', false),
    });
}
</script>

<template>
    <Dialog :open="props.open" :title="DOMAINS_COPY.add" size="md" @update:open="(value: boolean) => emit('update:open', value)">
        <form id="add-domain-form" class="flex flex-col gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" :label="copy.registry" :error="form.errors.group_id">
                <SearchSelect v-bind="attrs" v-model="groupId" :options="groupOptions" :placeholder="copy.registryPlaceholder" :clearable="false" />
            </FormField>
            <FormField v-slot="{ attrs }" :label="copy.hostname" :error="form.errors.hostname">
                <Input v-bind="attrs" v-model="form.hostname" :placeholder="copy.hostnamePlaceholder" autocomplete="off" class="font-mono" />
            </FormField>
        </form>

        <template #footer>
            <Button variant="ghost" type="button" @click="emit('update:open', false)">{{ copy.cancel }}</Button>
            <Button type="submit" form="add-domain-form" :loading="form.processing">{{ copy.create }}</Button>
        </template>
    </Dialog>
</template>
