<script setup lang="ts">
import AuthLink from '@/components/kontorfix/AuthLink.vue';
import AuthBase from '@/layouts/AuthLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { Button, Callout } from '@noix-dev/brix-vue';
import { ref } from 'vue';

defineProps<{
    status?: string;
}>();

const form = useForm({});
const throttled = ref(false);

const submit = () => {
    throttled.value = false;
    form.post(route('verification.send'), {
        // The throttle answers 429 with a page Inertia cannot show, so say it here. Any other
        // HTTP error keeps Inertia's default handling (returning nothing leaves it alone).
        onHttpException: (response) => {
            if (response.status === 429) {
                throttled.value = true;
                return false;
            }
        },
    });
};
</script>

<template>
    <AuthBase title="E-Mail bestätigen" description="Wir haben Ihnen einen Bestätigungslink geschickt. Klicken Sie darauf, um fortzufahren.">
        <Head title="E-Mail bestätigen" />

        <Callout v-if="throttled" tone="danger" role="alert" class="mb-4">
            Bitte warten Sie einen Moment, bevor Sie den Link erneut anfordern.
        </Callout>
        <Callout v-else-if="status === 'verification-link-sent'" tone="success" role="status" class="mb-4">
            Ein neuer Link ist unterwegs an Ihre Adresse.
        </Callout>

        <form @submit.prevent="submit">
            <Button type="submit" variant="outline" size="lg" class="w-full" :loading="form.processing">Link erneut senden</Button>
        </form>

        <template #footer>
            <AuthLink :href="route('logout')" method="post" as="button" type="button">Abmelden</AuthLink>
        </template>
    </AuthBase>
</template>
