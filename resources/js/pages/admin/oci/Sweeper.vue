<script setup lang="ts">
import { useConfirmVisit } from '@/composables/useConfirmVisit';
import { useSweepAwait } from '@/composables/useSweepAwait';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/vue3';
import { Button, Callout, ConfirmDialog, PageHeader, StatTile, StatusDot } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import {
    budgetCaption,
    GRACE_HELD_CAPTION,
    hasWork,
    lastRunLine,
    lastRunTitle,
    NOTHING_TO_SWEEP,
    RUNNING_NOTICE,
    SWEEP_CONFIRMATION,
    SWEEPER_COPY as COPY,
    SWEEPER_EXPLANATION,
} from './sweeper';

const props = defineProps<{
    pending: {
        manifests_removed: number;
        blobs_removed: number;
        bytes_reclaimed: number;
        blobs_held_by_grace: number;
        blobs_remaining: number;
        uploads_removed: number;
        repositories_removed: number;
    };
    grace_hours: number;
    blob_limit: number;
    sweep_pending: boolean;
    last_run: {
        event: string | null;
        created_at: string | null;
        created_at_iso: string | null;
        properties: Record<string, number>;
    } | null;
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: COPY.title, href: route('admin.oci.sweeper') }];

// While a sweep is pending the figures and the last run are about to change: one reload brings
// all three, and the poll ends when `sweep_pending` is false in its answer (V51).
useSweepAwait(
    () => props.sweep_pending,
    () => router.reload({ only: ['sweep_pending', 'pending', 'last_run'] }),
);

const confirmOpen = ref(false);
const graceWhy = ref(false);

// A failure of any kind, a lost connection included, is said in the dialog, which stays open.
const { busy, error, guardOpen, submit } = useConfirmVisit({
    failed: COPY.queueFailed,
    onSuccess: () => (confirmOpen.value = false),
});

function onOpen(value: boolean) {
    guardOpen(value, (open) => {
        if (open) {
            error.value = null;
        }
        confirmOpen.value = open;
    });
}

function runSweep() {
    submit((callbacks) => router.post(route('admin.oci.sweeper.run'), {}, callbacks));
}
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex max-w-5xl flex-1 flex-col gap-6 p-4">
            <PageHeader :title="COPY.title" :description="SWEEPER_EXPLANATION">
                <template #actions>
                    <div class="flex flex-col items-start gap-1 sm:items-end">
                        <Button :disabled="props.sweep_pending || !hasWork(props.pending)" @click="confirmOpen = true">{{ COPY.run }}</Button>
                        <p v-if="!props.sweep_pending && !hasWork(props.pending)" class="text-xs text-muted-foreground">{{ NOTHING_TO_SWEEP }}</p>
                    </div>
                </template>
            </PageHeader>

            <Callout v-if="props.sweep_pending" tone="info" hide-icon role="status">
                <span class="flex items-center gap-2">
                    <StatusDot decorative tone="warning" />
                    <span class="font-medium">{{ RUNNING_NOTICE.title }}</span>
                    <span class="text-muted-foreground">{{ RUNNING_NOTICE.body }}</span>
                </span>
            </Callout>

            <!-- The four figures. The grace-held one carries its caption because a bare non-zero
                 number during a push reads as a fault: it is the opposite. -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile :label="COPY.tiles.unreachable" :value="props.pending.blobs_remaining" :detail="budgetCaption(props.blob_limit)" />
                <StatTile class="border-l-[3px] border-l-brand-alt" :label="COPY.tiles.grace" :value="props.pending.blobs_held_by_grace">
                    <template #detail>
                        <span>{{ COPY.graceShort }}</span>
                        <button
                            type="button"
                            class="ml-1 text-primary-on-wash underline-offset-2 hover:underline"
                            :aria-expanded="graceWhy"
                            @click="graceWhy = !graceWhy"
                        >
                            {{ COPY.graceWhy }}
                        </button>
                        <span v-if="graceWhy" class="mt-1 block">{{ GRACE_HELD_CAPTION }}</span>
                    </template>
                </StatTile>
                <StatTile :label="COPY.tiles.uploads" :value="props.pending.uploads_removed" :detail="COPY.uploadsCaption" />
                <StatTile :label="COPY.tiles.repositories" :value="props.pending.repositories_removed" :detail="COPY.repositoriesCaption" />
            </div>

            <dl class="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-border p-4 text-sm">
                <dt class="text-muted-foreground">{{ COPY.graceLabel }}</dt>
                <dd>
                    {{ COPY.graceHours(props.grace_hours) }} ·
                    <Link :href="route('admin.system.show') + '#aufbewahrung'" class="text-primary-on-wash hover:underline">{{
                        COPY.graceChange
                    }}</Link>
                </dd>
                <dt class="text-muted-foreground">{{ COPY.scheduleLabel }}</dt>
                <dd>{{ COPY.schedule }}</dd>
                <dt class="text-muted-foreground">{{ COPY.lastRunLabel }}</dt>
                <dd v-if="props.last_run">
                    <span :title="lastRunTitle(props.last_run)">{{ props.last_run.created_at }}</span>
                    · {{ lastRunLine(props) }}
                </dd>
                <dd v-else class="text-muted-foreground">{{ COPY.noRun }}</dd>
            </dl>

            <ConfirmDialog
                :open="confirmOpen"
                tone="default"
                :title="COPY.dialogTitle"
                :description="SWEEP_CONFIRMATION"
                :confirm-label="busy ? COPY.queueing : COPY.confirm"
                :cancel-label="COPY.cancel"
                :busy="busy"
                :error="error"
                @update:open="onOpen"
                @confirm="runSweep"
            />
        </div>
    </AppLayout>
</template>
