<script setup lang="ts">
import BrandLink from '@/components/kontorfix/BrandLink.vue';
import {
    canSelectStep,
    deriveSlug,
    MAIL_TEST_FIELDS,
    missingRequired,
    registryUrlPreview,
    requiredErrors,
    stepOfFirstError,
    WIZARD_STEPS,
    wizardSteps,
} from '@/lib/setupWizard';
import { Head, router, useForm, usePage } from '@inertiajs/vue3';
import {
    Button,
    Callout,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    SelectField,
    Stepper,
    SwitchField,
} from '@noix-dev/brix-vue';
import { computed, nextTick, ref, watch } from 'vue';

const props = defineProps<{
    appName: string;
    locked?: boolean;
    defaults: {
        from_address: string | null;
        from_name: string | null;
    };
    // The registry URL form with both slugs left open, from RegistryUrl::template(). The
    // organization's slug is derived server-side from its name, so this mask cannot know
    // the first segment — but it must still show the right shape, and gets it from there.
    registryUrlTemplate: string;
}>();

// When a setup token is configured, the wizard stays locked until it is presented.
const tokenInput = ref('');
const unlocking = ref(false);
const page = usePage();
const tokenError = computed(() => (page.props.errors as Record<string, string> | undefined)?.token);

function unlock() {
    // Enter in the field submits the form even while the button is disabled.
    if (unlocking.value || tokenInput.value.trim() === '') {
        return;
    }
    // POST, never a query parameter: the token grants the whole instance, and a URL is
    // copied into proxy logs, APM traces and the browser's own history. The server
    // verifies it and remembers the result in the session.
    router.post(
        route('setup.unlock'),
        { token: tokenInput.value.trim() },
        {
            // A wrong token keeps what was typed beneath its error; a right one re-renders the
            // unlocked wizard from scratch.
            preserveState: 'errors',
            onStart: () => (unlocking.value = true),
            onFinish: () => (unlocking.value = false),
        },
    );
}

const form = useForm({
    admin_name: '',
    admin_email: '',
    admin_password: '',
    admin_password_confirmation: '',

    organization_name: '',
    registry_name: '',
    registry_slug: '',
    registry_public: false,

    mailer: 'log' as 'log' | 'smtp' | 'postal',
    from_address: props.defaults.from_address ?? '',
    from_name: props.defaults.from_name ?? props.appName,
    smtp_host: '',
    // `string | number`, not just `number`: `Input`'s `v-model` emits a string once the user
    // edits the field (a native `<input>`'s `v-model` never yields a number, even for
    // `type="number"`). The `number` default reflects the actual initial value; the wider type
    // reflects what this field holds after an edit. Laravel's `integer`/`numeric` validation
    // accepts either form the same way, so this changes nothing about what is submitted.
    smtp_port: 587 as string | number,
    smtp_username: '',
    smtp_password: '',
    smtp_encryption: 'tls' as 'tls' | 'ssl' | '',
    postal_domain: '',
    postal_key: '',

    storage_driver: 'local' as 'local' | 's3',
    storage_key: '',
    storage_secret: '',
    storage_region: '',
    storage_bucket: '',
    storage_endpoint: '',
    storage_url: '',
    storage_use_path_style: false,
});

const step = ref(0);
const isLastStep = computed(() => step.value === WIZARD_STEPS.length - 1);
const serverErrors = computed(() => form.errors as Record<string, string>);
const stepperSteps = computed(() => wizardSteps(step.value, serverErrors.value));

// Server-side validation is authoritative, so when it rejects something the wizard
// has to jump back to the step that actually owns the offending field — otherwise the
// error renders on a panel the user cannot see.
watch(
    () => form.errors,
    (errors) => {
        const firstBadStep = stepOfFirstError(errors);

        if (firstBadStep !== null) {
            step.value = firstBadStep;
        }
    },
);

/** Moves to a step and puts focus on its heading, as brix `Stepper` leaves that to the page. */
async function goTo(index: number) {
    step.value = index;
    await nextTick();
    document.getElementById('wizard-step-title')?.focus();
}

function selectStep(index: number) {
    if (canSelectStep(index, step.value)) {
        goTo(index);
    }
}

// V7: „Weiter“ checks the step's required fields before it moves on. These client errors sit
// beside the server's; the server still checks everything on the final submit.
const clientErrors = ref<Record<string, string>>({});

