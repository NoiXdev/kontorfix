<script setup lang="ts">
import ConsoleShell from '@/layouts/app/ConsoleShell.vue';
import CustomerShell from '@/layouts/app/CustomerShell.vue';
import { chooseShell } from '@/lib/shell';
import type { BreadcrumbItemType, SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

interface Props {
    breadcrumbs?: BreadcrumbItemType[];
}

withDefaults(defineProps<Props>(), {
    breadcrumbs: () => [],
});

const page = usePage<SharedData>();
const Shell = computed(() => (chooseShell(page.props.auth?.can) === 'console' ? ConsoleShell : CustomerShell));
</script>

<template>
    <component :is="Shell" :breadcrumbs="breadcrumbs">
        <slot />
    </component>
</template>
