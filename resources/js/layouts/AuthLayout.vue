<script setup lang="ts">
import AuthShell from '@/layouts/AuthShell.vue';

// The auth pages' layout. It keeps the props every auth page already passes and hands them,
// with both slots, to AuthShell.
defineProps<{
    title?: string;
    description?: string;
}>();
</script>

<template>
    <AuthShell :title="title" :description="description">
        <slot />
        <template v-if="$slots.footer" #footer>
            <slot name="footer" />
        </template>
    </AuthShell>
</template>
