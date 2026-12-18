<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { APPEARANCE_PREFIX } from '@/lib/appearance';
import { settingsCrumbs } from '@/lib/settingsNav';
import { Head } from '@inertiajs/vue3';
import { AppearancePicker, SettingsCard } from '@noix-dev/brix-vue';
import { APPEARANCE_COPY as COPY } from './account';
</script>

<template>
    <Head :title="COPY.title" />

    <AppLayout :breadcrumbs="settingsCrumbs('/settings/appearance')">
        <SettingsLayout>
            <SettingsCard :title="COPY.card" :description="COPY.lead">
                <AppearancePicker :themes="['kontorfix']" :storage-prefix="APPEARANCE_PREFIX" layout="rows" :groups="['mode', 'tableDensity']" />
            </SettingsCard>
        </SettingsLayout>
    </AppLayout>
</template>
