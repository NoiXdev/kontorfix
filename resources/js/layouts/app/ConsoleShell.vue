<script setup lang="ts">
import BrandLink from '@/components/kontorfix/BrandLink.vue';
import ConsoleSearch from '@/components/kontorfix/ConsoleSearch.vue';
import ScopeSwitcher from '@/components/kontorfix/ScopeSwitcher.vue';
import { toBreadcrumbs } from '@/lib/breadcrumbs';
import { consoleFooterNav, consoleNav } from '@/lib/consoleNav';
import { searchShortcutKeys } from '@/lib/consoleSearch';
import { navCurrent, normalisePath } from '@/lib/navPath';
import { SHELL_KEY } from '@/lib/shell';
import { userMenuItems } from '@/lib/userMenu';
import type { BreadcrumbItemType, SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import {
    Breadcrumbs,
    BuildStamp,
    Button,
    FrameSidebar,
    NavItem,
    NavMenuButton,
    NavSidebar,
    ResultWindowTrigger,
    UserMenu,
    useBreakpoint,
} from '@noix-dev/brix-vue';
import { useLocalStorage } from '@vueuse/core';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-vue-next';
import { computed, provide, ref, type Component } from 'vue';

const props = withDefaults(defineProps<{ breadcrumbs?: BreadcrumbItemType[] }>(), {
    breadcrumbs: () => [],
});

provide(SHELL_KEY, 'console');

const page = usePage<SharedData>();
const can = computed(() => page.props.auth.can ?? { console: false, super: false });
const user = computed(() => page.props.auth.user);

// A path, not an absolute URL: brix hands an address with a scheme to a plain anchor, and the
// portal link should stay an Inertia visit.
const nav = computed(() => consoleNav(can.value, route('portal.home', undefined, false)));
const current = computed(() => navCurrent(nav.value, page.url));

// The footer tools all open in a new tab, as they did in the old sidebar: Horizon and the API
// browser are not Inertia pages, and the repository is on another site.
const footerLinks = computed(() =>
    consoleFooterNav(can.value).flatMap((node) =>
        'label' in node && typeof node.to === 'string' ? [{ label: node.label, to: node.to, icon: node.icon as Component }] : [],
    ),
);

const crumbs = computed(() => toBreadcrumbs(props.breadcrumbs));
const stamp = computed(() => (page.props.appVersion ? `Kontorfix v${page.props.appVersion}` : undefined));

// The rail is remembered across visits; below `lg` the column is a drawer instead.
const collapsed = useLocalStorage('kontorfix.navCollapsed', false);
const wide = useBreakpoint('lg');
const drawer = computed(() => !wide.value);
const drawerOpen = ref(false);

const searchOpen = ref(false);
const searchKeys = searchShortcutKeys(typeof navigator === 'undefined' ? '' : navigator.platform);

function onUserSelect(id: string) {
    if (id === 'logout') {
        router.post(route('logout'));
    }
}
</script>

<template>
    <div class="h-dvh bg-background text-foreground">
        <FrameSidebar :scroll-key="normalisePath(page.url)">
            <template #bar>
                <header class="flex h-13 items-center gap-3 border-b border-border bg-background px-4">
                    <NavMenuButton v-if="drawer" :aria-expanded="drawerOpen" @click="drawerOpen = true" />
                    <Button
                        v-else
                        type="button"
                        variant="ghost"
                        size="icon"
                        :aria-label="collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'"
                        @click="collapsed = !collapsed"
                    >
                        <PanelLeftOpen v-if="collapsed" aria-hidden="true" />
                        <PanelLeftClose v-else aria-hidden="true" />
                    </Button>
                    <div class="min-w-0 flex-1">
                        <Breadcrumbs v-if="crumbs.length > 0" :items="crumbs" />
                    </div>
                    <ResultWindowTrigger label="Suchen" :keys="searchKeys" class="w-36 shrink-0 sm:w-60" @click="searchOpen = true" />
                </header>
            </template>

            <template #nav>
                <NavSidebar
                    :items="nav"
                    :current="current"
                    :collapsed="collapsed && !drawer"
                    :drawer="drawer"
                    :open="drawerOpen"
                    close-on-navigate
                    close-above="lg"
                    aria-label="Hauptnavigation"
                    @update:collapsed="collapsed = $event"
                    @update:open="drawerOpen = $event"
                >
                    <template #brand>
                        <BrandLink :href="route('dashboard')" />
                    </template>

                    <template #top="{ collapsed: rail }">
                        <div v-if="!drawer" class="flex items-center px-1.5 pt-1 pb-3" :class="rail ? 'justify-center px-0' : ''">
                            <BrandLink :href="route('dashboard')" :compact="rail" />
                        </div>
                        <ScopeSwitcher v-if="!rail" class="mb-2" />
                    </template>

                    <template #footer="{ collapsed: rail }">
                        <div class="flex flex-col gap-px border-t border-sidebar-border pt-2" :class="rail ? 'items-center' : ''">
                            <NavItem v-for="link in footerLinks" :key="link.label" :to="link.to" :label="link.label" target="_blank">
                                <template #icon>
                                    <component :is="link.icon" />
                                </template>
                                {{ link.label }}
                            </NavItem>
                            <UserMenu
                                :name="user.name"
                                :secondary="user.email"
                                :image="user.avatar"
                                :items="userMenuItems()"
                                :trigger="rail ? 'avatar' : 'row'"
                                :side="rail ? 'right' : undefined"
                                class="mt-1"
                                @select="onUserSelect"
                            />
                            <BuildStamp v-if="!rail" :version="stamp" />
                        </div>
                    </template>
                </NavSidebar>
            </template>

            <slot />
        </FrameSidebar>

        <ConsoleSearch v-model:open="searchOpen" />
    </div>
</template>
