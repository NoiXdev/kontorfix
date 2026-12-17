<script setup lang="ts">
import { useHeldFlash } from '@/composables/useHeldFlash';
import { useUrlTab } from '@/composables/useUrlTab';
import { packageCount } from '@/lib/counts';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/vue3';
import { Badge, PageHeader, Tabs } from '@noix-dev/brix-vue';
import { nextTick, onMounted, provide, ref, watch } from 'vue';
import IncomingTab from './partials/IncomingTab.vue';
import OutgoingTab from './partials/OutgoingTab.vue';
import WebhookReveal from './partials/WebhookReveal.vue';
import { createRevealHandoff, revealHandoffKey } from './revealHandoff';
import {
    deliveryAnchor,
    deliveryTone,
    incomingProviderLabel,
    PAGE_COPY,
    WEBHOOK_TABS,
    webhookEventLabel,
    type AuditIncoming,
    type AuditOutgoing,
    type IncomingRow,
    type WebhookRow,
    type WebhookTab,
} from './webhooks';

const props = defineProps<{
    webhooks: WebhookRow[];
    incoming: IncomingRow[];
    legacy: { configured: boolean; urls: Record<string, string> };
    audit: { incoming: AuditIncoming[]; outgoing: AuditOutgoing[] };
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: PAGE_COPY.title, href: '/admin/webhooks' }];

// --- Tabs, in the URL (V62) ---
const tab = useUrlTab<WebhookTab>(() => WEBHOOK_TABS, 'eingehend');
const tabItems = WEBHOOK_TABS.map((value) => ({ value, label: PAGE_COPY.tabs[value] }));

// --- The one-time reveal (V56): held after the flash is gone, until „Schließen“ or the page is left. ---
const page = usePage<SharedData>();
const { held: reveal, clear: clearReveal } = useHeldFlash(() => {
    const secret = page.props.flash?.incomingWebhookSecret;
    return secret ? { secret, url: page.props.flash?.incomingWebhookUrl ?? '' } : null;
});
const revealPart = ref<InstanceType<typeof WebhookReveal> | null>(null);

// A new secret (after create or „Secret neu erzeugen“ far down the table) is scrolled into view
// and takes the focus, so it is never revealed out of sight. After „Secret neu erzeugen“ that waits
// until the dialog is gone (`revealHandoff`): its focus trap and return focus would win otherwise.
async function showReveal() {
    await nextTick();
    revealPart.value?.show();
}

const handoff = createRevealHandoff(() => void showReveal());
provide(revealHandoffKey, handoff);

watch(reveal, (value) => {
    if (value !== null) {
        handoff.request();
    }
});

onMounted(() => {
    if (reveal.value !== null) {
        void showReveal();
    }
});

// --- A recent delivery opens its audit entry (V63). Task 9's audit tab reads `openDelivery`. ---
const openDelivery = ref<string | null>(null);

async function onOpenDelivery(id: string) {
    openDelivery.value = id;
    tab.value = 'audit';
    // The audit panel mounts when its tab is chosen, one render after the switch.
    await nextTick();
    await nextTick();
    document.getElementById(deliveryAnchor(id))?.scrollIntoView({ block: 'start' });
}

function pretty(payload: unknown): string {
    try {
        return JSON.stringify(payload, null, 2);
    } catch {
        return String(payload);
    }
}
</script>

<template>
    <Head :title="PAGE_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="PAGE_COPY.title" />

            <WebhookReveal v-if="reveal" ref="revealPart" :secret="reveal.secret" :url="reveal.url" @close="clearReveal" />

            <Tabs :items="tabItems" :model-value="tab" kind="tabs" :list-label="PAGE_COPY.listLabel" @update:model-value="tab = $event as WebhookTab">
                <template #eingehend>
                    <div class="pt-4">
                        <IncomingTab :incoming="props.incoming" :legacy="props.legacy" />
                    </div>
                </template>

                <template #ausgehend>
                    <div class="pt-4">
                        <OutgoingTab :webhooks="props.webhooks" @open-delivery="onOpenDelivery" />
                    </div>
                </template>

                <!-- Today's audit, on theme roles only. Task 9 rebuilds it as AuditTab. -->
                <template #audit>
                    <div class="flex flex-col gap-6 pt-4">
                        <section class="flex flex-col gap-2">
                            <h2 class="text-base font-semibold">Eingehend (letzte {{ props.audit.incoming.length }})</h2>
                            <div class="flex flex-col gap-2">
                                <details v-for="e in props.audit.incoming" :key="e.id" class="rounded-lg border border-border px-3 py-2 text-sm">
                                    <summary class="flex cursor-pointer flex-wrap items-center gap-2">
                                        <Badge :tone="e.signature_valid ? 'success' : 'danger'">{{ e.status_code ?? '—' }}</Badge>
                                        <span>{{ incomingProviderLabel(e.provider) }}</span>
                                        <span v-if="e.source" class="text-xs text-muted-foreground">· {{ e.source }}</span>
                                        <span class="font-mono text-xs [overflow-wrap:anywhere] text-muted-foreground">{{ e.repo_url ?? '—' }}</span>
                                        <span class="ml-auto text-xs text-muted-foreground"
                                            >{{ packageCount(e.matched_packages) }} · {{ e.received_at }}</span
                                        >
                                    </summary>
                                    <pre class="mt-2 max-h-80 overflow-auto rounded-md border border-border bg-muted p-3 text-xs">{{
                                        pretty(e.payload)
                                    }}</pre>
                                </details>
                                <p v-if="props.audit.incoming.length === 0" class="text-sm text-muted-foreground">
                                    Noch keine eingehenden Ereignisse.
                                </p>
                            </div>
                        </section>

                        <section class="flex flex-col gap-2">
                            <h2 class="text-base font-semibold">Ausgehend (letzte {{ props.audit.outgoing.length }})</h2>
                            <div class="flex flex-col gap-2">
                                <details
                                    v-for="d in props.audit.outgoing"
                                    :id="deliveryAnchor(d.id)"
                                    :key="d.id"
                                    :open="openDelivery === d.id"
                                    class="scroll-mt-4 rounded-lg border border-border px-3 py-2 text-sm"
                                >
                                    <summary class="flex cursor-pointer flex-wrap items-center gap-2">
                                        <Badge :tone="deliveryTone(d)">{{ d.status_code ?? '—' }}</Badge>
                                        <span>{{ webhookEventLabel(d.event) }}</span>
                                        <span class="font-mono text-xs [overflow-wrap:anywhere] text-muted-foreground">{{ d.url }}</span>
                                        <span class="ml-auto text-xs text-muted-foreground">Versuch {{ d.attempts }} · {{ d.delivered_at }}</span>
                                    </summary>
                                    <p v-if="d.error" class="mt-2 text-xs text-destructive">{{ d.error }}</p>
                                    <pre class="mt-2 max-h-80 overflow-auto rounded-md border border-border bg-muted p-3 text-xs">{{
                                        pretty(d.payload)
                                    }}</pre>
                                </details>
                                <p v-if="props.audit.outgoing.length === 0" class="text-sm text-muted-foreground">
                                    Noch keine ausgehenden Zustellungen.
                                </p>
                            </div>
                        </section>
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
