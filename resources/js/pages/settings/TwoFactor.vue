<script setup lang="ts">
import LabelScope from '@/components/kontorfix/LabelScope.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { settingsCrumbs } from '@/lib/settingsNav';
import { Head, useForm, usePage } from '@inertiajs/vue3';
import { Badge, Button, Callout, CopyButton, CopyField, FormField, PinField, SettingsBlock, SettingsCard } from '@noix-dev/brix-vue';
import { QrCode } from '@noix-dev/brix-vue/qr-code';
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { proofPayload } from './account';
import PasswordProofDialog from './partials/PasswordProofDialog.vue';
import { downloadTextFile, groupSecret, RECOVERY_FILE_NAME, recoveryCodesText, TWO_FACTOR_COPY as COPY, twoFactorState, type TwoFactorSetup } from './security';

const props = defineProps<{
    enabled: boolean;
    confirmed: boolean;
    setup: TwoFactorSetup | null;
}>();

const state = computed(() => twoFactorState(props));
const badgeTone = { off: 'neutral', setup: 'warning', active: 'success' } as const;

// `errors.two_factor` is a key the form's own fields do not name.
const page = usePage();
const pageErrors = computed(() => page.props.errors as Record<string, string | undefined>);

const enableForm = useForm({});

function enable() {
    enableForm.post(route('two-factor.enable'), { preserveScroll: true });
}

const confirmForm = useForm({ code: '' });
const pin = useTemplateRef<{ focus: () => void }>('pin');

function confirm() {
    confirmForm.post(route('two-factor.confirm'), {
        preserveScroll: true,
        onError: () => {
            confirmForm.reset('code');
            void nextTick(() => pin.value?.focus());
        },
    });
}

function saveCodes(codes: string[]) {
    downloadTextFile(recoveryCodesText(codes), RECOVERY_FILE_NAME);
}

// Both dialogs end in the same request: `DELETE two-factor.disable` with the password as typed.
const dialog = ref<'disable' | 'cancel' | null>(null);
const proofForm = useForm({ password: '' });

function openDialog(which: 'disable' | 'cancel') {
    proofForm.reset();
    proofForm.clearErrors();
    dialog.value = which;
}

function setOpen(which: 'disable' | 'cancel', open: boolean) {
    if (open || proofForm.processing) return;
    if (dialog.value === which) dialog.value = null;
    proofForm.reset();
    proofForm.clearErrors();
}

