<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { provide, ref } from 'vue';
import Form from './Form.vue';
import MembershipsCard from './partials/MembershipsCard.vue';
import { userFormKey, type UserFormData } from './userForm';
import { FORM_COPY } from './users';

interface OrganizationOption {
    id: string;
    name: string;
}

interface Membership {
    id: string;
    name: string;
    role: string;
}

interface UserRecord {
    id: string;
    name: string;
    email: string | null;
    role: string;
    is_super_admin: boolean;
    organization_id: string | null;
    memberships: Membership[];
}

const props = defineProps<{
    user: UserRecord;
    organizations: OrganizationOption[];
}>();

// The crumb names the person (V82).
const breadcrumbs: BreadcrumbItem[] = [
    { title: FORM_COPY.crumbs.users, href: '/admin/users' },
    { title: props.user.name, href: route('admin.users.edit', props.user.id) },
];

const form = useForm<UserFormData>({
    name: props.user.name,
    email: props.user.email ?? '',
    role: props.user.role,
    is_super_admin: props.user.is_super_admin,
    organization_id: props.user.organization_id ?? '',
});

provide(userFormKey, form);

function submit() {
    form.put(route('admin.users.update', props.user.id));
}

// Not part of the save form: it posts on its own and keeps the page where it is. The server flashes
// the success toast; the page shows no invitation state, so there is nothing to reload.
const resending = ref(false);

function resendInvitation() {
    router.post(
        route('admin.users.invite', props.user.id),
        {},
        { preserveScroll: true, onStart: () => (resending.value = true), onFinish: () => (resending.value = false) },
    );
}
</script>

<template>
    <Head :title="FORM_COPY.editTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader :title="FORM_COPY.editTitle">
                    <template #actions>
                        <Button type="button" variant="outline" :loading="resending" @click="resendInvitation">
                            {{ FORM_COPY.resendInvitation }}
                        </Button>
                    </template>
                </PageHeader>
                <p class="-mt-2 text-sm text-muted-foreground">{{ FORM_COPY.resendInvitationHint }}</p>

                <form class="flex flex-col gap-4" @submit.prevent="submit">
                    <Form :organizations="props.organizations" mode="edit" />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="ghost">
                            <Link :href="route('admin.users.index')">{{ FORM_COPY.cancel }}</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing">{{ FORM_COPY.save }}</Button>
                    </div>
                </form>

                <MembershipsCard :user="props.user" :organizations="props.organizations" />
            </div>
        </div>
    </AppLayout>
</template>
