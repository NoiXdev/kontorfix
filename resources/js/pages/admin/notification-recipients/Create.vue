<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, Callout, PageHeader } from '@noix-dev/brix-vue';
import { computed, provide } from 'vue';
import Form from './Form.vue';
import { recipientFormKey, type RecipientFormData } from './recipientForm';
import { FORM_COPY, recipientTargetNote } from './recipients';

const props = defineProps<{
    // Where the recipient lands: the organization picked in the scope, or the user's own (V64).
    target_organization: { name: string; from_scope: boolean };
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbIndex, href: route('admin.notification-recipients.index') },
    { title: FORM_COPY.crumbCreate, href: route('admin.notification-recipients.create') },
];

const form = useForm<RecipientFormData>({
    email: '',
    name: '',
    events: [],
    enabled: true,
});

provide(recipientFormKey, form);

const targetNote = computed(() => recipientTargetNote(props.target_organization));

function submit() {
    form.transform((data) => ({ email: data.email, name: data.name || null, events: data.events, enabled: data.enabled })).post(
        route('admin.notification-recipients.store'),
    );
}
</script>

<template>
    <Head :title="FORM_COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.createTitle" />

                <Callout tone="info">{{ targetNote }}</Callout>

                <form class="space-y-4" @submit.prevent="submit">
                    <Form />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.notification-recipients.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
