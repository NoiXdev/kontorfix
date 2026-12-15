<script setup lang="ts">
import AuthLink from '@/components/kontorfix/AuthLink.vue';
import AuthBase from '@/layouts/AuthLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { Button, FormField, Input, PinField, SegmentedChoice } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';

type Mode = 'code' | 'recovery';

const mode = ref<Mode>('code');

// Focus goes to the field once, when the page opens. After a switch it stays on the choice, so
// a keyboard user arrowing through it is not thrown into the other field.
const switched = ref(false);

const options = [
    { value: 'code', label: 'App-Code' },
    { value: 'recovery', label: 'Wiederherstellungscode' },
];

const form = useForm({
    code: '',
    recovery_code: '',
});

// The server keys a throttle to `code` even for a recovery attempt, so that error shows in both modes.
const error = computed(() => (mode.value === 'code' ? form.errors.code : (form.errors.recovery_code ?? form.errors.code)));

// The server picks `code` first when both are filled, so the field not in use is emptied.
const setMode = (value: string) => {
    mode.value = value === 'recovery' ? 'recovery' : 'code';
    switched.value = true;
    form.reset('code', 'recovery_code');
    form.clearErrors();
};

const description = computed(() =>
    mode.value === 'code' ? 'Geben Sie den 6-stelligen Code aus Ihrer Authenticator-App ein.' : 'Geben Sie einen Ihrer Wiederherstellungscodes ein.',
);

const submit = () => {
    form.post(route('two-factor.login'), {
        onFinish: () => form.reset('code', 'recovery_code'),
    });
};
</script>

<template>
    <AuthBase title="Bestätigungscode" :description="description">
        <Head title="Bestätigung" />

        <form class="grid gap-4" @submit.prevent="submit">
            <SegmentedChoice :model-value="mode" :options="options" group-label="Art des Codes" class="w-full" @update:model-value="setMode" />

            <!-- Keyed by mode, so each mode gets its own field; `autofocus` only applies before the first switch. -->
            <FormField v-if="mode === 'code'" key="code" v-slot="{ attrs }" label="App-Code" label-hidden :error="error">
                <PinField
                    v-bind="attrs"
                    v-model="form.code"
                    :length="6"
                    :masked="false"
                    variant="single"
                    name="code"
                    required
                    :autofocus="!switched"
                    autocomplete="one-time-code"
                />
            </FormField>

            <FormField v-else key="recovery" v-slot="{ attrs }" label="Wiederherstellungscode" label-hidden :error="error">
                <Input
                    v-bind="attrs"
                    v-model="form.recovery_code"
                    type="text"
                    name="recovery_code"
                    required
                    :autofocus="!switched"
                    autocomplete="off"
                    placeholder="Wiederherstellungscode"
                />
            </FormField>

            <Button type="submit" size="lg" class="w-full" :loading="form.processing">Bestätigen</Button>
        </form>

        <template #footer>
            <!-- The challenge session is only half logged in, so `logout` (auth-only) is no exit. -->
            <AuthLink :href="route('login')">Zurück zur Anmeldung</AuthLink>
        </template>
    </AuthBase>
</template>
