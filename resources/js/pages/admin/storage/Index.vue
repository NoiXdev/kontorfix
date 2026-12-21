<script setup lang="ts">
import { useProbeFieldErrors } from '@/composables/useProbeFieldErrors';
import { useSettingsProbe } from '@/composables/useSettingsProbe';
import { PROBE_UNSAVED } from '@/lib/settingsProbe';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { focusLastHeading, saveBarClass } from '@/pages/admin/saveBar';
import { Head, useForm } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
    ConfirmDialog,
    Input,
    PageHeader,
    SaveBar,
    SegmentedChoice,
    SettingsBlock,
    SettingsCard,
    SettingsRow,
    Switch,
} from '@noix-dev/brix-vue';
import { computed, ref, watch, useTemplateRef } from 'vue';
import {
    needsStorageConfirm,
    STORAGE_COPY as COPY,
    storagePayload,
    storageTarget,
    toStorageForm,
    type Driver,
    type StorageForm,
    type StorageSettings,
} from './storage';

/**
 * „Speicher“ (V110, V112, V113): the driver and, for S3, its access in one card with one SaveBar.
 * A save that changes the driver, or the bucket while S3 stays, asks first (W2); declining sends
 * nothing. The Verbindungstest card sits outside the form: it tests the entered, unsaved values.
 * Every save sends every field; an empty secret keeps the stored one.
 */
const props = defineProps<{
    settings: StorageSettings;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: COPY.title, href: route('admin.storage.show') }];

// The driver hint's id: the choice names it in `aria-describedby`. The hint is always drawn.
const DRIVER_HINT_ID = 'storage-driver-hint';

// The values of the last load or save: the confirmation measures against them, so they move on
// with each successful save.
const initial = ref<StorageForm>(toStorageForm(props.settings));

// No remember key: a typed secret must not land in the history state.
const form = useForm<StorageForm>(toStorageForm(props.settings));

// The test's field errors are kept apart from a save's: see useProbeFieldErrors.
const probeErrors = useProbeFieldErrors(form);

const saveForm = useTemplateRef<HTMLFormElement>('saveForm');

const saveState = computed(() => {
    if (form.processing) {
        return 'saving';
    }
    if (probeErrors.hasSaveErrors.value) {
        return 'error';
    }
    if (form.isDirty) {
        return 'dirty';
    }
    return form.recentlySuccessful ? 'saved' : 'clean';
});

const confirmOpen = ref(false);
// Set when the dialog opens and kept while it closes, so its subject does not change under it.
const confirmTarget = ref('');

function send() {
    probeErrors.forget();
    form.transform(storagePayload).put(route('admin.storage.update'), {
        preserveScroll: true,
        onSuccess: () => {
            form.secret = '';
            form.defaults();
            initial.value = { ...form.data() };
        },
        onFinish: () => {
            confirmOpen.value = false;
        },
    });
}

function submit() {
    if (needsStorageConfirm(initial.value, form.data())) {
        confirmTarget.value = storageTarget(form.data());
        confirmOpen.value = true;

        return;
    }
    send();
}

function discard() {
    form.reset();
    form.clearErrors();
    probeErrors.forget();
}

const { running, outcome, run, clear } = useSettingsProbe(COPY.failed);

async function runTest() {
    probeErrors.drop();
    await run(route('admin.storage.test'), storagePayload(form.data()));

    probeErrors.apply(outcome.value?.fieldErrors ?? {});
}

