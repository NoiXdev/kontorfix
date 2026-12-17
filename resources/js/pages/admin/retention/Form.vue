<script setup lang="ts">
import RetentionRulesEditor from '@/components/kontorfix/RetentionRulesEditor.vue';
import { postRetentionPreview, useRetentionPreview, type RetentionPreviewRequest } from '@/composables/useRetentionPreview';
import AppLayout from '@/layouts/AppLayout.vue';
import { hasRequiredRule, mergeRules, splitRules, type RetentionRule, type RetentionRuleType } from '@/lib/retentionRules';
import RetentionDecisions from '@/pages/admin/packages/partials/RetentionDecisions.vue';
import { PREVIEW_TABLE_LABEL } from '@/pages/admin/packages/dockerRetention';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { Button, Callout, FormField, Input, PageHeader, SearchSelect, SwitchField } from '@noix-dev/brix-vue';
import { FlaskConical } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { DRY_RUN_EXPLANATION, RULES_REQUIRED } from './policies';
import { pickerBoundHint, POLICY_FORM_COPY as COPY } from './retentionPages';

const props = defineProps<{
    policy: { id: string; name: string; rules: RetentionRule[]; is_global: boolean } | null;
    // From RetentionRuleType::options(): which types are shields is the server's fact, never
    // restated here; the shared editor splits by the flags.
    ruleTypes: RetentionRuleType[];
    dockerPackages: { id: string; name: string }[];
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Retention', href: route('admin.retention-policies.index') },
    props.policy
        ? { title: COPY.crumbEdit, href: route('admin.retention-policies.edit', props.policy.id) }
        : { title: COPY.crumbCreate, href: route('admin.retention-policies.create') },
];

const form = useForm({
    name: props.policy?.name ?? '',
    // The stored set, normalised and ordered as the editor emits it, so saving untouched rules
    // submits the same array the editor would.
    rules: mergeRules(splitRules(props.policy?.rules ?? [], props.ruleTypes)),
    is_global: props.policy?.is_global ?? false,
});

// A keep rule OR the untagged window: shields alone do nothing. The server's own reading.
const canSave = computed(() => hasRequiredRule(form.rules, props.ruleTypes));

function save() {
    if (props.policy) {
        form.put(route('admin.retention-policies.update', props.policy.id), { preserveScroll: true });
    } else {
        form.post(route('admin.retention-policies.store'), { preserveScroll: true });
    }
}

// --- The preview panel: the UNSAVED rules above, live. ---
//
// `package_id` is optional server-side (see RetentionPolicyController::preview()): the summary
// (RetentionRule::describe(), read from the server rather than re-implemented here) is worth
// showing the moment the rules validate, before a repository has been picked. Once one is
// picked, the same call also answers the tag-by-tag table.

const previewPackageId = ref<string | number | null>(null);
const {
    summary: previewSummary,
    tags: previewTags,
    error: previewError,
    loading: previewLoading,
    schedule: schedulePreview,
    runNow: runPreviewNow,
    cancel: cancelPreview,
} = useRetentionPreview();

const packageOptions = computed(() => props.dockerPackages.map((p) => ({ value: p.id, label: p.name })));
const pickerHint = computed(() => pickerBoundHint(props.dockerPackages.length) ?? undefined);

function previewRequest(): RetentionPreviewRequest {
    const rules = form.rules;
    const packageId = previewPackageId.value || undefined;

    return (signal) => postRetentionPreview(route('admin.retention-policies.preview'), { package_id: packageId, rules }, signal);
}

// Every rule edit and every repository pick re-runs the preview, debounced ~600ms with the stale
// request aborted (see useRetentionPreview.ts). An empty rule set previews nothing: the server
// would only answer 422, not a useful state while the first rule is still being built.
watch(
    () => [form.rules, previewPackageId.value] as const,
    () => {
        if (form.rules.length === 0) {
            cancelPreview();
            previewSummary.value = [];
            previewTags.value = null;
            previewError.value = null;
            return;
        }

        schedulePreview(previewRequest());
    },
    { immediate: true },
);

/** The manual fallback: skips the debounce wait, e.g. right after picking a repository. */
function runPreview() {
    if (form.rules.length === 0) {
        return;
    }

    void runPreviewNow(previewRequest());
}
</script>

