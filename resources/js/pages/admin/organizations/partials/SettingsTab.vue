<script setup lang="ts">
import { Link, useForm } from '@inertiajs/vue3';
import { Callout, FormField, Input, RadioGroup, SaveBar, SegmentedChoice, SwitchField } from '@noix-dev/brix-vue';
import { focusLastHeading, saveBarClass } from '@/pages/admin/saveBar';
import { computed, ref, useTemplateRef } from 'vue';
import {
    autoCreateHint,
    autoCreateToChoice,
    CADENCE_HINT,
    choiceToAutoCreate,
    portalHint,
    SETTINGS_COPY,
    SETTINGS_INVALID,
    settingsPayload,
    slugChange,
    SLUG_UNCHANGED_HINT,
    splitPaths,
    substitute,
    type SettingsFormData,
} from '../organizations';
import RegistryTypesField from './RegistryTypesField.vue';
import SlugChangeDialog from './SlugChangeDialog.vue';

/**
 * The Einstellungen tab (V73): one form, one SaveBar for name, slug, digest, portal, auto-create and
 * registry types. A slug change asks first (`SlugChangeDialog`); declining sends nothing and leaves
 * the form dirty.
 */
const props = defineProps<{
    organization: {
        id: string;
        name: string;
        slug: string;
        portal_enabled: boolean;
        notification_cadence: string;
        oci_auto_create_repositories: boolean | null;
        registries_count: number;
    };
    registryUrlTemplate: string;
    portalPathTemplate: string;
    registryTypes: { global: string[]; effective: string[]; overridden: boolean };
    ociAutoCreate: { global: boolean; effective: boolean };
    registries: { domains: string[] }[];
}>();

// Where the boxes started; a save sends the types only when they moved away from here.
const initialTypes = ref([...props.registryTypes.effective]);

// The types start from the effective set: every allowed type checked stays `null` on the server,
// so a save that only touches the name does not turn inheritance into a list.
const form = useForm<SettingsFormData>({
    name: props.organization.name,
    slug: props.organization.slug,
    notification_cadence: props.organization.notification_cadence,
    portal_enabled: props.organization.portal_enabled,
    oci_auto_create_repositories: props.organization.oci_auto_create_repositories,
    enabled_registry_types: [...props.registryTypes.effective],
});

const slugChanged = computed(() => form.slug !== props.organization.slug);
const hasCustomDomain = computed(() => props.registries.some((registry) => registry.domains.length > 0));
const change = computed(() =>
    slugChange({
        before: props.organization.slug,
        after: form.slug,
        registryUrlTemplate: props.registryUrlTemplate,
        portalPathTemplate: props.portalPathTemplate,
        registriesCount: props.organization.registries_count,
        hasCustomDomain: hasCustomDomain.value,
    }),
);
const inlineSentences = computed(() => {
    const paths = [change.value.registryBefore, change.value.registryAfter, change.value.portalBefore, change.value.portalAfter];

    return change.value.inline.map((sentence) => splitPaths(sentence, paths));
});

const autoCreateChoice = computed({
    get: () => autoCreateToChoice(form.oci_auto_create_repositories),
    set: (value: string) => {
        form.oci_auto_create_repositories = choiceToAutoCreate(value);
    },
});
const autoCreate = computed(() => autoCreateHint(props.ociAutoCreate.global, props.ociAutoCreate.effective));

const typeErrors = computed(() =>
    Object.entries(form.errors as Record<string, string>)
        .filter(([key]) => key === 'enabled_registry_types' || key.startsWith('enabled_registry_types.'))
        .map(([, message]) => message),
);

const saveForm = useTemplateRef<HTMLFormElement>('saveForm');

const saveState = computed(() => {
    if (form.processing) {
        return 'saving';
    }
    if (Object.keys(form.errors).length > 0) {
        return 'error';
    }
    if (form.isDirty) {
        return 'dirty';
    }
    return form.recentlySuccessful ? 'saved' : 'clean';
});

const dialogOpen = ref(false);

function send() {
    form.transform((data) => settingsPayload(data, initialTypes.value)).put(route('admin.organizations.update', props.organization.id), {
        preserveScroll: true,
        onSuccess: () => {
            form.defaults();
            initialTypes.value = [...form.enabled_registry_types];
        },
        onFinish: () => {
            dialogOpen.value = false;
        },
    });
}

