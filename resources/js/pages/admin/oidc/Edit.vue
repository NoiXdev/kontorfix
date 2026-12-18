<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { computed, provide } from 'vue';
import Form from './Form.vue';
import { FORM_COPY } from './oidc';
import { oidcFormKey, type OidcFormData } from './oidcForm';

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

// The crumb names the provider (V70). Computed, because a save comes back to this page: a renamed
// provider must not keep its old name in the crumb until a reload.
const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: FORM_COPY.crumbs.index, href: route('admin.oidc.index') },
    { title: props.provider.name, href: route('admin.oidc.edit', props.provider.id) },
]);

// The stored secret never reaches the page: the field starts empty, and empty keeps it.
const form = useForm<OidcFormData>({
    name: props.provider.name,
    slug: props.provider.slug,
    client_id: props.provider.client_id,
    client_secret: '',
    issuer: props.provider.issuer,
    authorization_endpoint: props.provider.authorization_endpoint,
    token_endpoint: props.provider.token_endpoint,
    userinfo_endpoint: props.provider.userinfo_endpoint ?? '',
    jwks_uri: props.provider.jwks_uri,
    scopes: props.provider.scopes ?? '',
    enabled: props.provider.enabled,
    allow_registration: props.provider.allow_registration,
    trusts_email_claim: props.provider.trusts_email_claim,
    default_organization_id: props.provider.default_organization_id ?? '',
    default_role: props.provider.default_role,
});

provide(oidcFormKey, form);

function submit() {
    form.transform((data) => ({
        ...data,
        client_secret: data.client_secret || null,
        userinfo_endpoint: data.userinfo_endpoint || null,
        default_organization_id: data.default_organization_id || null,
    })).put(route('admin.oidc.update', props.provider.id), {
        preserveScroll: true,
        onSuccess: () => form.reset('client_secret'),
    });
}
</script>

<template>
    <Head :title="FORM_COPY.editTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-3xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.editTitle" />

                <form class="flex flex-col gap-4" @submit.prevent="submit">
                    <Form
                        :organizations="props.organizations"
                        mode="edit"
                        :has-secret="props.provider.has_secret"
                        :redirect-uri-template="props.redirectUriTemplate"
                    />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="ghost">
                            <Link :href="route('admin.oidc.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.save }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
