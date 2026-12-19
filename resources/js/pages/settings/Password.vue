<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { settingsCrumbs } from '@/lib/settingsNav';
import { Head, useForm } from '@inertiajs/vue3';
import { Button, Callout, Input, SettingsCard, SettingsRow } from '@noix-dev/brix-vue';
import { nextTick } from 'vue';
import { PASSWORD_COPY as COPY, passwordErrorPlan } from './account';

// The server still sends `mustVerifyEmail` and `status`; the page draws neither. No declarations, and
// no fallthrough onto the two roots of its template.
defineOptions({ inheritAttrs: false });

const form = useForm({
    current_password: '',
    password: '',
    password_confirmation: '',
});

function submit() {
    form.put(route('password.update'), {
        preserveScroll: true,
        onSuccess: () => form.reset(),
        onError: (errors) => {
            const plan = passwordErrorPlan(errors);
            if (plan.reset.length > 0) {
                form.reset(...plan.reset);
            }
            const focus = plan.focus;
            if (focus) {
                // brix Input has no focus(): reach the field by the id SettingsRow gave it.
                void nextTick(() => document.getElementById(focus)?.focus());
            }
        },
    });
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/password')">
        <SettingsLayout>
            <form class="flex flex-col gap-4" @submit.prevent="submit">
                <SettingsCard :title="COPY.card" :description="COPY.lead">
                    <SettingsRow id="current_password" :label="COPY.current" :error="form.errors.current_password">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.current_password" type="password" autocomplete="current-password" :placeholder="COPY.current" />
                        </template>
                    </SettingsRow>
                    <SettingsRow id="password" :label="COPY.next" :hint="COPY.nextHint" :error="form.errors.password">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.password" type="password" autocomplete="new-password" :placeholder="COPY.next" />
                        </template>
                    </SettingsRow>
                    <SettingsRow id="password_confirmation" :label="COPY.confirm" :error="form.errors.password_confirmation">
                        <template #default="{ attrs }">
                            <Input
                                v-bind="attrs"
                                v-model="form.password_confirmation"
                                type="password"
                                autocomplete="new-password"
                                :placeholder="COPY.confirm"
                            />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <Callout tone="info">{{ COPY.sessions }}</Callout>

                <div>
                    <Button type="submit" :loading="form.processing">{{ COPY.save }}</Button>
                </div>
            </form>
        </SettingsLayout>
    </AppLayout>
</template>
