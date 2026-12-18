<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide } from 'vue';
import Form from './Form.vue';
import { FORM_COPY } from './oidc';
import { oidcFormKey, type OidcFormData } from './oidcForm';

interface OrganizationOption {
    id: string;
    name: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    redirectUriTemplate: string;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbs.index, href: route('admin.oidc.index') },
    { title: FORM_COPY.crumbs.create, href: route('admin.oidc.create') },
];

const form = useForm<OidcFormData>({
    name: '',
    slug: '',
    client_id: '',
    client_secret: '',
    issuer: '',
    authorization_endpoint: '',
    token_endpoint: '',
    userinfo_endpoint: '',
    jwks_uri: '',
    scopes: 'openid email profile',
    enabled: false,
    allow_registration: false,
    trusts_email_claim: false,
    default_organization_id: '',
    default_role: 'member',
});

provide(oidcFormKey, form);

function submit() {
    form.transform((data) => ({
        ...data,
        userinfo_endpoint: data.userinfo_endpoint || null,
        default_organization_id: data.default_organization_id || null,
    })).post(route('admin.oidc.store'));
}
</script>

<template>
    <Head :title="FORM_COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-3xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.createTitle" />

                <form class="flex flex-col gap-4" @submit.prevent="submit">
                    <Form :organizations="props.organizations" mode="create" :has-secret="false" :redirect-uri-template="props.redirectUriTemplate" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="ghost">
                            <Link :href="route('admin.oidc.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
