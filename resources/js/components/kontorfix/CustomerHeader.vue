<script setup lang="ts">
import BrandLink from '@/components/kontorfix/BrandLink.vue';
import { offersSwitcher, switcherOptions } from '@/components/kontorfix/portalHeader';
import { customerTabs } from '@/lib/customerNav';
import { userMenuItems } from '@/lib/userMenu';
import type { SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { SearchSelect, Tabs, UserMenu } from '@noix-dev/brix-vue';
import { computed } from 'vue';

const page = usePage<SharedData>();

const user = computed(() => page.props.auth.user);

// Null on a page that addresses no portal (the settings pages): the tabs then offer one way back.
const portal = computed(() => page.props.portal ?? null);

// A path, not an absolute URL, so the brand and the tabs stay Inertia visits.
const home = route('portal.home', undefined, false);

const options = computed(() => (portal.value === null ? [] : switcherOptions(portal.value.switchable, portal.value.organization)));
const tabs = computed(() => customerTabs(portal.value, page.url, home));

function visit(value: string | number | null) {
    if (portal.value === null || value === null || String(value) === portal.value.organization.slug) {
        return;
    }

    // The landing page of the organization switched to, not the current page under another slug:
    // the addresses below /c/{orgSlug} carry ids that belong to the organization they were built for.
    router.visit(route('portal.packages.index', String(value)));
}

function onUserSelect(id: string) {
    if (id === 'logout') {
        router.post(route('logout'));
    }
}
</script>

<template>
    <div class="mx-auto flex w-full max-w-[1024px] flex-col gap-1 px-4 pt-2.5">
        <div class="flex items-center gap-3">
            <BrandLink :href="home" />
            <SearchSelect
                v-if="portal && offersSwitcher(options)"
                :model-value="portal.organization.slug"
                :options="options"
                :clearable="false"
                aria-label="Organisation wechseln"
                class="w-48 sm:w-64"
                @update:model-value="visit"
            />
            <UserMenu
                :name="user.name"
                :secondary="user.email"
                :image="user.avatar"
                :items="userMenuItems()"
                trigger="avatar"
                class="ml-auto"
                @select="onUserSelect"
            />
        </div>
        <!-- The scoped class turns the tabs' accent verdigris; see app.css. -->
        <div class="kfx-portal-tabs">
            <Tabs :items="tabs.items" :model-value="tabs.active" kind="links" variant="underline" list-label="Portalbereiche" overflow="scroll" />
        </div>
    </div>
</template>
