<script setup lang="ts">
import CustomerHeader from '@/components/kontorfix/CustomerHeader.vue';
import { operatorBannerNote } from '@/components/kontorfix/portalHeader';
import { SHELL_KEY } from '@/lib/shell';
import type { BreadcrumbItemType, SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { Callout, FrameCentred } from '@noix-dev/brix-vue';
import { computed, provide } from 'vue';

// Accepted for parity with ConsoleShell, so a page can hand either shell the same props. The
// customer header carries no breadcrumbs (the approved mockup has none), so it is not read.
withDefaults(defineProps<{ breadcrumbs?: BreadcrumbItemType[] }>(), {
    breadcrumbs: () => [],
});

provide(SHELL_KEY, 'customer');

const page = usePage<SharedData>();
const portal = computed(() => page.props.portal ?? null);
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
            <Callout v-if="portal?.viewing_as_operator" tone="info" class="m-4 mb-0">
                {{ operatorBannerNote(portal.organization.name) }}
            </Callout>
            <slot />
        </main>
    </FrameCentred>
</template>
