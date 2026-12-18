<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/vue3';
import { PageHeader } from '@noix-dev/brix-vue';

interface OrganizationOption {
    id: string;
    name: string;
}

interface ProviderDetail {
    id: string;
    name: string;
    slug: string;
    client_id: string;
    issuer: string;
    authorization_endpoint: string;
    token_endpoint: string;
    userinfo_endpoint: string | null;
    jwks_uri: string;
    scopes: string | null;
    enabled: boolean;
    allow_registration: boolean;
    trusts_email_claim: boolean;
    default_organization_id: string | null;
    default_role: 'member' | 'maintainer' | 'admin';
    has_secret: boolean;
}

const props = defineProps<{
    provider: ProviderDetail;
    organizations: OrganizationOption[];
    redirectUriTemplate: string;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'OIDC-Provider', href: route('admin.oidc.index') },
    { title: props.provider.name, href: route('admin.oidc.edit', props.provider.id) },
];
</script>

<template>
    <Head title="OIDC-Provider bearbeiten" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader title="OIDC-Provider bearbeiten" />
        </div>
    </AppLayout>
</template>
