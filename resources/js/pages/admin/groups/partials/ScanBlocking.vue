<script setup lang="ts">
import { createPreviewEngine, type PreviewRequest } from '@/composables/previewEngine';
import { postPreviewJson } from '@/composables/previewTransport';
import { formatDay } from '@/lib/dates';
import { SEVERITY_OPTIONS, severityBadge, type Severity } from '@/lib/severity';
import { Badge, Button, Callout, FormField, Input, SelectField } from '@noix-dev/brix-vue';
import { useForm } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { hiddenArtifacts, instanceOffHint, parseScanPreview, SCAN_COPY, scanBlockingPayload, type ScanPreview } from '../scanBlocking';

const props = defineProps<{
    groupId: string;
    blocking: { enabled: boolean; severity: Severity | null; grace_days: number };
}>();

// `scan_block_grace_days` is typed `number | string`, the same accommodation
// RetentionRulesEditor.vue's `count`/`days` fields make: the Input component's v-model
// always emits a string (see Input.vue's own docblock on why), so a plain `number` type
// here would make every keystroke a type error. `scanBlockingPayload()` converts with
// `Number()` before either request reaches the server.
const form = useForm<{ scan_block_severity: Severity | null; scan_block_grace_days: number | string }>({
    scan_block_severity: props.blocking.severity,
    scan_block_grace_days: props.blocking.grace_days,
});

const preview = ref<ScanPreview | null>(null);
const previewError = ref<string | null>(null);
const previewLoading = ref(false);

// The debounce/abort state machine itself is `createPreviewEngine()` — the same one
// `useRetentionPreview.ts` uses, generalised out of it rather than hand-rolled here a
// second time. `onBeforeUnmount(previewEngine.cancel)` below is this component's own
// lifecycle wiring, the same one `useRetentionPreview()` does for its callers.
const previewEngine = createPreviewEngine<ScanPreview>(
    {
        onResult: (result) => {
            preview.value = result;
            previewError.value = null;
        },
        onError: (message) => {
            previewError.value = message;
        },
        onLoadingChange: (value) => {
            previewLoading.value = value;
        },
    },
    { fallbackMessage: SCAN_COPY.failed },
);
onBeforeUnmount(previewEngine.cancel);

/**
 * Builds one preview request, closing over the currently-committed form values. Shared by
 * the debounced path (`refreshPreview()`, below) and the immediate first pass (see the
 * `runNow` call at the bottom of this block) so the request itself is stated once.
 */
function previewRequest(): PreviewRequest<ScanPreview> {
    const severity = form.scan_block_severity as Severity;
    const graceDays = form.scan_block_grace_days;

    return (signal) =>
        postPreviewJson(route('admin.groups.scan-preview', props.groupId), scanBlockingPayload(severity, graceDays), signal, SCAN_COPY.failed).then(
            parseScanPreview,
        );
}

/**
 * Every change to either field re-runs the preview, debounced ~600ms with the stale request
 * aborted — see `previewEngine.ts`. THROTTLED SERVER-SIDE TOO (`throttle:10,1` on
 * `admin.groups.scan-preview`): the debounce only stops the BROWSER from racing itself,
 * aborting a client-side fetch does not stop the PHP request already running each finding
 * and OciTag query to completion.
 *
 * `null` severity previews nothing — the server has nothing to compare against, and
 * `ScanBlockGuard::preview()` itself would answer the same empty shape, so this only saves
 * the round trip. `cancel()`, not a plain `return`, so a request already in flight when the
 * severity is cleared does not leave `previewLoading` stuck true — see `previewEngine.ts`'s
 * own docblock on why `cancel()` resets it unconditionally where a merely-superseded
 * request's own `finally` deliberately does not.
 */
function refreshPreview(): void {
    if (form.scan_block_severity === null) {
        previewEngine.cancel();
        preview.value = null;
        previewError.value = null;
        return;
    }

    previewEngine.schedule(previewRequest());
}

watch(() => [form.scan_block_severity, form.scan_block_grace_days], refreshPreview);

// The mount-time pass skips the debounce (same idiom as retention/Form.vue's own
// `runPreviewNow`, used there "right after picking a repository"): a registry that already
// has a configured threshold should show its preview immediately, not an empty box for
// ~600ms while `previewLoading` and `preview` both sit at their initial falsy/null values.
if (form.scan_block_severity !== null) {
    void previewEngine.runNow(previewRequest());
}

/**
 * The instance-wide-disabled hint. `blocking.enabled` says whether anything on this instance
 * still evaluates the rule; the STORED severity (not the draft in the form) decides whether the
 * sentence may say that earlier findings keep blocking. See `instanceOffHint()`.
 */
