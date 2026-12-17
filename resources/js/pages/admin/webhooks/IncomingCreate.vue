<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide } from 'vue';
import IncomingForm from './IncomingForm.vue';
import { incomingWebhookFormKey, type IncomingWebhookFormData } from './webhookForm';
import { INCOMING_FORM_COPY } from './webhooks';

const breadcrumbs: BreadcrumbItem[] = [
    { title: INCOMING_FORM_COPY.crumbIndex, href: route('admin.webhooks.index') },
    { title: INCOMING_FORM_COPY.title, href: route('admin.incoming-webhooks.create') },
];

const form = useForm<IncomingWebhookFormData>({
    name: '',
    provider: 'github',
});

provide(incomingWebhookFormKey, form);

function submit() {
    form.post(route('admin.incoming-webhooks.store'));
}
</script>

<template>
    <Head :title="INCOMING_FORM_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="INCOMING_FORM_COPY.title" />

                <form class="space-y-4" @submit.prevent="submit">
                    <IncomingForm />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.webhooks.index')">{{ INCOMING_FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ INCOMING_FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
