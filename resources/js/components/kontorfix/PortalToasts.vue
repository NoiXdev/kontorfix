<script lang="ts">
import { deliverVisit, mayDeliverFirstLoad } from '@/lib/portalToasts';
import { router } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';

// What was delivered last, at module level rather than per instance: the listener below outlives
// every mount of the host.
let delivered: object | null = null;
let firstLoadDone = false;

function show(next: { delivered: object | null; message: string | null }) {
    delivered = next.delivered;

    if (next.message !== null) {
        toast.success(next.message);
    }
}

// A server response is the only thing that toasts. Back/Forward restores a page from history with
// the old flash text still in its props and fires no `success`, so it stays silent.
if (typeof window !== 'undefined') {
    router.on('success', (event) => {
        const props = event.detail.page.props as { portal?: object | null; flash?: { success?: string | null } };

        show(deliverVisit(delivered, { portal: props.portal, flash: props.flash }));
    });
}
</script>

<script setup lang="ts">
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { ToastHost } from '@noix-dev/brix-vue';
import { onMounted, toRaw } from 'vue';

// The portal's toasts: brix's host, plus the first paint's flash. The shells mount it only where
// `portal` is non-null, so the admin pages' own FlashToast never doubles.
const page = usePage<SharedData>();

// The first paint is server-rendered, so no visit fires for it. Once per document, and not when the
// browser loaded it by Back/Forward.
onMounted(() => {
    if (firstLoadDone) {
        return;
    }

    firstLoadDone = true;

    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;

    if (!mayDeliverFirstLoad(nav?.type)) {
        return;
    }

    const flash = page.props.flash;

    show(deliverVisit(delivered, { portal: page.props.portal, flash: flash === undefined ? undefined : toRaw(flash) }));
});
</script>

<template>
    <ToastHost />
</template>
