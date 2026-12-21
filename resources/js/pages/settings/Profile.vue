<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { settingsCrumbs } from '@/lib/settingsNav';
import { focusLastHeading, saveBarClass } from '@/pages/admin/saveBar';
import { type SharedData, type User } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/vue3';
import { Badge, Button, Callout, Input, SaveBar, SettingsCard, SettingsRow } from '@noix-dev/brix-vue';
import { computed, ref, useTemplateRef } from 'vue';
import { DELETE_COPY, deleteRow, emailChanged, PROFILE_COPY as COPY, PROFILE_EMAIL_NOTE_ID, proofPayload } from './account';
import PasswordProofDialog from './partials/PasswordProofDialog.vue';

const props = defineProps<{
    mustVerifyEmail: boolean;
    status?: string;
    isLastSuperAdmin: boolean;
    className?: string;
}>();

const page = usePage<SharedData>();
const user = computed(() => page.props.auth.user as User);

const form = useForm({
    name: user.value.name,
    email: user.value.email,
});

// The address of the last load or save: the gate callout measures against it.
const initialEmail = ref(user.value.email);
const gated = computed(() => emailChanged(initialEmail.value, form.email));

const saveForm = useTemplateRef<HTMLFormElement>('saveForm');

const saveState = computed(() => {
    if (form.processing) {
        return 'saving';
    }
    if (Object.keys(form.errors).length > 0) {
        return 'error';
    }
    if (form.isDirty) {
        return 'dirty';
    }
    return form.recentlySuccessful ? 'saved' : 'clean';
});

function submit() {
    form.patch(route('profile.update'), {
        preserveScroll: true,
        onSuccess: () => {
            form.defaults();
            initialEmail.value = form.email;
        },
    });
}

function discard() {
    form.reset();
    form.clearErrors();
}

const deleteRowView = computed(() => deleteRow(props.isLastSuperAdmin));

// Account delete. The dialog stays open on an error; the password is emptied after every try.
const deleteOpen = ref(false);
const deleteForm = useForm({ password: '' });

// The last-super-admin refusal arrives under `user`, a key the form's own fields do not name.
const deleteErrors = computed(() => deleteForm.errors as Record<string, string | undefined>);

function openDelete() {
    deleteForm.clearErrors();
    deleteOpen.value = true;
}

function setDeleteOpen(open: boolean) {
    // A dismissal while the request runs would close the dialog before its refusal arrives.
    if (!open && deleteForm.processing) return;
    deleteOpen.value = open;
    if (!open) {
        deleteForm.reset();
        deleteForm.clearErrors();
    }
}

function destroy() {
    deleteForm.transform((data) => proofPayload(data.password)).delete(route('profile.destroy'), {
        preserveScroll: true,
        onFinish: () => deleteForm.reset('password'),
    });
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/profile')">
        <SettingsLayout>
            <Callout v-if="status === 'verification-link-sent'" tone="info" :title="COPY.sent.title" role="status">{{ COPY.sent.body }}</Callout>
            <Callout v-else-if="mustVerifyEmail && !user.email_verified_at" tone="warning" :title="COPY.unverified">
                <template #actions>
                    <Button as-child variant="outline" size="sm">
                        <Link :href="route('verification.send')" method="post" as="button">{{ COPY.resend }}</Link>
                    </Button>
                </template>
            </Callout>

            <form ref="saveForm" class="flex flex-col gap-4" @submit.prevent="submit">
                <SettingsCard :title="COPY.card" :description="COPY.lead">
                    <template #badge>
                        <Badge v-if="form.isDirty" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.name" :error="form.errors.name">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.name" required autocomplete="name" />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.email" :hint="COPY.emailHint" :error="form.errors.email">
                        <template #default="{ attrs }">
                            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                                <Input
                                    v-bind="attrs"
                                    v-model="form.email"
                                    type="email"
                                    required
                                    autocomplete="username"
                                    :aria-describedby="[attrs['aria-describedby'], PROFILE_EMAIL_NOTE_ID].filter(Boolean).join(' ')"
                                />
                                <p :id="PROFILE_EMAIL_NOTE_ID" class="text-xs text-muted-foreground">{{ COPY.emailNote }}</p>
                            </div>
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <Callout v-if="gated" tone="info" :title="COPY.gate.title">{{ COPY.gate.body }}</Callout>

                <SaveBar
                    :state="saveState"
                    :class="saveBarClass(saveState)"
                    :error="COPY.invalid"
                    @discard="discard"
                    @focus-lost="focusLastHeading(saveForm)"
                />
            </form>

            <SettingsCard class="border-destructive" :title="DELETE_COPY.card" :description="DELETE_COPY.lead">
                <SettingsRow :label="DELETE_COPY.row" :hint="deleteRowView.hint" align="end">
                    <Button type="button" variant="destructive" :disabled="deleteRowView.disabled" @click="openDelete">{{ DELETE_COPY.open }}</Button>
                </SettingsRow>
            </SettingsCard>

            <PasswordProofDialog
                v-model:password="deleteForm.password"
                :open="deleteOpen"
                :title="DELETE_COPY.title"
                :description="DELETE_COPY.description"
                :confirm-label="DELETE_COPY.confirm"
                :busy="deleteForm.processing"
                :error="deleteForm.errors.password"
                :refusal="deleteErrors.user"
                :refusal-title="DELETE_COPY.refused"
                @update:open="setDeleteOpen"
                @submit="destroy"
            />
        </SettingsLayout>
    </AppLayout>
</template>
