<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { Head } from '@inertiajs/vue3';
import { EmptyState } from '@noix-dev/brix-vue';

defineProps<{
    // The viewer's own organization, by name. Safe to name here — see PackageController::
    // home(), which decides that this page is reached only by one of its members.
    organization: string;
}>();
</script>

<template>
    <Head title="Portal" />

    <AppLayout>
        <EmptyState
            size="page"
            title="Portal"
            :description="`Das Portal von ${organization} ist derzeit deaktiviert. Ein Betreiber kann es wieder aktivieren; Registries und Pakete erscheinen hier erst danach.`"
        />
    </AppLayout>
</template>
