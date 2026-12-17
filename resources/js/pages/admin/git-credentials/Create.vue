<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide } from 'vue';
import Form from './Form.vue';
import { gitCredentialFormKey, type GitCredentialFormData } from './gitCredentialForm';
import { FORM_COPY, INDEX_COPY } from './gitCredentials';

interface OrganizationOption {
    id: string;
    name: string;
    is_operator: boolean;
}

interface ProviderOption {
    value: string;
    label: string;
    default_host: string | null;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    shareableOrganizations: { id: string; name: string }[];
    providers: ProviderOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.git-credentials.index') },
    { title: FORM_COPY.crumbCreate, href: route('admin.git-credentials.create') },
];

const form = useForm<GitCredentialFormData>({
    name: '',
    organization_id: props.organizations[0]?.id ?? '',
    provider: 'github',
    host: '',
    username: '',
    token: '',
    is_global: false,
    shared_organization_ids: [],
});

provide(gitCredentialFormKey, form);

function submit() {
    form.post(route('admin.git-credentials.store'));
}
</script>

<template>
    <Head :title="FORM_COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.createTitle" />

                <form class="space-y-4" @submit.prevent="submit">
                    <Form
                        :organizations="props.organizations"
                        :shareable-organizations="props.shareableOrganizations"
                        :providers="props.providers"
                        mode="create"
                    />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.git-credentials.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.save }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
