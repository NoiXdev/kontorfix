<script setup lang="ts">
import AuthLink from '@/components/kontorfix/AuthLink.vue';
import AuthBase from '@/layouts/AuthLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { Button, FormField, Input } from '@noix-dev/brix-vue';

const form = useForm({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
});

const submit = () => {
    form.post(route('register'), {
        onFinish: () => form.reset('password', 'password_confirmation'),
    });
};
</script>

<template>
    <AuthBase title="Konto anlegen" description="Geben Sie Ihre Daten ein, um ein Konto anzulegen.">
        <Head title="Registrieren" />

        <form class="grid gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" label="Name" :error="form.errors.name">
                <Input v-bind="attrs" v-model="form.name" type="text" name="name" required autofocus autocomplete="name" />
            </FormField>

            <FormField v-slot="{ attrs }" label="E-Mail" :error="form.errors.email">
                <Input v-bind="attrs" v-model="form.email" type="email" name="email" required autocomplete="email" />
            </FormField>

            <FormField v-slot="{ attrs }" label="Passwort" :error="form.errors.password">
                <Input v-bind="attrs" v-model="form.password" type="password" name="password" required autocomplete="new-password" />
            </FormField>

            <FormField v-slot="{ attrs }" label="Passwort bestätigen" :error="form.errors.password_confirmation">
                <Input
                    v-bind="attrs"
                    v-model="form.password_confirmation"
                    type="password"
                    name="password_confirmation"
                    required
                    autocomplete="new-password"
                />
            </FormField>

            <Button type="submit" size="lg" class="mt-1 w-full" :loading="form.processing">Konto anlegen</Button>
        </form>

        <template #footer>
            Schon ein Konto?
            <AuthLink :href="route('login')">Anmelden</AuthLink>
        </template>
    </AuthBase>
</template>
