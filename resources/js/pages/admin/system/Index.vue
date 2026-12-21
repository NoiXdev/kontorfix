<script setup lang="ts">
import { useRegistryTypes } from '@/composables/useRegistryTypes';
import AppLayout from '@/layouts/AppLayout.vue';
import { OCI_AUTO_CREATE_COST, OCI_AUTO_CREATE_LABEL } from '@/pages/admin/ociAutoCreate';
import { type BreadcrumbItem } from '@/types';
import { focusLastHeading, saveBarClass } from '@/pages/admin/saveBar';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Badge, Callout, Checkbox, Input, PageHeader, SaveBar, SelectField, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-vue';
import { ChevronRight } from 'lucide-vue-next';
import { computed, ref, useTemplateRef } from 'vue';
import RiskyChangesDialog from './partials/RiskyChangesDialog.vue';
import {
    changedSections,
    hasUncoveredChanges,
    NO_POLICY,
    riskyChanges,
    SYSTEM_COPY as COPY,
    systemPayload,
    toSystemForm,
    turnedOffTypes,
    typeErrorText,
    type SystemForm,
    type SystemSection,
    type SystemSettings,
} from './system';

/**
 * „Allgemein“ (W3, V103–V107): five cards of instance-wide settings in one form with one SaveBar.
 * A card whose values moved carries „Geändert“. Turning off a type that was on, or widening the
 * share role from `super_admin`, asks first (`RiskyChangesDialog`, W2); declining sends nothing and
 * leaves the form dirty. Every save sends every field.
 */
const props = defineProps<{
    settings: SystemSettings;
    registryTypes: string[];
    retentionPolicies: { id: string; name: string }[];
    // Both values with their German labels, from App\Enums\SharedPackageRole::options().
    // The two cases are stated once, in PHP, because the gate reads the same enum.
    sharedPackageRoles: { value: string; label: string }[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: COPY.title, href: route('admin.system.show') }];

const { label } = useRegistryTypes();

// The values of the last load or save: the cards' „Geändert“, the struck types and the risk check
// all measure against it, so it moves on with each successful save.
const initial = ref<SystemForm>(toSystemForm(props.settings));

const form = useForm<SystemForm>(toSystemForm(props.settings));

const current = computed<SystemForm>(() => ({
    registration_enabled: form.registration_enabled,
    enabled_registry_types: form.enabled_registry_types,
    oci_auto_create_repositories: form.oci_auto_create_repositories,
    retention_policy_id: form.retention_policy_id,
    oci_blob_grace_hours: form.oci_blob_grace_hours,
    shared_package_role: form.shared_package_role,
}));

const changed = computed(() => changedSections(initial.value, current.value));
const isChanged = (section: SystemSection) => changed.value.includes(section);

const retentionOptions = computed(() => [
    { value: NO_POLICY, label: COPY.retention.noPolicy },
    ...props.retentionPolicies.map((policy) => ({ value: policy.id, label: policy.name })),
]);

const offTypes = computed(() => turnedOffTypes(initial.value.enabled_registry_types, form.enabled_registry_types));
const activeCount = computed(() => props.registryTypes.filter((type) => form.enabled_registry_types.includes(type)).length);
const typeErrors = computed(() => typeErrorText(form.errors as Record<string, string>));

function toggleType(type: string, on: boolean) {
    form.enabled_registry_types = on ? [...new Set([...form.enabled_registry_types, type])] : form.enabled_registry_types.filter((t) => t !== type);
}

const saveForm = useTemplateRef<HTMLFormElement>('saveForm');

// As SettingsTab's, except that "dirty" is a card that changed: `form.isDirty` compares in order and
// by type, so a type ticked off and on again, or the grace typed back, would read as unsaved.
const saveState = computed(() => {
    if (form.processing) {
        return 'saving';
    }
    if (Object.keys(form.errors).length > 0) {
        return 'error';
    }
    if (changed.value.length > 0) {
        return 'dirty';
    }
    return form.recentlySuccessful ? 'saved' : 'clean';
});

const moreLinks = [
    { ...COPY.moreLinks.mail, href: route('admin.mail.show') },
    { ...COPY.moreLinks.storage, href: route('admin.storage.show') },
    { ...COPY.moreLinks.sweeper, href: route('admin.oci.sweeper') },
];

const dialogOpen = ref(false);
// Set when the dialog opens and kept while it closes, so its words do not change under it.
const dialogSentences = ref<string[]>([]);
const dialogRest = ref(false);

function send() {
    form.transform(systemPayload).put(route('admin.system.update'), {
        preserveScroll: true,
        onSuccess: () => {
            form.defaults();
            initial.value = { ...current.value, enabled_registry_types: [...form.enabled_registry_types] };
        },
        onFinish: () => {
            dialogOpen.value = false;
        },
    });
}

function submit() {
    const sentences = riskyChanges(initial.value, current.value, label);
    if (sentences.length > 0) {
        dialogSentences.value = sentences;
        dialogRest.value = hasUncoveredChanges(initial.value, current.value);
        dialogOpen.value = true;

        return;
    }
    send();
}

