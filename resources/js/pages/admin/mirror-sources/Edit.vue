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

interface MirrorSourceRecord {
    id: string;
    name: string;
    type: string;
    url: string;
    has_auth: boolean;
    packages_count: number;
    organization_id: string | null;
}

const props = defineProps<{
    source: MirrorSourceRecord;
    organizations: OrganizationOption[];
    types: TypeOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.mirror-sources.index') },
    { title: FORM_COPY.crumbEdit, href: route('admin.mirror-sources.edit', props.source.id) },
];

const form = useForm<MirrorSourceFormData>({
    name: props.source.name,
    organization_id: props.source.organization_id,
    type: props.source.type,
    url: props.source.url,
    // Never pre-filled — the stored token itself never leaves the server (see
    // MirrorSourceController::edit()). Blank keeps it; a value replaces it.
    auth_token: '',
    remove_auth_token: false,
});

provide(mirrorSourceFormKey, form);

function submit() {
    form.put(route('admin.mirror-sources.update', props.source.id));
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
                        :types="props.types"
                        :has-auth="props.source.has_auth"
                        :packages-count="props.source.packages_count"
                        mode="edit"
                    />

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
