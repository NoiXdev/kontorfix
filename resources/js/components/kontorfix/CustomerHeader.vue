<script setup lang="ts">
import BrandLink from '@/components/kontorfix/BrandLink.vue';
import PortalAreaTabs from '@/components/kontorfix/PortalAreaTabs.vue';
import PortalOrgSwitcher from '@/components/kontorfix/PortalOrgSwitcher.vue';
import { userMenuItems } from '@/lib/userMenu';
import type { SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { UserMenu } from '@noix-dev/brix-vue';
import { computed } from 'vue';

const page = usePage<SharedData>();

const user = computed(() => page.props.auth.user);

// A path, not an absolute URL, so the brand stays an Inertia visit.
const home = route('portal.home', undefined, false);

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
            <PortalOrgSwitcher class="w-48 sm:w-64" />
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
        <PortalAreaTabs />
    </div>
</template>
