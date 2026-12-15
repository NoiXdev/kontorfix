<script setup lang="ts">
import AuthLink from '@/components/kontorfix/AuthLink.vue';
import AuthBase from '@/layouts/AuthLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { Button, Callout, FormField, Input } from '@noix-dev/brix-vue';

defineProps<{
    status?: string;
}>();

// The email stays after sending: the answer is the same for every address (anti-enumeration).
const form = useForm({
    email: '',
});

const submit = () => {
    form.post(route('password.email'));
};
</script>

<template>
    <AuthBase title="Passwort vergessen" description="Wir schicken Ihnen einen Link, mit dem Sie ein neues Passwort setzen.">
        <Head title="Passwort vergessen" />

        <Callout v-if="status" tone="success" role="status" class="mb-4">{{ status }}</Callout>

        <form class="grid gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" label="E-Mail" :error="form.errors.email">
                <Input v-bind="attrs" v-model="form.email" type="email" name="email" required autofocus autocomplete="email" />
            </FormField>

            <Button type="submit" size="lg" class="w-full" :loading="form.processing">Link senden</Button>
        </form>

        <template #footer>
            Doch erinnert?
            <AuthLink :href="route('login')">Anmelden</AuthLink>
        </template>
    </AuthBase>
</template>
