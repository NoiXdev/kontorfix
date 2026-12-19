<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { TOKEN_EXPIRY_CHOICES, withExpiry, type TokenExpiryChoice } from '@/pages/portal/portalTokens';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide, ref } from 'vue';
import Form from './Form.vue';
import { tokenFormKey, type TokenFormData } from './tokenForm';
import { FORM_COPY } from './tokens';

interface OrganizationOption {
    id: string;
    name: string;
}

interface GroupOption {
    id: string;
    name: string;
    organization_id: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    groups: GroupOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbIndex, href: route('admin.tokens.index') },
    { title: FORM_COPY.crumbCreate, href: route('admin.tokens.create') },
];

const form = useForm<TokenFormData>({
    name: '',
    organization_id: '',
    group_id: '',
    ability: 'read',
});

const page = usePage<SharedData>();

provide(tokenFormKey, form);

// Kept beside the form so „Nie“ posts exactly the payload it always did (V58).
const expiry = ref<TokenExpiryChoice>(TOKEN_EXPIRY_CHOICES[0].value);

function submit() {
    const chosen = expiry.value;
    form.transform((data) => withExpiry(data, chosen, page.props.serverToday)).post(route('admin.tokens.store'));
}
</script>

<template>
    <Head :title="FORM_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.title" />

                <form class="space-y-4" @submit.prevent="submit">
                    <Form v-model:expiry="expiry" :organizations="props.organizations" :groups="props.groups" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.tokens.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
