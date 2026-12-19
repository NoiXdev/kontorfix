<script setup lang="ts">
import { useHeldFlash } from '@/composables/useHeldFlash';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/vue3';
import { PageHeader, Tabs } from '@noix-dev/brix-vue';
import { nextTick, onMounted, provide, ref, watch } from 'vue';
import AuditTab from './partials/AuditTab.vue';
import IncomingTab from './partials/IncomingTab.vue';
import OutgoingTab from './partials/OutgoingTab.vue';
import WebhookReveal from './partials/WebhookReveal.vue';
import { createRevealHandoff, revealHandoffKey } from '@/composables/revealHandoff';
import {
    deliveryAnchor,
    PAGE_COPY,
    WEBHOOK_TABS,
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
const { held: reveal, clear: clearReveal } = useHeldFlash(
    () => {
        const secret = page.props.flash?.incomingWebhookSecret;
        return secret ? { secret, url: page.props.flash?.incomingWebhookUrl ?? '' } : null;
    },
    { scrub: ['incomingWebhookSecret', 'incomingWebhookUrl'] },
);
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

// --- A recent delivery opens its audit entry (V63); the audit tab reads `openDelivery`. ---
const openDelivery = ref<string | null>(null);

async function onOpenDelivery(id: string) {
    // Cleared first, so a second click on an entry the reader has closed opens it again.
    openDelivery.value = null;
    await nextTick();
    openDelivery.value = id;
    tab.value = 'audit';
    // The audit panel mounts when its tab is chosen, one render after the switch.
    await nextTick();
    await nextTick();
    document.getElementById(deliveryAnchor(id))?.scrollIntoView({ block: 'start' });
}
</script>

<template>
    <Head :title="PAGE_COPY.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="PAGE_COPY.title" />

            <WebhookReveal v-if="reveal" :key="reveal.secret" ref="revealPart" :secret="reveal.secret" :url="reveal.url" @close="clearReveal" />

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

                <template #audit>
                    <div class="pt-4">
                        <AuditTab :audit="props.audit" :webhooks="props.webhooks" :incoming="props.incoming" :open-delivery="openDelivery" />
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
