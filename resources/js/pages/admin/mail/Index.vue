<script setup lang="ts">
import { useSettingsProbe } from '@/composables/useSettingsProbe';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { saveBarClass } from '@/pages/admin/saveBar';
import { Head, useForm } from '@inertiajs/vue3';
import { Badge, Button, Callout, Input, PageHeader, SaveBar, SegmentedChoice, SelectField, SettingsCard, SettingsRow } from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
import { MAIL_COPY as COPY, mailPayload, toMailForm, type Encryption, type MailForm, type Mailer, type MailSettings } from './mail';

/**
 * „E-Mail“ (V108–V110): the driver and the sender, then the SMTP or Postal card of the chosen
 * driver, in one form with one SaveBar. While the stored driver delivers nothing a warning stands
 * above the cards. The Testmail card sits outside the form: it sends the entered, unsaved values.
 * Every save sends every field; an empty secret keeps the stored one.
 */
const props = defineProps<{
    settings: MailSettings;
    // Whether the stored transport puts mail in front of a recipient (false for `log`).
    delivers: boolean;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: COPY.title, href: route('admin.mail.show') }];

// No remember key: a typed secret must not land in the history state.
const form = useForm<MailForm>(toMailForm(props.settings));

// The form-field errors the last test set: kept apart so they neither read as a failed save in
// the SaveBar nor outlive the result they came with.
const probeErrorKeys = ref<(keyof MailForm)[]>([]);

const saveState = computed(() => {
    if (form.processing) {
        return 'saving';
    }
    if (Object.keys(form.errors).some((key) => !probeErrorKeys.value.includes(key as keyof MailForm))) {
        return 'error';
    }
    if (form.isDirty) {
        return 'dirty';
    }
    return form.recentlySuccessful ? 'saved' : 'clean';
});

function submit() {
    probeErrorKeys.value = [];
    form.transform(mailPayload).put(route('admin.mail.update'), {
        preserveScroll: true,
        onSuccess: () => {
            form.smtp_password = '';
            form.postal_key = '';
            form.defaults();
        },
    });
}

function discard() {
    form.reset();
    form.clearErrors();
    probeErrorKeys.value = [];
}

const recipient = ref(props.settings.from_address ?? '');
const { running, outcome, run, clear } = useSettingsProbe(COPY.failed);
const recipientError = computed(() => outcome.value?.fieldErrors.recipient);

function dropProbeErrors() {
    if (probeErrorKeys.value.length > 0) {
        form.clearErrors(...probeErrorKeys.value);
        probeErrorKeys.value = [];
    }
}

async function sendTest() {
    dropProbeErrors();
    await run(route('admin.mail.test'), { ...mailPayload(form.data()), recipient: recipient.value });

    const fieldErrors = outcome.value?.fieldErrors ?? {};
    const keys = (Object.keys(fieldErrors) as (keyof MailForm | 'recipient')[]).filter((key): key is keyof MailForm => key in form.data());
    if (keys.length > 0) {
        form.setError(Object.fromEntries(keys.map((key) => [key, fieldErrors[key]])) as Partial<Record<keyof MailForm, string>>);
        probeErrorKeys.value = keys;
    }
}