const scannerDisabledHint = computed<string | null>(() => (props.blocking.enabled ? null : instanceOffHint(props.blocking.severity)));

// `SelectField` draws no option whose value is `''`, so "do not block" (a real `null`) needs a
// word of its own in the control. The form keeps `null`.
const NO_BLOCK = 'none';
const severityOptions = [
    { value: NO_BLOCK, label: SCAN_COPY.noBlock },
    ...SEVERITY_OPTIONS.map((option) => ({ value: option.value, label: SCAN_COPY.andAbove(option.label) })),
];
const severityChoice = computed<string>({
    get: () => form.scan_block_severity ?? NO_BLOCK,
    set: (value) => {
        form.scan_block_severity = value === NO_BLOCK ? null : (value as Severity);
    },
});

/**
 * The tail of a capped list, as a sentence rather than as silence. `ScanBlockGuard::preview()`
 * names at most fifty artifacts however many qualify; without this the operator would read a
 * list of fifty as the complete answer while `blocking_now` said otherwise.
 */
const hiddenCount = computed<number>(() => (preview.value === null ? 0 : hiddenArtifacts(preview.value)));

function save(): void {
    form.transform((data) => scanBlockingPayload(data.scan_block_severity, data.scan_block_grace_days)).put(
        route('admin.groups.scan-blocking', props.groupId),
        { preserveScroll: true },
    );
}
</script>

<template>
    <section class="flex max-w-2xl flex-col gap-4">
        <header>
            <h3 class="text-base font-semibold">{{ SCAN_COPY.heading }}</h3>
            <p class="text-sm text-muted-foreground">{{ SCAN_COPY.lead }}</p>
        </header>

        <Callout v-if="scannerDisabledHint" tone="warning">{{ scannerDisabledHint }}</Callout>

        <form class="flex flex-col gap-4" @submit.prevent="save">
            <div class="grid gap-4 sm:grid-cols-2">
                <FormField v-slot="{ attrs }" :label="SCAN_COPY.severity" :error="form.errors.scan_block_severity">
                    <SelectField v-bind="attrs" v-model="severityChoice" :options="severityOptions" />
                </FormField>

                <FormField v-slot="{ attrs }" :label="SCAN_COPY.grace" :hint="SCAN_COPY.graceHint" :error="form.errors.scan_block_grace_days">
                    <Input v-bind="attrs" v-model="form.scan_block_grace_days" type="number" min="0" max="365" />
                </FormField>
            </div>

            <!-- Always in the page, so a preview that arrives is announced into a region already there. -->
            <div role="status">
                <div v-if="form.scan_block_severity !== null" class="flex flex-col gap-2 rounded-md bg-muted/40 p-3 text-sm">
                    <p v-if="previewLoading">{{ SCAN_COPY.loading }}</p>
                    <Callout v-else-if="previewError" tone="danger">{{ previewError }}</Callout>
                    <template v-else-if="preview">
                        <p>
                            <strong>{{ preview.blocking_now }}</strong
                            >{{ SCAN_COPY.summary[1] }}<strong>{{ preview.blocking_later }}</strong
                            >{{ SCAN_COPY.summary[2] }}
                        </p>
                        <ul class="flex flex-col gap-1">
                            <li v-for="artifact in preview.artifacts" :key="artifact.digest" class="flex flex-wrap items-center gap-2">
                                <Badge v-bind="severityBadge(artifact.severity)">{{ artifact.severity_label }}</Badge>
                                <span class="font-mono break-words">{{ artifact.package }}</span>
                                <span class="text-muted-foreground">{{ artifact.tags.join(', ') || artifact.digest.slice(7, 19) }}</span>
                                <span>{{ artifact.vulnerability_id }}</span>
                                <span class="text-muted-foreground">
                                    {{ artifact.blocked ? SCAN_COPY.blockedNow : SCAN_COPY.blockedFrom(formatDay(artifact.blocks_at)) }}
                                </span>
                            </li>
                        </ul>
                        <p v-if="hiddenCount > 0" class="text-muted-foreground">{{ SCAN_COPY.more(hiddenCount) }}</p>
                        <p v-if="preview.artifacts.length === 0" class="text-muted-foreground">{{ SCAN_COPY.none }}</p>
                    </template>
                </div>
            </div>

            <div>
                <Button type="submit" :loading="form.processing">{{ SCAN_COPY.save }}</Button>
            </div>
        </form>
    </section>
</template>
