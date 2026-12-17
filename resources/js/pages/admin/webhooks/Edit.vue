<script setup lang="ts">
// Stub: the page exists so the edit route renders. Task 10 builds the form on it.
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/vue3';
import { PageHeader } from '@noix-dev/brix-vue';

interface WebhookRecord {
    id: string;
    url: string;
    events: string[];
    enabled: boolean;
    has_secret: boolean;
    organization: string | null;
}

const props = defineProps<{
    webhook: WebhookRecord;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Webhooks', href: route('admin.webhooks.index') },
    { title: 'Bearbeiten', href: route('admin.webhooks.edit', props.webhook.id) },
];
</script>

<template>
    <Head title="Webhook bearbeiten" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader title="Webhook bearbeiten" />
        </div>
    </AppLayout>
</template>