function discard() {
    form.reset();
    form.clearErrors();
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex max-w-4xl flex-1 flex-col gap-6 p-4">
            <PageHeader :title="COPY.heading" :description="COPY.lead" />

            <form ref="saveForm" class="flex flex-col gap-4" @submit.prevent="submit">
                <SettingsCard :title="COPY.access.title">
                    <template #badge>
                        <Badge v-if="isChanged('access')" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.access.registration" :error="form.errors.registration_enabled" align="end">
                        <template #hint>
                            <template v-for="part in COPY.access.registrationHint" :key="part.text">
                                <code v-if="part.code" class="font-mono">{{ part.text }}</code>
                                <template v-else>{{ part.text }}</template>
                            </template>
                        </template>
                        <template #default="{ attrs }">
                            <Switch v-bind="attrs" v-model="form.registration_enabled" />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SettingsCard :title="COPY.types.title" :description="COPY.types.lead">
                    <template #badge>
                        <Badge v-if="isChanged('types')" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.typesLabel" :hint="COPY.typesCount(activeCount, props.registryTypes.length)" :error="typeErrors" group>
                        <template #default="{ attrs }">
                            <div class="flex min-w-0 flex-1 flex-col gap-2">
                                <div
                                    class="flex flex-col gap-2"
                                    role="group"
                                    :aria-labelledby="attrs['aria-labelledby']"
                                    :aria-describedby="attrs['aria-describedby']"
                                >
                                    <div v-for="type in props.registryTypes" :key="type" class="flex min-w-0 items-center gap-2">
                                        <Checkbox
                                            :id="`system-type-${type}`"
                                            :model-value="form.enabled_registry_types.includes(type)"
                                            @update:model-value="toggleType(type, $event)"
                                        />
                                        <label
                                            :for="`system-type-${type}`"
                                            class="min-w-0 text-sm [overflow-wrap:break-word]"
                                            :class="{ 'text-destructive': offTypes.includes(type) }"
                                        >
                                            {{ label(type) }}
                                            <span class="font-mono text-xs" :class="offTypes.includes(type) ? '' : 'text-muted-foreground'">{{
                                                type
                                            }}</span>
                                            <template v-if="offTypes.includes(type)"> · {{ COPY.typeOff }}</template>
                                        </label>
                                    </div>
                                </div>
                                <Callout v-if="activeCount === 0" tone="danger" :title="COPY.noTypes.title">{{ COPY.noTypes.body }}</Callout>
                            </div>
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SettingsCard :title="COPY.oci.title" :description="COPY.oci.lead">
                    <template #badge>
                        <Badge v-if="isChanged('oci')" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="OCI_AUTO_CREATE_LABEL" :error="form.errors.oci_auto_create_repositories" align="end">
                        <template #hint>
                            <span class="block">
                                <template v-for="part in COPY.oci.hint" :key="part.text">
                                    <code v-if="part.code" class="font-mono">{{ part.text }}</code>
                                    <template v-else>{{ part.text }}</template>
                                </template>
                            </span>
                            <span class="mt-1 block">{{ OCI_AUTO_CREATE_COST }}</span>
                        </template>
                        <template #default="{ attrs }">
                            <Switch v-bind="attrs" v-model="form.oci_auto_create_repositories" />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SettingsCard id="aufbewahrung" :title="COPY.retention.title" :description="COPY.retention.lead" class="scroll-mt-4">
                    <template #badge>
                        <Badge v-if="isChanged('retention')" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.retention.policy" :error="form.errors.retention_policy_id">
                        <template #default="{ attrs }">
                            <SelectField v-bind="attrs" v-model="form.retention_policy_id" :options="retentionOptions" />
                        </template>
                    </SettingsRow>
                    <SettingsRow :label="COPY.retention.grace" :hint="COPY.retention.graceHint" :error="form.errors.oci_blob_grace_hours">
                        <template #default="{ attrs }">
                            <Input v-bind="attrs" v-model.number="form.oci_blob_grace_hours" type="number" min="1" class="max-w-32" />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SettingsCard :title="COPY.sharing.title" :description="COPY.sharing.lead">
                    <template #badge>
                        <Badge v-if="isChanged('sharing')" tone="info">{{ COPY.changed }}</Badge>
                    </template>
                    <SettingsRow :label="COPY.sharing.role" :error="form.errors.shared_package_role">
                        <template #default="{ attrs }">
                            <!-- The long label wraps instead of ending in an ellipsis: the trigger grows with it. -->
                            <SelectField
                                v-bind="attrs"
                                v-model="form.shared_package_role"
                                :options="props.sharedPackageRoles"
                                class="py-1.5 text-start whitespace-normal data-[size=default]:h-auto data-[size=default]:min-h-8 *:data-[slot=select-value]:line-clamp-none"
                            />
                        </template>
                    </SettingsRow>
                </SettingsCard>

                <SaveBar
                    :state="saveState"
                    :class="saveBarClass(saveState)"
                    :error="COPY.invalid"
                    @discard="discard"
                    @focus-lost="focusLastHeading(saveForm)"
                />
            </form>

            <RiskyChangesDialog
                v-model:open="dialogOpen"
                :sentences="dialogSentences"
                :rest="dialogRest"
                :busy="form.processing"
                @confirm="send"
            />

            <section class="flex flex-col gap-3">
                <h2 class="text-sm font-semibold">{{ COPY.more }}</h2>
                <div class="grid gap-3 sm:grid-cols-3">
                    <Link
                        v-for="entry in moreLinks"
                        :key="entry.href"
                        :href="entry.href"
                        class="group flex min-w-0 items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                        <span class="min-w-0">
                            <span class="block text-sm font-semibold [overflow-wrap:break-word]">{{ entry.title }}</span>
                            <span class="mt-0.5 block text-xs [overflow-wrap:break-word] text-muted-foreground">{{ entry.description }}</span>
                        </span>
                        <ChevronRight class="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </div>
    </AppLayout>
</template>
