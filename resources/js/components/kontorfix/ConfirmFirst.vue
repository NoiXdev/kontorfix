<script setup lang="ts">
import { useConfirmFreshness } from '@/composables/useConfirmFreshness';
import { Button } from '@noix-dev/brix-vue';

/**
 * Wraps an inline create form. While the password confirmation is fresh the form shows; once it
 * is stale a button sends the person through the confirmation first and back, so nothing typed is
 * ever lost to the server's detour.
 */
const { fresh, confirmFirst } = useConfirmFreshness();
</script>

<template>
    <slot v-if="fresh" />
    <Button v-else type="button" variant="outline" @click="confirmFirst()">Zum Erstellen kurz bestätigen</Button>
</template>
