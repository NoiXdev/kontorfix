<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, Callout, PageHeader } from '@noix-dev/brix-vue';
import { computed, provide } from 'vue';
import Form from './Form.vue';
import { webhookFormKey, type WebhookFormData } from './webhookForm';
import { FORM_COPY, webhookTargetNote } from './webhooks';

const props = defineProps<{
    // Where the webhook lands: the organization picked in the scope, or the user's own (V64).
    target_organization: { name: string; from_scope: boolean };
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbIndex, href: route('admin.webhooks.index', { tab: 'ausgehend' }) },
    { title: FORM_COPY.crumbCreate, href: route('admin.webhooks.create') },
];

const form = useForm<WebhookFormData>({
    url: '',
    secret: '',
    events: [],
});

provide(webhookFormKey, form);

const targetNote = computed(() => webhookTargetNote(props.target_organization));

function submit() {
    form.transform((data) => ({ url: data.url, secret: data.secret || null, events: data.events })).post(route('admin.webhooks.store'));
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
                    <Form mode="create" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.webhooks.index', { tab: 'ausgehend' })">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
