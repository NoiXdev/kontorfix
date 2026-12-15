<script lang="ts">
// The shell remounts on each visit, so what was delivered is remembered across mounts, here at
// module level rather than per instance.
let delivered: object | null = null;
</script>

<script setup lang="ts">
import { deliverFlash } from '@/lib/portalToasts';
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';
import { ToastHost } from '@noix-dev/brix-vue';
import { onMounted, toRaw, watch } from 'vue';

// The portal's toasts: brix's host plus a watcher that feeds `flash.success` into the queue. The
// shells mount it only where `portal` is non-null, so the admin pages' own FlashToast never doubles.
const page = usePage<SharedData>();

function deliver() {
    const flash = page.props.flash;
    const next = deliverFlash(delivered, flash === undefined ? undefined : toRaw(flash));

    delivered = next.delivered;

    if (next.message !== null) {
        toast.success(next.message);
    }
}

// The flash object is replaced by every response; see portalToasts.ts.
watch(() => page.props.flash, deliver);

// The first paint is server-rendered, so no visit fires for it.
onMounted(deliver);
</script>

<template>
    <ToastHost />
</template>
