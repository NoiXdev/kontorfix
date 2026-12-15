<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import { Badge, EmptyState } from '@noix-dev/brix-vue';
import { Package } from 'lucide-vue-next';
import { lapsedBadge, registryPackageCount } from './portalPackages';

interface RegistryRow {
    id: string;
    name: string;
    slug: string;
    url: string;
    /** What this registry actually delivers — RegistryAccessService's answer. */
    served_count: number;
    /**
     * How many assignments the registry page will list. It lists lapsed ones too, marked, so
     * this is the larger number whenever something has lapsed and the card has to say which
     * of the two it is showing.
     */
    assigned_count: number;
}

const props = defineProps<{
    // The organization the URL addresses. The portal is addressed by organization, so it
    // is the first segment of every portal link this page builds.
    orgSlug: string;
    registries: RegistryRow[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Registries', href: `/c/${props.orgSlug}/registries` }];
</script>

<template>
    <Head title="Registries" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <h1 class="text-xl font-semibold">Registries</h1>

            <div v-if="props.registries.length > 0" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <!-- The whole card is the link, so the focus ring sits on the card itself. -->
                <Link
                    v-for="registry in props.registries"
                    :key="registry.id"
                    :href="route('portal.registries.show', [props.orgSlug, registry.id])"
                    class="block rounded-xl border border-border bg-card p-5 text-card-foreground transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
                >
                    <h2 class="text-base font-semibold">{{ registry.name }}</h2>
                    <p class="mt-3 font-mono text-sm break-all text-muted-foreground">{{ registry.url }}</p>
                    <p class="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <Package class="size-4" aria-hidden="true" />
                        <!-- The sentence lives in the tested module, not here: it is a
                             factual claim about what this registry delivers, and it was
                             the German on this page that nothing could check. -->
                        <span>{{ registryPackageCount(registry.served_count, registry.assigned_count) }}</span>
                        <Badge v-if="lapsedBadge(registry.served_count, registry.assigned_count)" tone="warning">
                            {{ lapsedBadge(registry.served_count, registry.assigned_count) }}
                        </Badge>
                    </p>
                </Link>
            </div>

            <EmptyState v-else hide-title description="Noch keine Registries verfügbar." />
        </div>
    </AppLayout>
</template>