// A result speaks for the values it was sent with: any edit takes it, and its field errors, away.
watch(
    [() => form.data(), recipient],
    () => {
        clear();
        dropProbeErrors();
    },
    { deep: true },
);
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex max-w-4xl flex-1 flex-col gap-6 p-4">
            <PageHeader :title="COPY.title" />

            <Callout v-if="!props.delivers" tone="warning" :title="COPY.banner.title">{{ COPY.banner.body }}</Callout>

            <form class="flex flex-col gap-4" @submit.prevent="submit">
                <SettingsCard :title="COPY.sections.sending">
                    <SettingsRow :label="COPY.driver" :error="form.errors.mailer">
                        <template #default="{ attrs }">
                            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                                <SegmentedChoice
                                    :aria-labelledby="attrs['aria-labelledby']"
                                    :aria-describedby="attrs['aria-describedby']"
                                    :group-label="COPY.driver"
                                    :model-value="form.mailer"
                                    :options="COPY.drivers"
                                    @update:model-value="form.mailer = $event as Mailer"
                                />
                                <p v-if="form.mailer === 'log'" class="text-xs text-muted-foreground">{{ COPY.logHint }}</p>
                            </div>
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.fromAddress" :error="form.errors.from_address">
                        <template #default="{ attrs }">
                            <Input
                                v-bind="attrs"
                                v-model="form.from_address"
                                type="email"
                                :placeholder="COPY.fromAddressPlaceholder"
                                autocomplete="off"
                            />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.fromName" :error="form.errors.from_name">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.from_name" :placeholder="COPY.fromNamePlaceholder" autocomplete="off" />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SettingsCard v-if="form.mailer === 'smtp'" :title="COPY.sections.smtp">
                    <SettingsRow :label="COPY.host" :error="form.errors.smtp_host">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.smtp_host" :placeholder="COPY.hostPlaceholder" autocomplete="off" />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.port" :error="form.errors.smtp_port">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model.number="form.smtp_port" type="number" autocomplete="off" class="max-w-32" />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.encryption" :error="form.errors.smtp_encryption">
                        <template #default="{ attrs }">
                            <SelectField
                                v-bind="attrs"
                                :model-value="form.smtp_encryption"
                                :options="COPY.encryptions"
                                @update:model-value="form.smtp_encryption = $event as Encryption"
                            />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.username" :error="form.errors.smtp_username">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.smtp_username" autocomplete="off" />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.password" :error="form.errors.smtp_password">
                        <template #label-aside>
                            <Badge v-if="props.settings.has_smtp_password" tone="success">{{ COPY.secretSet }}</Badge>
                        </template>
                        <template #default="{ attrs }">
                            <Input
                                v-bind="attrs"
                                v-model="form.smtp_password"
                                type="password"
                                autocomplete="off"
                                :placeholder="COPY.secretPlaceholder"
                            />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SettingsCard v-if="form.mailer === 'postal'" :title="COPY.sections.postal">
                    <SettingsRow :label="COPY.postalDomain" :error="form.errors.postal_domain">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model="form.postal_domain" :placeholder="COPY.postalDomainPlaceholder" autocomplete="off" />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.postalKey" :hint="COPY.postalNote" :error="form.errors.postal_key">
                        <template #label-aside>
                            <Badge v-if="props.settings.has_postal_key" tone="success">{{ COPY.secretSet }}</Badge>
                        </template>
                        <template #default="{ attrs }">
                            <Input
                                v-bind="attrs"
                                v-model="form.postal_key"
                                type="password"
                                autocomplete="off"
                                :placeholder="COPY.secretPlaceholder"
                            />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SaveBar :state="saveState" :class="saveBarClass(saveState)" :error="COPY.invalid" @discard="discard" />
            </form>

            <SettingsCard :title="COPY.sections.test" :description="COPY.testLead">
                <SettingsRow :label="COPY.recipient" :error="recipientError">
                    <template #default="{ attrs }">
                        <div class="flex min-w-0 flex-1 flex-col gap-3">
                            <div class="flex min-w-0 flex-wrap gap-2">
                                <Input
                                    v-bind="attrs"
                                    v-model="recipient"
                                    type="email"
                                    :placeholder="COPY.recipientPlaceholder"
                                    autocomplete="off"
                                    class="min-w-48 flex-1"
                                />
                                <Button type="button" variant="outline" :loading="running" :disabled="!recipient" @click="sendTest">
                                    {{ running ? COPY.sending : COPY.send }}
                                </Button>
                            </div>
                            <Callout
                                v-if="outcome"
                                :tone="outcome.tone"
                                :title="outcome.title"
                                :role="outcome.tone === 'danger' ? 'alert' : 'status'"
                                class="min-w-0 [overflow-wrap:break-word]"
                            >
                                <template v-if="outcome.message">{{ outcome.message }}</template>
                                <template v-else-if="outcome.tone === 'success' && form.isDirty">{{ COPY.unsaved }}</template>
                            </Callout>
                        </div>
                    </template>
                </SettingsRow>
            </SettingsCard>
        </div>
    </AppLayout>
</template>
