<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide } from 'vue';
import Form from './Form.vue';
import { mirrorSourceFormKey, type MirrorSourceFormData } from './mirrorSourceForm';
import { FORM_COPY, INDEX_COPY } from './mirrorSources';

interface OrganizationOption {
    id: string;
    name: string;
}

interface TypeOption {
    value: string;
    label: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
    types: TypeOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.mirror-sources.index') },
    { title: FORM_COPY.crumbCreate, href: route('admin.mirror-sources.create') },
];

const form = useForm<MirrorSourceFormData>({
    name: '',
    organization_id: props.organizations[0]?.id ?? '',
    type: props.types[0]?.value ?? '',
    url: '',
    auth_token: '',
    remove_auth_token: false,
});

provide(mirrorSourceFormKey, form);

function submit() {
    form.post(route('admin.mirror-sources.store'));
}
</script>

<template>
    <Head :title="FORM_COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.createTitle" />

                <form class="space-y-4" @submit.prevent="submit">
                    <Form :organizations="props.organizations" :types="props.types" mode="create" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.mirror-sources.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.save }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
