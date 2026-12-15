<script setup lang="ts">
import AuthBase from '@/layouts/AuthLayout.vue';
import { AUTH_LINK_CLASS } from '@/lib/authLink';
import { confirmWithPasskey, passkeysSupported } from '@/lib/passkeys';
import { Head, router, useForm } from '@inertiajs/vue3';
import { Button, Callout, FormField, Input } from '@noix-dev/brix-vue';
import { ref } from 'vue';

// A password is not the only proof of "still you", and for an SSO-provisioned or
// admin-invited account it is no proof at all: nobody ever knew that hash. The screen
// therefore also offers the passkey path and a mailed set-password link.
const props = defineProps<{
    canUsePasskey?: boolean;
    canRequestPasswordLink?: boolean;
    status?: string | null;
}>();

const form = useForm({
    password: '',
});

const submit = () => {
    form.post(route('password.confirm'), {
        onFinish: () => form.reset(),
    });
};

const supported = passkeysSupported();
const showPasskey = props.canUsePasskey === true && supported;
const passkeyBusy = ref(false);
const passkeyError = ref<string | null>(null);

const confirmViaPasskey = async () => {
    passkeyBusy.value = true;
    passkeyError.value = null;

    try {
        const redirect = await confirmWithPasskey();
        router.visit(redirect);
    } catch (e) {
        passkeyError.value =
            e instanceof Error && e.name === 'NotAllowedError' ? 'Bestätigung abgebrochen.' : 'Der Passkey konnte nicht bestätigt werden.';
    } finally {
        passkeyBusy.value = false;
    }
};

const linkForm = useForm({});
const requestPasswordLink = () => linkForm.post(route('password.confirm.link'), { preserveScroll: true });
</script>

<template>
    <AuthBase title="Kurz bestätigen" description="Dieser Bereich ist geschützt. Bitte bestätigen Sie, dass Sie es sind.">
        <Head title="Passwort bestätigen" />

        <Callout v-if="status" tone="success" role="status" class="mb-4">{{ status }}</Callout>

        <form class="grid gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" label="Passwort" :error="form.errors.password">
                <Input
                    v-bind="attrs"
                    v-model="form.password"
                    type="password"
                    name="password"
                    required
                    autofocus
                    autocomplete="current-password"
                    placeholder="Ihr Passwort"
                />
            </FormField>

            <Button type="submit" size="lg" class="w-full" :loading="form.processing">Bestätigen</Button>
        </form>

        <template v-if="showPasskey">
            <div
                class="my-4 flex items-center gap-2.5 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"
            >
                oder
            </div>

            <div class="grid gap-2">
                <Button type="button" variant="outline" size="lg" class="w-full" :loading="passkeyBusy" @click="confirmViaPasskey">
                    Mit Passkey bestätigen
                </Button>
                <p v-if="passkeyError" role="alert" class="text-center text-sm text-destructive">{{ passkeyError }}</p>
            </div>
        </template>

        <p v-if="canRequestPasswordLink" class="mt-4 flex flex-wrap items-center justify-center gap-x-1 text-center text-sm text-muted-foreground">
            Kein Passwort gesetzt?
            <Button
                type="button"
                variant="link"
                size="xs"
                :class="[AUTH_LINK_CLASS, 'h-auto p-0']"
                :loading="linkForm.processing"
                @click="requestPasswordLink"
            >
                Link zum Setzen schicken
            </Button>
        </p>
    </AuthBase>
</template>
