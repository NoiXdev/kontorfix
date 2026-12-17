<script setup lang="ts">
import { formatDateTime } from '@/lib/dates';
import { packageCount } from '@/lib/counts';
import { Badge, Button, Disclosure, FilterBar, JsonViewer, RelativeTime, ResultCount, SelectField } from '@noix-dev/brix-vue';
import { RefreshCw } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import {
    AUDIT_COPY,
    auditCountLabel,
    auditWebhookOptions,
    deliveryAnchor,
    deliveryTone,
    filterAudit,
    incomingProviderLabel,
    webhookEventLabel,
    type AuditIncoming,
    type AuditOutgoing,
    type AuditStatusFilter,
    type WebhookRow,
} from '../webhooks';
import RedeliverDialog from './RedeliverDialog.vue';

/**
 * The „Audit“ panel: the latest incoming events and outgoing deliveries, filtered on the page over
 * what is loaded (V63), each a disclosure with its payload, exact time and sender. A failed delivery
 * can be sent again behind a dialog (V53). `openDelivery` opens the entry a click on a recent
 * delivery pointed at.
 */
const props = defineProps<{
    audit: { incoming: AuditIncoming[]; outgoing: AuditOutgoing[] };
    webhooks: WebhookRow[];
    incoming: { id: string; name: string }[];
    openDelivery: string | null;
}>();

// The filters are local, not URL state.
const webhookFilter = ref('all');
const statusFilter = ref<AuditStatusFilter>('all');

const webhookOptions = computed(() => auditWebhookOptions(props.incoming, props.webhooks));
const statusOptions = [
    { value: 'all', label: AUDIT_COPY.all },
    { value: 'ok', label: AUDIT_COPY.ok },
    { value: 'failed', label: AUDIT_COPY.failed },
];

const filtered = computed(() => webhookFilter.value !== 'all' || statusFilter.value !== 'all');
const result = computed(() => filterAudit(props.audit, { webhook: webhookFilter.value, status: statusFilter.value }));
const countLabel = computed(() => auditCountLabel(result.value.shown, result.value.total, filtered.value));

function reset() {
    webhookFilter.value = 'all';
    statusFilter.value = 'all';
}

// A click on a recent delivery must find its entry: a filter that hides it is cleared.
watch(
    () => props.openDelivery,
    (id) => {
        if (id !== null) {
            reset();
        }
    },
);

// --- „Erneut zustellen“ (V53) ---
const redeliverOpen = ref(false);
const redeliverTarget = ref<{ id: string; url: string; event: string; firstAt: string } | null>(null);

