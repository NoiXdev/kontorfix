<script setup lang="ts">
import CustomerHeader from '@/components/kontorfix/CustomerHeader.vue';
import ShellToasts from '@/components/kontorfix/ShellToasts.vue';
import { isSettingsPath } from '@/lib/shellToasts';
import type { BreadcrumbItemType, SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { FrameCentred } from '@noix-dev/brix-vue';
import { computed } from 'vue';

// Accepted for parity with ConsoleShell, so a page can hand either shell the same props. The
// customer header carries no breadcrumbs (the approved mockup has none), so it is not read.
withDefaults(defineProps<{ breadcrumbs?: BreadcrumbItemType[] }>(), {
    breadcrumbs: () => [],
});

const page = usePage<SharedData>();
const portal = computed(() => page.props.portal ?? null);
// The settings pages have no portal but still toast their flash.
const toasts = computed(() => portal.value !== null || isSettingsPath(page.url));
</script>

<template>
    <!--
        FrameCentred draws its column with its own padding (px-5 pt-[18px] pb-6). The pages bring their
        own p-4, as under ConsoleShell, so the frame's padding is switched off from the root; the
        column's width cap stays. The document scrolls and the bar sticks, as the frame intends.
    -->
    <FrameCentred width="page" class="min-h-dvh bg-background text-foreground [&>[data-slot=frame-content]]:p-0">
        <template #bar>
            <header class="border-b border-border bg-card">
                <CustomerHeader />
            </header>
        </template>

        <main>
            <slot />
        </main>
        <ShellToasts v-if="toasts" audience="portal" />
    </FrameCentred>
</template>
