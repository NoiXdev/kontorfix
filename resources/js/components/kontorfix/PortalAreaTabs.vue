<script setup lang="ts">
import { customerTabs } from '@/lib/customerNav';
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { Tabs } from '@noix-dev/brix-vue';
import { computed } from 'vue';

// The portal's areas as brix link tabs (Pakete, Registries, Einrichtung), shared by both shells.
// The prefix rule and the hrefs live in portalHeader.ts; where no portal is addressed (the
// settings pages) there is one tab leading back to the portal.
const page = usePage<SharedData>();

const portal = computed(() => page.props.portal ?? null);

// A path, not an absolute URL, so the tabs stay Inertia visits.
const home = route('portal.home', undefined, false);
const tabs = computed(() => customerTabs(portal.value, page.url, home));
</script>

<template>
    <!-- The scoped class turns the tabs' accent verdigris; see app.css. Tabs sets aria-current="page". -->
    <div class="kfx-portal-tabs">
        <Tabs :items="tabs.items" :model-value="tabs.active" kind="links" variant="underline" list-label="Portalbereiche" overflow="scroll" />
    </div>
</template>
