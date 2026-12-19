<script setup lang="ts">
import { useConfirmFreshness } from '@/composables/useConfirmFreshness';
import { Button } from '@noix-dev/brix-vue';

/**
 * Wraps an inline create form. While the password confirmation is fresh the form shows; once it
 * is stale a button sends the person through the confirmation first and back, so nothing typed is
 * ever lost to the server's detour.
 *
 * The form's submit is the click that matters here, so it asks the clock too: a tab that slept
 * past the deadline still shows the form, and its submit swaps to the button instead of sending.
 * The wrapper is `display: contents`, so the parent's layout sees the form as before.
 */
const { fresh, isFresh, confirmFirst } = useConfirmFreshness();

function guardSubmit(event: Event) {
    if (!isFresh()) {
        event.preventDefault();
        event.stopPropagation();
    }
}
</script>

<template>
    <div v-if="fresh" class="contents" @submit.capture="guardSubmit">
        <slot />
    </div>
    <Button v-else type="button" variant="outline" @click="confirmFirst()">Zum Erstellen kurz bestätigen</Button>
</template>
