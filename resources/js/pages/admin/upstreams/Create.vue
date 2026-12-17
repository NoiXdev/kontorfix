<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide } from 'vue';
import Form from './Form.vue';
import { buildUpstreamPayload, upstreamFormKey, type UpstreamFormData } from './upstreamForm';
import { FORM_COPY, INDEX_COPY } from './upstreams';

interface GroupOption {
    id: string;
    name: string;
}

const props = defineProps<{
    groups: GroupOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.upstreams.index') },
    { title: 'Hinzufügen', href: route('admin.upstreams.create') },
];

const form = useForm<UpstreamFormData>({
    group_id: '',
    type: 'composer',
    url: '',
    policy: 'proxy',
    auth_token: '',
    remove_auth_token: false,
    priority: 0,
    allowed_packages_text: '',
    enabled: true,
});

provide(upstreamFormKey, form);

function submit() {
    form.transform((data) => buildUpstreamPayload(data, 'create')).post(route('admin.upstreams.store'));
}
</script>

<template>
    <Head :title="FORM_COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.createTitle" />

                <form class="space-y-4" @submit.prevent="submit">
                    <Form :groups="props.groups" mode="create" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.upstreams.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :disabled="form.processing">{{ FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