function fieldError(field: string): string | undefined {
    return serverErrors.value[field] ?? clientErrors.value[field];
}

// A client error goes as soon as its field has a value (or the step changes).
watch(
    () => missingRequired(step.value, form.data()),
    (stillMissing) => {
        clientErrors.value = Object.fromEntries(Object.entries(clientErrors.value).filter(([field]) => stillMissing.includes(field)));
    },
);

/** Checks the current step's required fields, shows what is missing and focuses the first. */
async function stepIsComplete(): Promise<boolean> {
    const missing = missingRequired(step.value, form.data());
    clientErrors.value = requiredErrors(missing);

    if (missing.length > 0) {
        await nextTick();
        document.getElementById(missing[0])?.focus();

        return false;
    }

    return true;
}

async function next() {
    if (await stepIsComplete()) {
        goTo(step.value + 1);
    }
}

/** Derives the registry slug from its name until the user edits the slug by hand. */
const slugTouched = ref(false);

watch(
    () => form.registry_name,
    (name) => {
        if (!slugTouched.value) {
            form.registry_slug = deriveSlug(name);
        }
    },
);

// Substituted into, never assembled: the organization segment is named rather than guessed
// because the server derives that slug from the organization's name.
const registryPreview = computed(() => registryUrlPreview(props.registryUrlTemplate, form.registry_slug));

// brix `SelectField` reserves the empty value for "nothing chosen", so „Keine“ travels as
// `none` in the select and as `''` in the form.
const encryption = computed({
    get: () => form.smtp_encryption || 'none',
    set: (value: string) => {
        form.smtp_encryption = value === 'none' ? '' : (value as 'tls' | 'ssl');
    },
});

const testRecipient = ref('');
const testingMail = ref(false);
const mailTestResult = ref<{ ok: boolean; message: string } | null>(null);

// V9: a result belongs to the settings it was sent with; any change makes it stale.
watch(
    () => [...MAIL_TEST_FIELDS.map((field) => form[field]), testRecipient.value],
    () => {
        mailTestResult.value = null;
    },
);

/** Reads the XSRF-TOKEN cookie set by Laravel for the CSRF header. */
function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function sendTestMail() {
    mailTestResult.value = null;
    testingMail.value = true;

    try {
        const response = await fetch(route('setup.mail-test'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                mailer: form.mailer,
                from_address: form.from_address,
                from_name: form.from_name,
                smtp_host: form.smtp_host,
                smtp_port: form.smtp_port,
                smtp_username: form.smtp_username,
                smtp_password: form.smtp_password,
                smtp_encryption: form.smtp_encryption,
                postal_domain: form.postal_domain,
                postal_key: form.postal_key,
                recipient: testRecipient.value,
            }),
        });

        // The throttle answers 429 with an English, untranslatable body.
        if (response.status === 429) {
            mailTestResult.value = { ok: false, message: 'Bitte warten Sie einen Moment, bevor Sie erneut eine Testmail senden.' };

            return;
        }

        const data = await response.json();

        mailTestResult.value = {
            ok: response.ok && data?.ok === true,
            // A 422 carries the field errors rather than a `message`, so surface those.
            message:
                data?.message ||
                Object.values(data?.errors ?? {})
                    .flat()
                    .join(' ') ||
                'Testmail fehlgeschlagen.',
        };
    } catch {
        mailTestResult.value = { ok: false, message: 'Testmail fehlgeschlagen.' };
    } finally {
        testingMail.value = false;
    }
}

// Enter in the recipient field sends the test mail rather than moving on to the next step.
function onTestRecipientEnter() {
    if (testRecipient.value && !testingMail.value) {
        sendTestMail();
    }
}

function submit() {
    form.post(route('setup.store'), { preserveScroll: true });
}

// Enter in a field means „Weiter“ on the first steps and the final submit on the last one.
async function onSubmit() {
    if (isLastStep.value) {
        if (await stepIsComplete()) {
            submit();
        }
    } else {
        next();
    }
}

const mailerOptions = [
    { value: 'log', label: 'Log (kein Versand — später konfigurierbar)' },
    { value: 'smtp', label: 'SMTP' },
    { value: 'postal', label: 'Postal' },
];

const encryptionOptions = [
    { value: 'tls', label: 'STARTTLS (Port 587)' },
    { value: 'ssl', label: 'Implizites TLS (Port 465)' },
    { value: 'none', label: 'Automatisch (STARTTLS, wenn angeboten)' },
];

