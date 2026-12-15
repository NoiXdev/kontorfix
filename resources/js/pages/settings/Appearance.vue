<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { AppearancePicker } from '@noix-dev/brix-vue';

import HeadingSmall from '@/components/HeadingSmall.vue';
import { type BreadcrumbItem } from '@/types';

import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';

const breadcrumbItems: BreadcrumbItem[] = [
    {
        title: 'Appearance settings',
        href: '/settings/appearance',
    },
];
</script>

<template>
    <AppLayout :breadcrumbs="breadcrumbItems">
        <Head title="Appearance settings" />

        <SettingsLayout>
            <div class="space-y-6">
                <HeadingSmall title="Appearance settings" description="Update your account's appearance settings" />
                <AppearancePicker :themes="['kontorfix']" storage-prefix="kontorfix" layout="rows" :groups="['mode', 'tableDensity']" />
            </div>
        </SettingsLayout>
    </AppLayout>
</template>
