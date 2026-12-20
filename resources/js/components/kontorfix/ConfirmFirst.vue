<script setup lang="ts">
import { useConfirmFreshness } from '@/composables/useConfirmFreshness';
import { Button } from '@noix-dev/brix-vue';
import { confirmFirstView } from './confirmFirst';

/**
 * Wraps an inline create form. While the password confirmation is fresh the form shows; once it
 * is stale a button sends the person through the confirmation first and back, so nothing typed is
 * ever lost to the server's detour.
 *
 * A form the person has typed into (`dirty`) stays mounted past the deadline, with the button
 * drawn above it (G9-6): unmounting it would drop the input. See confirmFirstView().
 *
 * `returnTo` is where the confirmation sends the person back to; without it, the current page. A
 * parent whose form is opened by a URL flag passes the flagged URL so the form is open on return.
 *
 * The form's submit is the click that matters here, so it asks the clock too: a tab that slept
 * past the deadline still shows the form, and its submit does not send but turns the view stale,
 * which draws the button. The wrapper is `display: contents`, so the parent's layout sees the form
 * as before.
 */
const props = withDefaults(defineProps<{ dirty?: boolean; returnTo?: string }>(), { dirty: false, returnTo: undefined });

const { fresh, isFresh, confirmFirst } = useConfirmFreshness();

function guardSubmit(event: Event) {
    if (!isFresh()) {
        event.preventDefault();
        event.stopPropagation();
    }
}
</script>

<template>
    <Button v-if="confirmFirstView(fresh, props.dirty).button" type="button" variant="outline" @click="confirmFirst(props.returnTo)">
        Zum Erstellen kurz bestätigen
    </Button>
    <div v-if="confirmFirstView(fresh, props.dirty).slot" class="contents" @submit.capture="guardSubmit">
        <slot />
    </div>
</template>