function disable(which: 'disable' | 'cancel') {
    proofForm.transform((data) => proofPayload(data.password)).delete(route('two-factor.disable'), {
        preserveScroll: true,
        onSuccess: () => {
            if (dialog.value === which) dialog.value = null;
        },
        onFinish: () => proofForm.reset('password'),
    });
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/two-factor')">
        <SettingsLayout>
            <SettingsCard :title="COPY.card" :description="COPY.lead">
                <template #badge>
                    <Badge :tone="badgeTone[state]">{{ COPY.badge[state] }}</Badge>
                </template>

                <template v-if="state === 'off'">
                    <SettingsBlock class="flex flex-col gap-3">
                        <Callout tone="info" :title="COPY.off.title">{{ COPY.off.body }}</Callout>
                        <Callout v-if="pageErrors.two_factor" tone="danger" role="alert">{{ pageErrors.two_factor }}</Callout>
                        <div>
                            <Button type="button" :disabled="enableForm.processing" :loading="enableForm.processing" @click="enable">
                                {{ enableForm.processing ? COPY.enabling : COPY.enable }}
                            </Button>
                        </div>
                    </SettingsBlock>
                </template>

                <template v-else-if="state === 'setup' && setup">
                    <SettingsBlock>
                        <Callout tone="info">{{ COPY.scan }}</Callout>
                    </SettingsBlock>
                    <SettingsBlock class="flex flex-col gap-3">
                        <div>
                            <p class="text-[13.5px] font-medium">{{ COPY.qr.label }}</p>
                            <p class="mt-0.5 text-xs text-muted-foreground">{{ COPY.qr.hint }}</p>
                        </div>
                        <LabelScope :labels="{ qrCodeFailed: COPY.qr.failed }">
                            <QrCode :value="setup.otpauthUrl" :label="COPY.qr.aria" :size="200" />
                        </LabelScope>
                    </SettingsBlock>
                    <SettingsBlock class="flex flex-col gap-3">
                        <div>
                            <p class="text-[13.5px] font-medium">{{ COPY.secret.label }}</p>
                            <p class="mt-0.5 text-xs text-muted-foreground">{{ COPY.secret.hint }}</p>
                        </div>
                        <!-- W1: the data-slot overrides below target brix's internal copy-field-box/copy-field-value slots; drop them when CopyField `wrap` is released. -->
                        <CopyField
                            :value="setup.secret"
                            :display="groupSecret(setup.secret)"
                            :label="COPY.secret.label"
                            class="min-w-0 max-w-[420px] [&_[data-slot=copy-field-box]]:h-auto [&_[data-slot=copy-field-box]]:min-h-9 [&_[data-slot=copy-field-box]]:py-1 [&_[data-slot=copy-field-value]]:break-words [&_[data-slot=copy-field-value]]:overflow-visible [&_[data-slot=copy-field-value]]:whitespace-normal"
                        />
                    </SettingsBlock>
                    <SettingsBlock class="flex flex-col gap-3">
                        <div>
                            <p class="text-[13.5px] font-medium">{{ COPY.codes.label }}</p>
                            <p class="mt-0.5 text-xs text-muted-foreground">{{ COPY.codes.hint }}</p>
                        </div>
                        <ul class="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-6 gap-y-1 rounded-lg bg-muted p-3 font-mono text-sm">
                            <li v-for="recoveryCode in setup.recoveryCodes" :key="recoveryCode" class="whitespace-nowrap">{{ recoveryCode }}</li>
                        </ul>
                        <div class="flex flex-wrap gap-2">
                            <CopyButton :value="recoveryCodesText(setup.recoveryCodes)" :label="COPY.codes.copyAll" labelled />
                            <Button type="button" variant="outline" size="sm" @click="saveCodes(setup.recoveryCodes)">{{ COPY.codes.save }}</Button>
                        </div>
                    </SettingsBlock>
                    <form id="two-factor-confirm" @submit.prevent="confirm">
                        <SettingsBlock>
                            <FormField v-slot="{ attrs }" :label="COPY.code.label" :hint="COPY.code.hint" :error="confirmForm.errors.code">
                                <PinField
                                    v-bind="attrs"
                                    ref="pin"
                                    v-model="confirmForm.code"
                                    :length="6"
                                    :masked="false"
                                    variant="boxes"
                                    autocomplete="one-time-code"
                                    name="code"
                                />
                            </FormField>
                        </SettingsBlock>
                    </form>
                </template>

                <template v-else>
                    <SettingsBlock class="flex flex-col items-start gap-3">
                        <p class="text-sm">{{ COPY.active }}</p>
                        <Button type="button" variant="destructive" @click="openDialog('disable')">{{ COPY.disable }}</Button>
                    </SettingsBlock>
                </template>
                <template v-if="state === 'setup'" #footer>
                    <SettingsBlock class="flex items-center justify-between gap-3 border-t first:border-t">
                        <Button type="button" variant="ghost" @click="openDialog('cancel')">{{ COPY.cancelDialog.open }}</Button>
                        <Button type="submit" form="two-factor-confirm" :loading="confirmForm.processing">{{ COPY.confirm }}</Button>
                    </SettingsBlock>
                </template>
            </SettingsCard>

            <PasswordProofDialog
                v-model:password="proofForm.password"
                :open="dialog === 'disable'"
                :title="COPY.disableDialog.title"
                :description="COPY.disableDialog.description"
                :confirm-label="COPY.disableDialog.confirm"
                :busy="proofForm.processing"
                :error="proofForm.errors.password"
                @update:open="setOpen('disable', $event)"
                @submit="disable('disable')"
            />
            <PasswordProofDialog
                v-model:password="proofForm.password"
                :open="dialog === 'cancel'"
                :title="COPY.cancelDialog.title"
                :description="COPY.cancelDialog.description"
                :confirm-label="COPY.cancelDialog.confirm"
                :cancel-label="COPY.cancelDialog.back"
                :busy="proofForm.processing"
                :error="proofForm.errors.password"
                @update:open="setOpen('cancel', $event)"
                @submit="disable('cancel')"
            />
        </SettingsLayout>
    </AppLayout>
</template>
