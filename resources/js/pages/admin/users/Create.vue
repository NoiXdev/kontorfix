<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide, ref } from 'vue';
import Form from './Form.vue';
import { userFormKey, type UserFormData } from './userForm';
import { createPayload, FORM_COPY } from './users';

interface OrganizationOption {
    id: string;
    name: string;
}

const props = defineProps<{
    organizations: OrganizationOption[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbs.users, href: '/admin/users' },
    { title: FORM_COPY.crumbs.create, href: route('admin.users.create') },
];

const form = useForm<UserFormData>({
    name: '',
    email: '',
    organization_id: '',
    role: 'member',
    is_super_admin: false,
    password: '',
});

provide(userFormKey, form);

const accessMode = ref<'invite' | 'password'>('invite');

function submit() {
    form.transform((data) => createPayload(data, accessMode.value)).post(route('admin.users.store'));
}
</script>

<template>
    <Head :title="FORM_COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.createTitle" />

                <form class="flex flex-col gap-4" @submit.prevent="submit">
                    <Form :organizations="props.organizations" mode="create" v-model:access-mode="accessMode" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="ghost">
                            <Link :href="route('admin.users.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.create }}</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