function submit() {
    if (slugChanged.value) {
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
    <form ref="saveForm" class="flex flex-col gap-4" @submit.prevent="submit">
        <section class="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
            <h2 class="text-sm font-semibold">{{ SETTINGS_COPY.sections.address }}</h2>

            <FormField v-slot="{ attrs }" :label="SETTINGS_COPY.name" :error="form.errors.name" class="max-w-[440px]">
                <Input v-bind="attrs" v-model="form.name" type="text" />
            </FormField>

            <FormField :label="SETTINGS_COPY.slug" :hint="slugChanged ? undefined : SLUG_UNCHANGED_HINT" :error="form.errors.slug">
                <template #default="{ attrs }">
                    <Input v-bind="attrs" v-model="form.slug" type="text" class="max-w-[440px] font-mono" />
                </template>
                <template v-if="slugChanged" #note>
                    <Callout tone="warning" class="max-w-[680px]">
                        <template v-for="(sentence, index) in inlineSentences" :key="index">
                            <template v-for="(part, partIndex) in sentence" :key="partIndex">
                                <code v-if="part.code" class="font-mono">{{ part.text }}</code>
                                <template v-else>{{ part.text }}</template>
                            </template>
                            {{ ' ' }}
                        </template>
                    </Callout>
                </template>
            </FormField>
        </section>

        <section class="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
            <h2 class="text-sm font-semibold">{{ SETTINGS_COPY.sections.notification }}</h2>

            <FormField id="org-cadence" :label="SETTINGS_COPY.cadence" :error="form.errors.notification_cadence">
                <template #default="{ attrs }">
                    <SegmentedChoice
                        v-bind="attrs"
                        v-model="form.notification_cadence"
                        :options="[...SETTINGS_COPY.cadenceOptions]"
                        :group-label="SETTINGS_COPY.cadence"
                    />
                </template>
                <template #note>
                    <p class="text-sm text-muted-foreground">
                        {{ CADENCE_HINT.before
                        }}<Link :href="route('admin.notification-recipients.index')" class="underline underline-offset-2 hover:text-foreground">{{
                            CADENCE_HINT.link
                        }}</Link
                        >{{ CADENCE_HINT.after }}
                    </p>
                </template>
            </FormField>

            <FormField :error="form.errors.portal_enabled">
                <SwitchField
                    v-model="form.portal_enabled"
                    side="start"
                    :label="SETTINGS_COPY.portal"
                    :description="portalHint(substitute(props.portalPathTemplate, form.slug))"
                />
            </FormField>
        </section>

        <section class="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <h2 class="text-sm font-semibold">{{ SETTINGS_COPY.sections.autoCreate }}</h2>
            <FormField :error="form.errors.oci_auto_create_repositories">
                <template #default="{ attrs }">
                    <RadioGroup
                        v-bind="attrs"
                        v-model="autoCreateChoice"
                        :options="[...SETTINGS_COPY.autoCreateOptions]"
                        :group-label="SETTINGS_COPY.sections.autoCreate"
                        orientation="horizontal"
                    />
                </template>
                <template #note>
                    <p class="max-w-[680px] text-sm text-muted-foreground">
                        {{ autoCreate.before }}<code class="font-mono">{{ autoCreate.code }}</code
                        >{{ autoCreate.after }}
                    </p>
                </template>
            </FormField>
        </section>

        <section class="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <h2 class="text-sm font-semibold">{{ SETTINGS_COPY.sections.registryTypes }}</h2>
            <RegistryTypesField
                v-model="form.enabled_registry_types"
                :global="props.registryTypes.global"
                :initial="initialTypes"
                :overridden="props.registryTypes.overridden"
                :errors="typeErrors"
            />
        </section>

        <SaveBar
            :state="saveState"
            :class="saveBarClass(saveState)"
            :error="SETTINGS_INVALID"
            @discard="discard"
            @focus-lost="focusLastHeading(saveForm)"
        />

        <SlugChangeDialog v-model:open="dialogOpen" :change="change" :busy="form.processing" @confirm="send" />
    </form>
</template>
