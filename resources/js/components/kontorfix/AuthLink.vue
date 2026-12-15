<script setup lang="ts">
import { Link } from '@inertiajs/vue3';

// An inline text link on the auth pages, in the primary ink the approved mockup draws
// (`--primary-on-wash`, 4.5:1 or more on the card and on the page ground in both modes).
// Every other attribute (`method`, `as`, …) falls through to the Inertia link.
defineProps<{
    href: string;
}>();
</script>

<template>
    <Link
        :href="href"
        class="rounded-sm text-primary-on-wash underline decoration-1 underline-offset-3 outline-none hover:decoration-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
        <slot />
    </Link>
</template>
