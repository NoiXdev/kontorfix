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

interface CredentialRecord {
    id: string;
    name: string;
    provider: string;
    host: string | null;
    username: string | null;
    organization_id: string | null;
    is_global: boolean;
    shared_organization_ids: string[];
}

const props = defineProps<{
    credential: CredentialRecord;
    organizations: OrganizationOption[];
    shareableOrganizations: { id: string; name: string }[];
    providers: ProviderOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.git-credentials.index') },
    { title: FORM_COPY.crumbEdit, href: route('admin.git-credentials.edit', props.credential.id) },
];

const form = useForm<GitCredentialFormData>({
    name: props.credential.name,
    organization_id: props.credential.organization_id,
    provider: props.credential.provider,
    host: props.credential.host ?? '',
    username: props.credential.username ?? '',
    // Never pre-filled — the stored token itself never leaves the server (see
    // GitCredentialController::edit()). Blank keeps it; a value replaces it.
    token: '',
    is_global: props.credential.is_global,
    shared_organization_ids: props.credential.shared_organization_ids,
});

provide(gitCredentialFormKey, form);

function submit() {
    form.put(route('admin.git-credentials.update', props.credential.id));
}
</script>

<template>
    <Head :title="FORM_COPY.editTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.editTitle" />

                <form class="space-y-4" @submit.prevent="submit">
                    <Form
                        :organizations="props.organizations"
                        :shareable-organizations="props.shareableOrganizations"
                        :providers="props.providers"
                        mode="edit"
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
