<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, PageHeader } from '@noix-dev/brix-vue';
import { computed, provide, ref } from 'vue';
import Form from './Form.vue';
import {
    canChooseSourceMode,
    initialSourceMode,
    isGitMode as computeIsGitMode,
    isMirrorMode as computeIsMirrorMode,
    packageFormKey,
    type GitCredentialOption,
    type GroupOption,
    type MirrorSourceOption,
    type PackageFormData,
    type ProbeResult,
    type SourceModeMap,
} from './packageForm';

const props = defineProps<{
    groups: GroupOption[];
    registryTypes: string[];
    gitCredentials: GitCredentialOption[];
    mirrorSources: MirrorSourceOption[];
    sourceModes: SourceModeMap;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Pakete', href: route('admin.packages.index') },
    { title: 'Hinzufügen', href: route('admin.packages.create') },
];

// The form starts on Composer, so it starts on Composer's default mode (git). It used to start
// on `publish`, which Composer refuses: a Composer submit without touching Typ or Quelle then
// failed on a `source_mode` error no field showed.
const form = useForm<PackageFormData>({
    type: 'composer',
    source_mode: initialSourceMode(props.sourceModes, 'composer') as PackageFormData['source_mode'],
    name: '',
    repository_url: '',
    is_private: false,
    repository_token: '',
    git_credential_id: '',
    mirror_source_id: '',
    mirror_name: '',
    group_ids: [],
});

provide(packageFormKey, form);

// Shared with Form.vue via v-model (see packageForm.ts) — the probe button lives there, but
// the submit button's disabled state and the probe-first gate below both need to read it too.
const probeResult = ref<ProbeResult | null>(null);

const isGitMode = computed(() => computeIsGitMode(props.sourceModes, form.type, form.source_mode));
const isMirrorMode = computed(() => computeIsMirrorMode(props.sourceModes, form.type, form.source_mode));

// A package with no registry is invisible to its own creator and burns its name
// instance-wide, so at least one is mandatory. The server enforces this (StorePackageRequest);
// this only spares the operator the round trip. Mirror mode is gated on the same probe-first
// rule as git mode — both point at an address outside this instance, and creating the package
// before confirming it resolves there would be indistinguishable from a typo in the name.
const canSubmit = computed(
    () => form.name.trim() !== '' && form.group_ids.length > 0 && ((!isGitMode.value && !isMirrorMode.value) || probeResult.value?.ok === true),
);

function submit() {
    // Enforce the probe-first gate here too — not only via the disabled button — so a
    // git-sourced package (Composer, or an npm/Python git mirror) can never be created by
    // pressing Enter before „Prüfen" succeeded.
    // `loading` keeps the button focusable, so a second Enter while the request runs is
    // refused here rather than by a disabled button.
    if (!canSubmit.value || form.processing) {
        return;
    }
    form
        // The source switch is only rendered when canChooseSourceMode is true (Docker has
        // exactly one allowed mode). Drop the field entirely for such a type rather than send
        // a value the user never had a chance to touch: the server rejects any explicitly
        // submitted mode a type doesn't allow (StorePackageRequest /
        // PackageSourceMode::allowedFor).
        .transform((data) => (canChooseSourceMode(props.sourceModes, data.type) ? data : { ...data, source_mode: undefined }))
        .post(route('admin.packages.store'));
}
</script>

<template>
    <Head title="Paket hinzufügen" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
                <PageHeader title="Paket hinzufügen" />

                <form class="space-y-4" @submit.prevent="submit">
                    <Form
                        :groups="props.groups"
                        :registry-types="props.registryTypes"
                        :git-credentials="props.gitCredentials"
                        :mirror-sources="props.mirrorSources"
                        :source-modes="props.sourceModes"
                        v-model:probe-result="probeResult"
                    />

                    <div class="flex justify-end gap-2">
                        <Button as-child variant="outline">
                            <Link :href="route('admin.packages.index')">Abbrechen</Link>
                        </Button>
                        <Button type="submit" :loading="form.processing" :disabled="!canSubmit">Anlegen</Button>
                    </div>
                </form>
            </div>
        </div>
    </AppLayout>
</template>
