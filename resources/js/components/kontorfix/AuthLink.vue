<script setup lang="ts">
import { AUTH_LINK_CLASS } from '@/lib/authLink';
import { Link } from '@inertiajs/vue3';

// An inline text link on the auth pages (the look is `AUTH_LINK_CLASS`). Every other attribute
// (`method`, `as`, …) falls through to the Inertia link, so `as="button"` renders a POST link.
defineProps<{
    href: string;
}>();
</script>

<template>
    <Link :href="href" :class="AUTH_LINK_CLASS">
        <slot />
    </Link>
</template>