const storageOptions = [
    { value: 'local', label: 'Lokal (Server-Dateisystem)' },
    { value: 's3', label: 'S3 / S3-kompatibel (z. B. MinIO)' },
];
</script>

<template>
    <Head title="Einrichtung" />

    <div class="min-h-svh bg-background px-4 py-10 text-foreground sm:px-6">
        <main class="mx-auto w-full max-w-[620px]">
            <BrandLink :href="route('home')" />

            <h1 class="mt-5 mb-1 font-display text-2xl font-extrabold tracking-tight">{{ appName }} einrichten</h1>

            <!-- V8: locked, a setup token is configured and has not been presented yet. -->
            <Card v-if="props.locked" class="mt-4 gap-4 py-6">
                <CardHeader class="px-6">
                    <CardTitle as="h2">Setup-Token erforderlich</CardTitle>
                    <CardDescription class="leading-relaxed">
                        Das Token steht in den Startup-Logs des Containers in der Zeile „FIRST-RUN SETUP TOKEN“ und wird bei jedem Start neu erzeugt.
                    </CardDescription>
                </CardHeader>
                <CardContent class="px-6">
                    <form class="grid gap-4" @submit.prevent="unlock">
                        <FormField v-slot="{ attrs }" id="setup_token" label="Token" :error="tokenError">
                            <Input
                                v-bind="attrs"
                                v-model="tokenInput"
                                class="font-mono"
                                autocomplete="off"
                                placeholder="aus den Startup-Logs"
                                autofocus
                            />
                        </FormField>
                        <div>
                            <Button type="submit" :disabled="!tokenInput.trim()" :loading="unlocking">Entsperren</Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <template v-else>
                <p class="mb-5 text-muted-foreground">Diese Instanz hat noch kein Benutzerkonto. Legen Sie jetzt den Administrator an.</p>

                <!-- V6: done steps are buttons back to themselves; later steps are never reachable. -->
                <Stepper
                    :steps="stepperSteps"
                    layout="horizontal"
                    :compact-below="520"
                    label="Schritte der Einrichtung"
                    class="mb-5"
                    @step-select="selectStep"
                />

                <form novalidate @submit.prevent="onSubmit">
                    <!-- Submission errors are otherwise invisible when they land on a field of a
                         hidden conditional block, so surface every message here. -->
                    <Callout v-if="form.hasErrors" tone="danger" role="alert" title="Die Einrichtung konnte nicht abgeschlossen werden." class="mb-4">
                        <ul class="list-inside list-disc space-y-0.5">
                            <li v-for="(message, key) in form.errors" :key="key">{{ message }}</li>
                        </ul>
                    </Callout>

                    <Card class="gap-4 py-6">
                        <CardHeader class="px-6">
                            <CardTitle id="wizard-step-title" as="h2" tabindex="-1" class="outline-none">{{ WIZARD_STEPS[step].title }}</CardTitle>
                        </CardHeader>

                        <CardContent class="grid gap-4 px-6">
                            <!-- Step 1: administrator -->
                            <template v-if="step === 0">
                                <FormField v-slot="{ attrs }" id="admin_name" label="Name" :error="fieldError('admin_name')">
                                    <Input v-bind="attrs" v-model="form.admin_name" autocomplete="name" autofocus />
                                </FormField>

                                <FormField v-slot="{ attrs }" id="admin_email" label="E-Mail" :error="fieldError('admin_email')">
                                    <Input v-bind="attrs" v-model="form.admin_email" type="email" autocomplete="username" />
                                </FormField>

                                <div class="grid gap-4 sm:grid-cols-2">
                                    <FormField v-slot="{ attrs }" id="admin_password" label="Passwort" :error="fieldError('admin_password')">
                                        <Input v-bind="attrs" v-model="form.admin_password" type="password" autocomplete="new-password" />
                                    </FormField>

                                    <FormField
                                        v-slot="{ attrs }"
                                        id="admin_password_confirmation"
                                        label="Passwort bestätigen"
                                        :error="fieldError('admin_password_confirmation')"
                                    >
                                        <Input
                                            v-bind="attrs"
                                            v-model="form.admin_password_confirmation"
                                            type="password"
                                            autocomplete="new-password"
                                        />
                                    </FormField>
                                </div>
                            </template>

                            <!-- Step 2: organization and first registry -->
                            <template v-if="step === 1">
                                <FormField
                                    v-slot="{ attrs }"
                                    id="organization_name"
                                    label="Organisation"
                                    hint="Betreiber-Organisation dieser Instanz — sie erhält den Admin-Zugriff."
                                    :error="fieldError('organization_name')"
                                >
                                    <Input v-bind="attrs" v-model="form.organization_name" placeholder="Meine Firma" />
                                </FormField>

                                <div class="grid gap-4 sm:grid-cols-2">
                                    <FormField v-slot="{ attrs }" id="registry_name" label="Erste Registry" :error="fieldError('registry_name')">
                                        <Input v-bind="attrs" v-model="form.registry_name" placeholder="Interne Pakete" />
                                    </FormField>

                                    <FormField v-slot="{ attrs }" id="registry_slug" label="Slug" :error="fieldError('registry_slug')">
                                        <Input v-bind="attrs" v-model="form.registry_slug" placeholder="interne-pakete" @input="slugTouched = true" />
                                    </FormField>
                                </div>

                                <p class="-mt-2 text-[12.5px] text-muted-foreground">
                                    Erreichbar unter <code class="font-mono break-all">{{ registryPreview }}</code> — das erste Segment wird aus dem
                                    Organisationsnamen abgeleitet.
                                </p>

                                <SwitchField
                                    id="registry_public"
                                    v-model="form.registry_public"
                                    side="start"
                                    label="Öffentlich lesbar (ohne Token)"
                                />
                            </template>

                            <!-- Step 3: mail -->
                            <template v-if="step === 2">
                                <FormField v-slot="{ attrs }" id="mailer" label="Versand" :error="fieldError('mailer')">
                                    <SelectField v-bind="attrs" v-model="form.mailer" :options="mailerOptions" />
                                </FormField>

                                <div class="grid gap-4 sm:grid-cols-2">
                                    <FormField v-slot="{ attrs }" id="from_address" label="Absender-Adresse" :error="fieldError('from_address')">
                                        <Input v-bind="attrs" v-model="form.from_address" type="email" placeholder="noreply@example.com" />
                                    </FormField>

                                    <FormField v-slot="{ attrs }" id="from_name" label="Absender-Name" :error="fieldError('from_name')">
                                        <Input v-bind="attrs" v-model="form.from_name" />
                                    </FormField>
                                </div>

                                <template v-if="form.mailer === 'smtp'">
                                    <div class="grid gap-4 sm:grid-cols-2">
                                        <FormField v-slot="{ attrs }" id="smtp_host" label="Host" :error="fieldError('smtp_host')">
                                            <Input v-bind="attrs" v-model="form.smtp_host" placeholder="smtp.example.com" />
                                        </FormField>

                                        <FormField v-slot="{ attrs }" id="smtp_port" label="Port" :error="fieldError('smtp_port')">
                                            <Input v-bind="attrs" v-model="form.smtp_port" type="number" />
                                        </FormField>
                                    </div>

                                    <FormField v-slot="{ attrs }" id="smtp_encryption" label="Verschlüsselung" :error="fieldError('smtp_encryption')">
                                        <SelectField v-bind="attrs" v-model="encryption" :options="encryptionOptions" />
                                    </FormField>

                                    <div class="grid gap-4 sm:grid-cols-2">
                                        <FormField v-slot="{ attrs }" id="smtp_username" label="Benutzername" :error="fieldError('smtp_username')">
                                            <Input v-bind="attrs" v-model="form.smtp_username" autocomplete="off" />
                                        </FormField>

                                        <FormField v-slot="{ attrs }" id="smtp_password" label="Passwort" :error="fieldError('smtp_password')">
                                            <Input v-bind="attrs" v-model="form.smtp_password" type="password" autocomplete="off" />
                                        </FormField>
                                    </div>
                                </template>

                                <template v-if="form.mailer === 'postal'">
                                    <FormField v-slot="{ attrs }" id="postal_domain" label="Postal-Server-URL" :error="fieldError('postal_domain')">
                                        <Input v-bind="attrs" v-model="form.postal_domain" placeholder="https://postal.example.com" />
                                    </FormField>

                                    <FormField v-slot="{ attrs }" id="postal_key" label="API-Credential" :error="fieldError('postal_key')">
                                        <Input v-bind="attrs" v-model="form.postal_key" type="password" autocomplete="off" />
                                    </FormField>
                                </template>

                                <!-- Verifying the backend here beats discovering it is broken when the
                                     first password-reset mail silently fails to arrive. -->
                                <div class="border-t border-dashed border-border pt-4">
                                    <FormField v-slot="{ attrs }" id="test_recipient" label="Testmail an (optional)">
                                        <div class="flex gap-2">
                                            <Input
                                                v-bind="attrs"
                                                v-model="testRecipient"
                                                type="email"
                                                placeholder="admin@example.com"
                                                class="flex-1"
                                                @keydown.enter.prevent="onTestRecipientEnter"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                :loading="testingMail"
                                                :disabled="!testRecipient"
                                                @click="sendTestMail"
                                            >
                                                Testmail senden
                                            </Button>
                                        </div>
                                    </FormField>
                                    <Callout v-if="mailTestResult" :tone="mailTestResult.ok ? 'success' : 'danger'" role="status" class="mt-3">
                                        {{ mailTestResult.message }}
                                    </Callout>
                                </div>
                            </template>

                            <!-- Step 4: storage -->
                            <template v-if="step === 3">
                                <FormField
                                    v-slot="{ attrs }"
                                    id="storage_driver"
                                    label="Treiber"
                                    hint="Ablage der Paket-Artefakte. Lokal benötigt ein persistentes Volume."
                                    :error="fieldError('storage_driver')"
                                >
                                    <SelectField v-bind="attrs" v-model="form.storage_driver" :options="storageOptions" />
                                </FormField>

                                <template v-if="form.storage_driver === 's3'">
                                    <div class="grid gap-4 sm:grid-cols-2">
                                        <FormField v-slot="{ attrs }" id="storage_key" label="Access-Key" :error="fieldError('storage_key')">
                                            <Input v-bind="attrs" v-model="form.storage_key" autocomplete="off" />
                                        </FormField>

                                        <FormField v-slot="{ attrs }" id="storage_secret" label="Secret-Key" :error="fieldError('storage_secret')">
                                            <Input v-bind="attrs" v-model="form.storage_secret" type="password" autocomplete="off" />
                                        </FormField>

                                        <FormField v-slot="{ attrs }" id="storage_region" label="Region" :error="fieldError('storage_region')">
                                            <Input v-bind="attrs" v-model="form.storage_region" placeholder="eu-central-1" autocomplete="off" />
                                        </FormField>

                                        <FormField v-slot="{ attrs }" id="storage_bucket" label="Bucket" :error="fieldError('storage_bucket')">
                                            <Input v-bind="attrs" v-model="form.storage_bucket" autocomplete="off" />
                                        </FormField>
                                    </div>

                                    <FormField
                                        v-slot="{ attrs }"
                                        id="storage_endpoint"
                                        label="Endpoint (optional)"
                                        :error="fieldError('storage_endpoint')"
                                    >
                                        <Input
                                            v-bind="attrs"
                                            v-model="form.storage_endpoint"
                                            placeholder="https://minio.example.com"
                                            autocomplete="off"
                                        />
                                    </FormField>

                                    <FormField
                                        v-slot="{ attrs }"
                                        id="storage_url"
                                        label="Öffentliche URL (optional)"
                                        :error="fieldError('storage_url')"
                                    >
                                        <Input v-bind="attrs" v-model="form.storage_url" placeholder="https://cdn.example.com" autocomplete="off" />
                                    </FormField>

                                    <SwitchField
                                        id="storage_use_path_style"
                                        v-model="form.storage_use_path_style"
                                        side="start"
                                        label="Path-Style-Endpoint verwenden"
                                    />
                                </template>

                                <p class="text-sm text-muted-foreground">
                                    E-Mail und Speicher lassen sich später jederzeit unter
                                    <strong class="font-semibold text-foreground">Verwaltung</strong>
                                    ändern.
                                </p>
                            </template>
                        </CardContent>
                    </Card>

                    <div class="mt-5 flex items-center justify-between gap-2">
                        <Button type="button" variant="outline" :disabled="step === 0" @click="goTo(step - 1)">Zurück</Button>

                        <Button v-if="!isLastStep" key="next" type="submit">Weiter</Button>
                        <Button v-else key="finish" type="submit" :loading="form.processing">Einrichtung abschließen</Button>
                    </div>
                </form>
            </template>
        </main>
    </div>
</template>
