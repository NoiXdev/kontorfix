<script setup lang="ts">
import AuthLink from '@/components/kontorfix/AuthLink.vue';
import AuthBase from '@/layouts/AuthLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { Button, FormField, Input } from '@noix-dev/brix-vue';

const props = defineProps<{
    token: string;
    // Null when the link was opened without its `?email=` query.
    email: string | null;
}>();

const form = useForm({
    token: props.token,
    email: props.email ?? '',
    password: '',
    password_confirmation: '',
});

const submit = () => {
    form.post(route('password.store'), {
        onFinish: () => form.reset('password', 'password_confirmation'),
    });
};
</script>

<template>
    <AuthBase title="Neues Passwort" description="Wählen Sie ein neues Passwort für Ihr Konto.">
        <Head title="Neues Passwort" />

        <form class="grid gap-4" @submit.prevent="submit">
            <!-- Every failure (bad token, bad user, throttle) lands on `email`, so the way out
                 sits right under it. -->
            <div class="grid gap-2">
                <FormField v-slot="{ attrs }" label="E-Mail" :error="form.errors.email">
                    <Input v-bind="attrs" v-model="form.email" type="email" name="email" readonly autocomplete="email" />
                </FormField>
                <p v-if="form.errors.email" class="text-sm">
                    <AuthLink :href="route('password.request')">Neuen Link anfordern</AuthLink>
                </p>
            </div>

            <FormField v-slot="{ attrs }" label="Passwort" :error="form.errors.password">
                <Input
                    v-bind="attrs"
                    v-model="form.password"
                    type="password"
                    name="password"
                    required
                    autofocus
                    autocomplete="new-password"
                    placeholder="Neues Passwort"
                />
            </FormField>

            <FormField v-slot="{ attrs }" label="Passwort bestätigen" :error="form.errors.password_confirmation">
                <Input
                    v-bind="attrs"
                    v-model="form.password_confirmation"
                    type="password"
                    name="password_confirmation"
                    required
                    autocomplete="new-password"
                    placeholder="Wiederholen"
                />
            </FormField>

            <Button type="submit" size="lg" class="w-full" :loading="form.processing">Passwort speichern</Button>
        </form>

        <template #footer>
            <AuthLink :href="route('login')">Zur Anmeldung</AuthLink>
        </template>
    </AuthBase>
</template>