<template>
    <Head :title="props.policy ? COPY.headTitle(props.policy.name) : COPY.createTitle" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <div class="flex max-w-3xl flex-col gap-6">
                <PageHeader :title="props.policy ? COPY.editTitle : COPY.createTitle" :description="COPY.lead" />

                <form class="flex flex-col gap-6" @submit.prevent="save">
                    <FormField v-slot="{ attrs }" id="name" :label="COPY.name" :error="form.errors.name" class="max-w-md">
                        <Input v-bind="attrs" v-model="form.name" type="text" autocomplete="off" :placeholder="COPY.namePlaceholder" />
                    </FormField>

                    <FormField v-slot="{ attrs }" :error="form.errors.is_global" class="max-w-md">
                        <SwitchField v-bind="attrs" v-model="form.is_global" side="start" :label="COPY.publish" :description="COPY.publishHint" />
                    </FormField>

                    <div class="flex flex-col gap-2">
                        <RetentionRulesEditor v-model="form.rules" :rule-types="props.ruleTypes" :heading-level="2" id-prefix="policy" />
                        <p v-if="form.errors.rules" role="alert" class="text-sm text-destructive">{{ form.errors.rules }}</p>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <p class="text-sm text-muted-foreground">
                            <template v-if="!canSave">{{ RULES_REQUIRED }}</template>
                        </p>
                        <div class="flex gap-2">
                            <Button as-child variant="outline">
                                <Link :href="route('admin.retention-policies.index')">{{ COPY.cancel }}</Link>
                            </Button>
                            <Button type="submit" :disabled="form.processing || !canSave">{{ COPY.save }}</Button>
                        </div>
                    </div>
                </form>

                <!-- The unsaved rules above, evaluated live: dashed on the primary wash, as on the
                     Docker repository's Aufbewahrung tab, so it never reads as a saved result. While
                     a new answer loads, the last one stays, dimmed, so the table never jumps. -->
                <section
                    aria-labelledby="policy-preview-title"
                    :aria-busy="previewLoading"
                    class="flex flex-col gap-4 rounded-xl border border-dashed border-primary bg-primary/10 p-6 text-foreground"
                >
                    <div>
                        <h2 id="policy-preview-title" class="flex items-center gap-2 font-medium">
                            <FlaskConical class="size-4" aria-hidden="true" />
                            {{ COPY.preview }}
                        </h2>
                        <p class="mt-1 text-sm text-muted-foreground">{{ DRY_RUN_EXPLANATION }}</p>
                    </div>

                    <!-- Live, from RetentionRule::describe(): never a client-side restatement of the grammar. -->
                    <ul
                        v-if="previewSummary.length > 0"
                        class="list-inside list-disc text-sm text-muted-foreground transition-opacity"
                        :class="{ 'opacity-60': previewLoading }"
                    >
                        <li v-for="line in previewSummary" :key="line">{{ line }}</li>
                    </ul>

                    <div class="flex flex-wrap items-start gap-3">
                        <FormField v-slot="{ attrs }" id="preview-package" :label="COPY.repository" :hint="pickerHint" class="w-80 max-w-full">
                            <SearchSelect v-bind="attrs" v-model="previewPackageId" :placeholder="COPY.pickPlaceholder" :options="packageOptions" />
                        </FormField>
                        <Button
                            type="button"
                            variant="outline"
                            class="sm:mt-6"
                            :loading="previewLoading"
                            :disabled="form.rules.length === 0"
                            @click="runPreview"
                        >
                            {{ previewLoading ? COPY.running : COPY.runPreview }}
                        </Button>
                    </div>

                    <Callout v-if="previewError" tone="danger">{{ previewError }}</Callout>

                    <p v-if="!previewPackageId && previewSummary.length > 0" class="text-sm text-muted-foreground">
                        {{ COPY.pickRepository }}
                    </p>

                    <RetentionDecisions
                        v-if="previewTags"
                        :tags="previewTags"
                        :label="PREVIEW_TABLE_LABEL"
                        class="transition-opacity"
                        :class="{ 'opacity-60': previewLoading }"
                    />
                </section>
            </div>
        </div>
    </AppLayout>
</template>
