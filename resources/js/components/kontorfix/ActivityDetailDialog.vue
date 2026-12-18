<script setup lang="ts">
import ActivityChangeTable from '@/components/kontorfix/ActivityChangeTable.vue';
import { eventLabel } from '@/lib/activityEvents';
import type { ActivityEntry } from '@/lib/activityGroups';
import { ACTIVITY_COPY, changeRows, deletedText, entryAt, subjectText } from '@/lib/activityPresentation';
import { formatDateTime } from '@/lib/dates';
import { Link } from '@inertiajs/vue3';
import { Button, Dialog, Disclosure, JsonViewer } from '@noix-dev/brix-vue';
import { computed } from 'vue';

const props = defineProps<{ entry: ActivityEntry | null }>();

const open = defineModel<boolean>('open', { default: false });

const title = computed(() => (props.entry ? eventLabel(props.entry.event, props.entry.description) : ''));

const subject = computed(() => (props.entry?.subject_type ? subjectText(props.entry.subject_type, props.entry.subject_label) : null));

const when = computed(() => {
    const at = props.entry ? entryAt(props.entry) : undefined;

    return at ? formatDateTime(at, { seconds: true }) : null;
});

const body = computed(() => changeRows(props.entry?.changes ?? {}));

const hasRawPayload = computed(() => Object.keys(props.entry?.changes ?? {}).length > 0);

// The describing text for assistive technology is the meta line, in plain words.
const description = computed(() =>
    [subject.value, ACTIVITY_COPY.byLine(props.entry?.causer ?? null), when.value].filter((part): part is string => part !== null).join(' · '),
);
</script>

<template>
    <Dialog v-model:open="open" :title="title" :description="description" size="wide">
        <template v-if="entry">
            <p class="mb-3 text-sm [overflow-wrap:break-word] text-muted-foreground">
                <template v-if="subject">
                    <Link v-if="entry.subject_url" :href="entry.subject_url" class="underline underline-offset-2 hover:text-foreground">{{ subject }}</Link>
                    <template v-else>{{ subject }}</template>
                    <span> · </span>
                </template>
                <span>von </span>
                <Link
                    v-if="entry.causer_id"
                    :href="route('admin.activity.index', { causer: entry.causer_id })"
                    class="underline underline-offset-2 hover:text-foreground"
                    >{{ entry.causer ?? 'System' }}</Link
                >
                <template v-else>{{ entry.causer ?? 'System' }}</template>
                <span v-if="when"> · {{ when }}</span>
            </p>

            <p v-if="body === 'deleted'" class="rounded-lg border border-border px-3 py-4 text-sm [overflow-wrap:break-word] text-muted-foreground">
                {{ deletedText(entry.event, entry.description) }}
            </p>
            <p v-else-if="body === 'none'" class="rounded-lg border border-border px-3 py-4 text-sm text-muted-foreground">
                {{ ACTIVITY_COPY.noChanges }}
            </p>
            <ActivityChangeTable v-else :rows="body" />

            <Disclosure v-if="hasRawPayload" :summary="ACTIVITY_COPY.showRaw" class="mt-3 rounded-lg border border-border">
                <JsonViewer :value="entry.changes" :label="ACTIVITY_COPY.showRaw" :initially-collapsed="3" />
            </Disclosure>
        </template>

        <template #footer>
            <Button type="button" variant="secondary" @click="open = false">{{ ACTIVITY_COPY.close }}</Button>
        </template>
    </Dialog>
</template>
