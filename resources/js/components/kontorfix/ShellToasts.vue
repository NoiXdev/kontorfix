<script lang="ts">
import { deliverVisit, mayDeliverFirstLoad, type ToastAudience } from '@/lib/shellToasts';
import { router } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';

// What was delivered last, at module level rather than per instance: the listener below outlives
// every mount of the host.
let delivered: object | null = null;
let firstLoadDone = false;
// The audience of the mounted host, read by the listener. Null while no host is mounted.
let hostAudience: ToastAudience | null = null;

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
        if (hostAudience === null) {
            return;
        }

        const props = event.detail.page.props as { portal?: object | null; flash?: { success?: string | null } };

        show(deliverVisit(delivered, { portal: props.portal, url: event.detail.page.url, flash: props.flash }, hostAudience));
    });
}
</script>

<script setup lang="ts">
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { ToastHost } from '@noix-dev/brix-vue';
import { onBeforeUnmount, onMounted, toRaw } from 'vue';

// The shells' toasts: brix's host, plus the first paint's flash. The console shell mounts it on
// every page, the customer shell only where `portal` is non-null or on a settings page.
const props = defineProps<{ audience: ToastAudience }>();
const page = usePage<SharedData>();

// The shell remounts per page. Vue unmounts the old host first, during the patch, and mounts the
// new one in the post-flush of the same flush, so the old host clears its audience before the new
// one sets its own, and no event can land in between.
onBeforeUnmount(() => {
    if (hostAudience === props.audience) {
        hostAudience = null;
    }
});

// The first paint is server-rendered, so no visit fires for it. Once per document, and not when the
// browser loaded it by Back/Forward.
onMounted(() => {
    hostAudience = props.audience;

    if (firstLoadDone) {
        return;
    }

    firstLoadDone = true;

    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;

    if (!mayDeliverFirstLoad(nav?.type)) {
        return;
    }

    const flash = page.props.flash;

    show(deliverVisit(
            delivered,
            { portal: page.props.portal, url: page.url, flash: flash === undefined ? undefined : toRaw(flash) },
            props.audience,
        ));
});
</script>

<template>
    <ToastHost />
</template>