// A result speaks for the values it was sent with: any edit takes it, and its field errors, away.
watch(
    () => form.data(),
    () => {
        clear();
        probeErrors.drop();
    },
    { deep: true },
);
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex max-w-4xl flex-1 flex-col gap-6 p-4">
            <PageHeader :title="COPY.title" />

            <form ref="saveForm" class="flex flex-col gap-4" @submit.prevent="submit">
                <SettingsCard :title="COPY.card">
                    <template #badge>
                        <Badge v-if="form.isDirty" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.driver" :error="form.errors.driver" group>
                        <template #default="{ attrs, invalid }">
                            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                                <SegmentedChoice
                                    :aria-labelledby="attrs['aria-labelledby']"
                                    :aria-invalid="invalid || undefined"
                                    :aria-describedby="[attrs['aria-describedby'], DRIVER_HINT_ID].filter(Boolean).join(' ')"
                                    :group-label="COPY.driver"
                                    :model-value="form.driver"
                                    :options="COPY.drivers"
                                    @update:model-value="form.driver = $event as Driver"
                                />
                                <p :id="DRIVER_HINT_ID" class="text-xs text-muted-foreground">{{ COPY.driverHints[form.driver] }}</p>
                            </div>
                        </template>
                    </SettingsRow>

                    <template v-if="form.driver === 's3'">
                        <SettingsRow :label="COPY.key" :error="form.errors.key">
                            <template #default="{ attrs }">
                                <Input v-bind="attrs" v-model="form.key" autocomplete="off" />
                            </template>
                        </SettingsRow>
                        <SettingsRow :label="COPY.secret" :error="form.errors.secret">
                            <template #label-aside>
                                <Badge v-if="props.settings.has_secret" tone="success">{{ COPY.secretSet }}</Badge>
                            </template>
                            <template #default="{ attrs }">
                                <Input
                                    v-bind="attrs"
                                    v-model="form.secret"
                                    type="password"
                                    autocomplete="off"
                                    :placeholder="COPY.secretPlaceholder"
                                />
                            </template>
                        </SettingsRow>
                        <SettingsRow :label="COPY.region" :error="form.errors.region">
                            <template #default="{ attrs }">
                                <Input v-bind="attrs" v-model="form.region" :placeholder="COPY.regionPlaceholder" autocomplete="off" />
                            </template>
                        </SettingsRow>
                        <SettingsRow :label="COPY.bucket" :error="form.errors.bucket">
                            <template #default="{ attrs }">
                                <Input v-bind="attrs" v-model="form.bucket" autocomplete="off" />
                            </template>
                        </SettingsRow>
                        <SettingsRow :label="COPY.endpoint" :hint="COPY.endpointHint" :error="form.errors.endpoint">
                            <template #default="{ attrs }">
                                <Input v-bind="attrs" v-model="form.endpoint" :placeholder="COPY.endpointPlaceholder" autocomplete="off" />
                            </template>
                        </SettingsRow>
                        <SettingsRow :label="COPY.url" :hint="COPY.urlHint" :error="form.errors.url">
                            <template #default="{ attrs }">
                                <Input v-bind="attrs" v-model="form.url" :placeholder="COPY.urlPlaceholder" autocomplete="off" />
                            </template>
                        </SettingsRow>
                        <SettingsRow :label="COPY.pathStyle" :error="form.errors.use_path_style" align="end">
                            <template #default="{ attrs }">
                                <Switch v-bind="attrs" v-model="form.use_path_style" />
                            </template>
                        </SettingsRow>
                    </template>
                </SettingsCard>

                <SaveBar
                    :state="saveState"
                    :class="saveBarClass(saveState)"
                    :error="COPY.invalid"
                    @discard="discard"
                    @focus-lost="focusLastHeading(saveForm)"
                />
            </form>

            <SettingsCard :title="COPY.test" :description="COPY.testLead">
                <SettingsBlock class="flex min-w-0 flex-col gap-3">
                    <div class="flex justify-end">
                        <Button type="button" variant="outline" :loading="running" :disabled="running" @click="runTest">
                            {{ running ? COPY.running : COPY.run }}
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
                        <template v-else-if="outcome.tone === 'success' && form.isDirty">{{ PROBE_UNSAVED }}</template>
                    </Callout>
                </SettingsBlock>
            </SettingsCard>

            <ConfirmDialog
                v-model:open="confirmOpen"
                :title="COPY.confirm.title"
                :subject="confirmTarget"
                :description="COPY.confirm.description"
                :warning="COPY.confirm.warning"
                :confirm-label="COPY.confirm.confirmLabel"
                :busy="form.processing"
                @confirm="send"
            />
        </div>
    </AppLayout>
</template>
