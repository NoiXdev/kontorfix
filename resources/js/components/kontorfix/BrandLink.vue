<script setup lang="ts">
import { Link } from '@inertiajs/vue3';

// The brand mark and the word mark „kontorfix“ as one link home. `compact` draws the mark
// alone, for the navigation's narrow rail.
withDefaults(
    defineProps<{
        href: string;
        compact?: boolean;
    }>(),
    { compact: false },
);
</script>

<template>
    <Link
        :href="href"
        class="inline-flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="compact ? 'kontorfix' : undefined"
    >
        <!-- The mark's colours are the brand's own and fixed, as in AppLogo.vue (see docs/brand). -->
        <svg viewBox="0 0 96 96" class="size-7 shrink-0" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect width="96" height="96" rx="20" fill="#151F2E" />
            <circle cx="48" cy="21.5" r="3" fill="#7FB5A2" />
            <path d="M18 78V54h12V42h12V30h12v12h12v12h12v24H18Z" fill="#D07A45" />
            <rect x="43" y="60" width="10" height="18" fill="#151F2E" />
        </svg>
        <span v-if="!compact" class="truncate font-display text-lg leading-none font-extrabold tracking-tight text-foreground lowercase">
            kontor<span class="text-primary">fix</span>
        </span>
    </Link>
</template>
