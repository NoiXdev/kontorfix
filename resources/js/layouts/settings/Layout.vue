<script setup lang="ts">
import { SETTINGS_COPY, SETTINGS_NAV, currentSettingsHref, settingsTabs } from '@/lib/settingsNav';
import { usePage } from '@inertiajs/vue3';
import { NavItem, NavSection, PageHeader, Tabs, Tooltip } from '@noix-dev/brix-vue';
import { Lock } from 'lucide-vue-next';
import { computed } from 'vue';

// The settings pages' frame: heading, a grouped column from `lg` up, a link tab bar below it, and
// the page in the second column. The current entry comes from the Inertia page, never from
// `window.location`, so it is right during server rendering and after a visit.
// `wide` is for the access pages, whose tables need the full column.
defineProps<{ wide?: boolean }>();

const page = usePage();
const current = computed(() => currentSettingsHref(page.url));
const tabs = computed(() => settingsTabs(page.url));
</script>

<template>
    <div class="px-4 py-6">
        <PageHeader :title="SETTINGS_COPY.heading" :description="SETTINGS_COPY.lead" class="mb-6" />

        <div class="lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-10">
            <nav :aria-label="SETTINGS_COPY.navLabel" class="hidden lg:block">
                <NavSection v-for="group in SETTINGS_NAV" :key="group.label" :title="group.label">
                    <template v-for="item in group.items" :key="item.href">
                        <Tooltip v-if="item.gated" as="description">
                            <template #trigger>
                                <NavItem :to="item.href" :current="current === item.href">
                                    <!-- NavItem wraps its slot in a flex-1 truncate span, so label and lock share a flex row of their own. -->
                                    <span class="flex items-center gap-2">
                                        <span class="min-w-0 truncate">{{ item.label }}</span>
                                        <Lock class="ms-auto size-3.5 shrink-0" aria-hidden="true" />
                                    </span>
                                </NavItem>
                            </template>
                            <template #content>{{ SETTINGS_COPY.gatedHint }}</template>
                        </Tooltip>
                        <NavItem v-else :to="item.href" :current="current === item.href">{{ item.label }}</NavItem>
                    </template>
                </NavSection>
            </nav>

            <div class="mb-6 lg:hidden">
                <Tabs
                    :items="tabs.items"
                    :model-value="tabs.active"
                    kind="links"
                    variant="underline"
                    overflow="scroll"
                    :list-label="SETTINGS_COPY.navLabel"
                />
            </div>

            <div :class="['min-w-0', { 'max-w-2xl': !wide }]">
                <section :class="['space-y-12', { 'max-w-xl': !wide }]">
                    <slot />
                </section>
            </div>
        </div>
    </div>
</template>
