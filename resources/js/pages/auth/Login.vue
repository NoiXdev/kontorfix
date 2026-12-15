<script setup lang="ts">
import AuthLink from '@/components/kontorfix/AuthLink.vue';
import AuthBase from '@/layouts/AuthLayout.vue';
import { loginWithPasskey, passkeysSupported } from '@/lib/passkeys';
import { type SharedData } from '@/types';
import { Head, useForm, usePage } from '@inertiajs/vue3';
import { Button, Callout, Checkbox, FormField, Input, Label } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';

const props = withDefaults(
    defineProps<{
        status?: string;
        canResetPassword: boolean;
        oidcProviders?: Array<{ slug: string; name: string }>;
    }>(),
    {
        oidcProviders: () => [],
    },
);

const registrationEnabled = computed(() => usePage<SharedData>().props.registrationEnabled === true);

const form = useForm({
    email: '',
    password: '',
    remember: false,
});

const submit = () => {
    form.post(route('login'), {
        onFinish: () => form.reset('password'),
    });
};

const passkeysAvailable = passkeysSupported();
const passkeyPending = ref(false);
const passkeyError = ref<string | null>(null);

// The other ways in, under „oder“: the passkey and one link per identity provider.
const hasOtherWays = computed(() => passkeysAvailable || props.oidcProviders.length > 0);

const signInWithPasskey = async () => {
    passkeyPending.value = true;
    passkeyError.value = null;

    try {
        // The remember-me box applies to the passkey sign-in too.
        const redirect = await loginWithPasskey(form.remember);
        window.location.href = redirect;
    } catch (e) {
        passkeyError.value = e instanceof Error && e.name === 'NotAllowedError' ? 'Anmeldung abgebrochen.' : 'Anmeldung per Passkey fehlgeschlagen.';
        passkeyPending.value = false;
    }
};
</script>

<template>
    <AuthBase title="Anmelden" description="Mit E-Mail und Passwort oder einem Passkey.">
        <Head title="Anmelden" />

        <Callout v-if="status" tone="success" role="status" class="mb-4">{{ status }}</Callout>

        <form class="grid gap-4" @submit.prevent="submit">
            <FormField v-slot="{ attrs }" label="E-Mail" :error="form.errors.email">
                <Input v-bind="attrs" v-model="form.email" type="email" name="email" required autofocus autocomplete="email" />
            </FormField>

            <!-- The reset link sits in the label row (auth.html), but outside the <label>: a link
                 inside it would make the label's click target ambiguous. -->
            <div class="relative">
                <FormField v-slot="{ attrs }" label="Passwort" :error="form.errors.password">
                    <Input v-bind="attrs" v-model="form.password" type="password" name="password" required autocomplete="current-password" />
                </FormField>
                <AuthLink v-if="canResetPassword" :href="route('password.request')" class="absolute top-0 right-0 text-[13px] leading-none">
                    Passwort vergessen?
                </AuthLink>
            </div>

            <div class="flex items-center gap-2">
                <Checkbox id="remember" v-model="form.remember" />
                <Label for="remember" class="font-normal">Angemeldet bleiben</Label>
            </div>

            <Button type="submit" size="lg" class="w-full" :loading="form.processing">Anmelden</Button>
        </form>

        <template v-if="hasOtherWays">
            <div
                class="my-4 flex items-center gap-2.5 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"
            >
                oder
            </div>

            <div class="grid gap-2">
                <template v-if="passkeysAvailable">
                    <Button variant="outline" size="lg" class="w-full" :loading="passkeyPending" @click="signInWithPasskey">
                        Mit Passkey anmelden
                    </Button>
                    <p v-if="passkeyError" role="alert" class="text-center text-sm text-destructive">{{ passkeyError }}</p>
                </template>

                <!-- A plain link, not an Inertia visit: the identity provider is another site. -->
                <Button
                    v-for="provider in oidcProviders"
                    :key="provider.slug"
                    as="a"
                    :href="route('oidc.redirect', provider.slug)"
                    variant="outline"
                    size="lg"
                    class="w-full"
                >
                    Mit {{ provider.name }} anmelden
                </Button>
            </div>
        </template>

        <template v-if="registrationEnabled" #footer>
            Noch kein Konto?
            <AuthLink :href="route('register')">Registrieren</AuthLink>
        </template>
    </AuthBase>
</template>
