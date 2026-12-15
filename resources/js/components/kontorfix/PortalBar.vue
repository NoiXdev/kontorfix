<script setup lang="ts">
import PortalAreaTabs from '@/components/kontorfix/PortalAreaTabs.vue';
import PortalOrgSwitcher from '@/components/kontorfix/PortalOrgSwitcher.vue';
import { operatorBannerNote } from '@/components/kontorfix/portalHeader';
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { Callout } from '@noix-dev/brix-vue';
import { computed } from 'vue';

// The console shell's portal bar: the operator notice, then the areas on the left and the
// organization switcher on the right. Below `sm` the switcher takes its own row above the
// areas, so the three tabs keep the full width. The shell mounts it only where `portal` is
// non-null.
const page = usePage<SharedData>();
const portal = computed(() => page.props.portal ?? null);
</script>

<template>
    <div v-if="portal" class="pt-4">
        <Callout v-if="portal.viewing_as_operator" tone="info" class="mx-4 mb-4">
            {{ operatorBannerNote(portal.organization.name) }}
        </Callout>
        <div class="flex flex-col gap-2 border-b border-border px-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
            <div class="min-w-0 flex-1">
                <PortalAreaTabs />
            </div>
            <PortalOrgSwitcher class="order-first w-full sm:order-none sm:mb-2 sm:w-64 sm:shrink-0" />
        </div>
    </div>
</template>
