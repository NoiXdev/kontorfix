<script setup lang="ts">
import BrandLink from '@/components/kontorfix/BrandLink.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@noix-dev/brix-vue';

// The frame of every sign-in and account page (auth.html): the brand above one card of at most
// 360px, centred on the page ground. The card's title is the page's only h1; the `footer` slot
// is the line under the card („Noch kein Konto? Registrieren“).
defineProps<{
    title?: string;
    description?: string;
}>();

defineSlots<{
    /** The card's body: the form, its notices and the other ways in. */
    default?: () => unknown;
    /** A short line under the card, usually a link to the neighbouring page. */
    footer?: () => unknown;
}>();
</script>

<template>
    <div class="flex min-h-svh flex-col items-center bg-background px-4 py-10 text-foreground sm:justify-center sm:px-6">
        <header class="mb-6">
            <BrandLink :href="route('home')" />
        </header>

        <main class="w-full max-w-[360px]">
            <Card class="gap-5 py-6">
                <CardHeader v-if="title || description" class="px-6">
                    <CardTitle v-if="title" as="h1" size="xl" class="font-extrabold tracking-tight">{{ title }}</CardTitle>
                    <CardDescription v-if="description" class="leading-relaxed">{{ description }}</CardDescription>
                </CardHeader>
                <CardContent class="px-6">
                    <slot />
                </CardContent>
            </Card>

            <div v-if="$slots.footer" class="mt-4 text-center text-sm text-muted-foreground">
                <slot name="footer" />
            </div>
        </main>
    </div>
</template>