function askRedeliver(d: AuditOutgoing) {
    redeliverTarget.value = {
        id: d.id,
        url: d.url ?? '',
        event: d.event,
        firstAt: d.delivered_at_iso !== null ? formatDateTime(d.delivered_at_iso) : '—',
    };
    redeliverOpen.value = true;
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <h2 class="sr-only">{{ AUDIT_COPY.heading }}</h2>

        <FilterBar :label="AUDIT_COPY.filterLabel">
            <label class="inline-flex items-center gap-2 text-sm">
                <span class="text-muted-foreground">{{ AUDIT_COPY.webhookFilter }}</span>
                <SelectField v-model="webhookFilter" :options="webhookOptions" :aria-label="AUDIT_COPY.webhookFilter" class="w-64" />
            </label>
            <label class="inline-flex items-center gap-2 text-sm">
                <span class="text-muted-foreground">{{ AUDIT_COPY.statusFilter }}</span>
                <SelectField v-model="statusFilter" :options="statusOptions" :aria-label="AUDIT_COPY.statusFilter" class="w-44" />
            </label>
            <template #actions>
                <Button v-if="filtered" variant="ghost" size="sm" @click="reset">{{ AUDIT_COPY.reset }}</Button>
            </template>
            <template #count>
                <ResultCount :shown="result.shown" :total="result.total" :label="countLabel" />
            </template>
        </FilterBar>

        <section class="flex flex-col gap-2">
            <h3 class="text-base font-semibold">{{ AUDIT_COPY.incomingHeading(props.audit.incoming.length) }}</h3>
            <div class="flex flex-col gap-1">
                <Disclosure v-for="e in result.incoming" :id="`ereignis-${e.id}`" :key="e.id" class="rounded-lg border border-border">
                    <template #summary>
                        <span class="inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-normal">
                            <Badge :tone="e.signature_valid ? 'success' : 'danger'">{{ e.status_code ?? '—' }}</Badge>
                            <span class="font-semibold">{{ incomingProviderLabel(e.provider) }}</span>
                            <span v-if="e.source" class="text-xs text-muted-foreground">· {{ e.source }}</span>
                            <span class="font-mono text-xs text-muted-foreground">{{ e.repo_url ?? '—' }}</span>
                        </span>
                    </template>
                    <template #end>
                        <span class="text-xs font-normal text-muted-foreground">
                            {{ packageCount(e.matched_packages) }}
                            <template v-if="e.received_at_iso !== null">
                                · <RelativeTime :datetime="e.received_at_iso" :focusable="false" />
                            </template>
                        </span>
                    </template>
                    <div class="flex flex-col gap-2">
                        <p class="text-xs">
                            {{ e.signature_valid ? AUDIT_COPY.signatureValid : AUDIT_COPY.signatureInvalid }}
                            <template v-if="e.ip"> · {{ AUDIT_COPY.senderIp(e.ip) }}</template>
                            <template v-if="e.received_at_iso !== null"> · {{ formatDateTime(e.received_at_iso, { seconds: true }) }}</template>
                        </p>
                        <JsonViewer :value="e.payload" :label="AUDIT_COPY.payload" :initially-collapsed="3" />
                    </div>
                </Disclosure>
                <p v-if="props.audit.incoming.length === 0" class="text-sm text-muted-foreground">{{ AUDIT_COPY.emptyIncoming }}</p>
                <p v-else-if="result.incoming.length === 0" class="text-sm text-muted-foreground">{{ AUDIT_COPY.filteredEmpty }}</p>
            </div>
        </section>

        <section class="flex flex-col gap-2">
            <h3 class="text-base font-semibold">{{ AUDIT_COPY.outgoingHeading(props.audit.outgoing.length) }}</h3>
            <div class="flex flex-col gap-1">
                <Disclosure
                    v-for="d in result.outgoing"
                    :id="deliveryAnchor(d.id)"
                    :key="d.id"
                    :open="props.openDelivery === d.id"
                    class="scroll-mt-4 rounded-lg border border-border"
                >
                    <template #summary>
                        <span class="inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-normal">
                            <Badge :tone="deliveryTone(d)">{{ d.status_code ?? '—' }}</Badge>
                            <span class="font-semibold">{{ webhookEventLabel(d.event) }}</span>
                            <span class="font-mono text-xs text-muted-foreground">{{ d.url }}</span>
                        </span>
                    </template>
                    <template #end>
                        <span class="text-xs font-normal text-muted-foreground">
                            {{ AUDIT_COPY.attemptLabel(d.attempts) }}
                            <template v-if="d.delivered_at_iso !== null">
                                · <RelativeTime :datetime="d.delivered_at_iso" :focusable="false" />
                            </template>
                        </span>
                    </template>
                    <div class="flex flex-col gap-2">
                        <p v-if="d.delivered_at_iso !== null" class="text-xs">{{ formatDateTime(d.delivered_at_iso, { seconds: true }) }}</p>
                        <p v-if="d.error" class="text-sm text-destructive">{{ d.error }}</p>
                        <JsonViewer :value="d.payload" :label="AUDIT_COPY.payload" :initially-collapsed="3" />
                        <div v-if="!d.success" class="flex flex-wrap items-center gap-3 pt-1">
                            <Button variant="outline" size="sm" @click="askRedeliver(d)">
                                <RefreshCw class="size-4" />
                                {{ AUDIT_COPY.redeliver }}
                            </Button>
                            <span class="text-xs">{{ AUDIT_COPY.redeliverHint }}</span>
                        </div>
                    </div>
                </Disclosure>
                <p v-if="props.audit.outgoing.length === 0" class="text-sm text-muted-foreground">{{ AUDIT_COPY.emptyOutgoing }}</p>
                <p v-else-if="result.outgoing.length === 0" class="text-sm text-muted-foreground">{{ AUDIT_COPY.filteredEmpty }}</p>
            </div>
        </section>
    </div>

    <RedeliverDialog v-model:open="redeliverOpen" :target="redeliverTarget" />
</template>
