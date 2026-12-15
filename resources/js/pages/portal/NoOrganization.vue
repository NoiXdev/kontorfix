<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { Head } from '@inertiajs/vue3';
import { EmptyState } from '@noix-dev/brix-vue';
</script>

<template>
    <Head title="Portal" />

    <AppLayout>
        <EmptyState
            size="page"
            title="Portal"
            description="Dieses Konto gehört noch zu keiner Organisation. Ein Betreiber muss es einer Organisation zuordnen, bevor hier Registries und Pakete erscheinen."
        />
    </AppLayout>
</template>
