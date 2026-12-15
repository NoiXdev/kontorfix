<script setup lang="ts">
import { offersSwitcher, switcherOptions } from '@/components/kontorfix/portalHeader';
import type { SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { SearchSelect } from '@noix-dev/brix-vue';
import { computed } from 'vue';

// Drawn only when there is a choice. Attributes go to the select, so a caller sizes it.
defineOptions({ inheritAttrs: false });

const page = usePage<SharedData>();

// Null on a page that addresses no portal (the settings pages).
const portal = computed(() => page.props.portal ?? null);

// For an operator the current organization is prepended and disabled; see switcherOptions.
const options = computed(() => (portal.value === null ? [] : switcherOptions(portal.value.switchable, portal.value.organization)));

function visit(value: string | number | null) {
    if (portal.value === null || value === null || String(value) === portal.value.organization.slug) {
        return;
    }

    // The landing page of the organization switched to, not the current page under another slug:
    // the addresses below /c/{orgSlug} carry ids that belong to the organization they were built for.
    router.visit(route('portal.packages.index', String(value)));
}
</script>

<template>
    <SearchSelect
        v-if="portal && offersSwitcher(options)"
        v-bind="$attrs"
        :model-value="portal.organization.slug"
        :options="options"
        :clearable="false"
        aria-label="Organisation wechseln"
        @update:model-value="visit"
    />
</template>
