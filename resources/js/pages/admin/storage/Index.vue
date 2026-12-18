<script setup lang="ts">
import { useSettingsProbe } from '@/composables/useSettingsProbe';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { saveBarClass } from '@/pages/admin/saveBar';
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
    SettingsCard,
    SettingsRow,
    Switch,
} from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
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

// The values of the last load or save: the confirmation measures against them, so they move on
// with each successful save.
const initial = ref<StorageForm>(toStorageForm(props.settings));

// No remember key: a typed secret must not land in the history state.
const form = useForm<StorageForm>(toStorageForm(props.settings));

// The form-field errors the last test set: kept apart so they neither read as a failed save in
// the SaveBar nor outlive the result they came with.
const probeErrorKeys = ref<(keyof StorageForm)[]>([]);

const saveState = computed(() => {
    if (form.processing) {
        return 'saving';
    }
    if (Object.keys(form.errors).some((key) => !probeErrorKeys.value.includes(key as keyof StorageForm))) {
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
    probeErrorKeys.value = [];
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
    probeErrorKeys.value = [];
}

const { running, outcome, run, clear } = useSettingsProbe(COPY.failed);

function dropProbeErrors() {
    if (probeErrorKeys.value.length > 0) {
        form.clearErrors(...probeErrorKeys.value);
        probeErrorKeys.value = [];
    }
}

async function runTest() {
    dropProbeErrors();
    clear();
    await run(route('admin.storage.test'), storagePayload(form.data()));

    const fieldErrors = outcome.value?.fieldErrors ?? {};
    const keys = Object.keys(fieldErrors).filter((key): key is keyof StorageForm => key in form.data());
    if (keys.length > 0) {
        form.setError(Object.fromEntries(keys.map((key) => [key, fieldErrors[key]])) as Partial<Record<keyof StorageForm, string>>);
        probeErrorKeys.value = keys;
    }
}

// A result speaks for the values it was sent with: any edit takes it, and its field errors, away.
watch(
    () => form.data(),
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

            <form class="flex flex-col gap-4" @submit.prevent="submit">
                <SettingsCard :title="COPY.card">
                    <template #badge>
                        <Badge v-if="form.isDirty" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.driver" :error="form.errors.driver">
                        <template #default="{ attrs }">
                            <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                                <SegmentedChoice
                                    :aria-labelledby="attrs['aria-labelledby']"
                                    :aria-describedby="attrs['aria-describedby']"
                                    :group-label="COPY.driver"
                                    :model-value="form.driver"
                                    :options="COPY.drivers"
                                    @update:model-value="form.driver = $event as Driver"
                                />
                                <p class="text-xs text-muted-foreground">{{ COPY.driverHints[form.driver] }}</p>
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

                <SaveBar :state="saveState" :class="saveBarClass(saveState)" :error="COPY.invalid" @discard="discard" />
            </form>

            <SettingsCard :title="COPY.test" :description="COPY.testLead">
                <div class="flex min-w-0 flex-col gap-3 px-[18px] pt-1.5 pb-3.5">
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
                    </Callout>
                </div>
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
