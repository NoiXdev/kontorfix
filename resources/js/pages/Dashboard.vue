<script setup lang="ts">
import TypeBadge from '@/components/kontorfix/TypeBadge.vue';
import { useOperatorChannel } from '@/composables/useOperatorChannel';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatDateTime } from '@/lib/dates';
import { createDebouncedReload } from '@/lib/debouncedReload';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/vue3';
import { toast } from '@noix-dev/brix-core';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, PageHeader, SegmentedBar, StatTile } from '@noix-dev/brix-vue';
import { computed, onBeforeUnmount } from 'vue';
import {
    allFailedLink,
    DASHBOARD_COPY,
    failedHeader,
    scopeLine,
    showEmptyDashboard,
    showJobsTile,
    subCount,
    syncSegments,
    syncSummary,
    typeBreakdown,
    type DashboardScope,
    type SyncCounts,
} from './dashboard';

interface Stats {
    packages: number;
    composer: number;
    npm: number;
    versions: number;
    groups: number;
    tokens: number;
    domains: number;
    upstreams: number;
    byType: Record<string, number>;
    failedJobs: number | null;
    sync: SyncCounts;
}

interface PackageRow {
    id: string;
    name: string;
    type: 'composer' | 'npm' | 'python' | 'docker';
    synced_at: string | null;
    synced_at_exact: string | null;
}

interface FailedPackage extends PackageRow {
    error: string | null;
}

interface RecentPackage extends PackageRow {
    status: string;
}

const props = defineProps<{
    scopeSummary: DashboardScope;
    stats: Stats;
    recent: RecentPackage[];
    failedPackages: FailedPackage[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: DASHBOARD_COPY.title, href: '/dashboard' }];

const copy = DASHBOARD_COPY;

const segments = computed(() => syncSegments(props.stats.sync));
const syncTotal = computed(() => segments.value.reduce((sum, s) => sum + s.value, 0));
const jobsTile = computed(() => showJobsTile(props.stats.failedJobs));
const jobsFailing = computed(() => (props.stats.failedJobs ?? 0) > 0);

// Dots are hand-built: brix 1.3.0's StatusDot always prints its label, which each row already shows.
const syncDot: Record<string, string> = {
    synced: 'bg-success',
    syncing: 'bg-info',
    pending: 'bg-muted-foreground',
    failed: 'bg-destructive',
};

/** Tooltip time in the viewer's zone; the server sends ISO-8601 with its offset. */
function exact(iso: string | null): string | undefined {
    return iso ? formatDateTime(iso, { seconds: true }) : undefined;
}

function dotFor(status: string): string {
    return syncDot[status] ?? 'bg-muted-foreground';
}

// Super admins only (the composable gates the subscription): toast the event, then refresh the data
// once the burst is over.
const reload = createDebouncedReload(() => router.reload({ only: ['stats', 'recent', 'failedPackages'] }));

useOperatorChannel({
    onSynced: (p) => {
        toast.success(copy.liveSynced(p.name));
        reload.trigger();
    },
    onFailed: (p) => {
        toast.error(copy.liveFailed(p.name));
        reload.trigger();
    },
});

onBeforeUnmount(() => reload.cancel());
</script>

<template>
    <Head :title="copy.title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="copy.title" :description="scopeLine(scopeSummary)" />

            <div class="grid gap-4 sm:grid-cols-2" :class="jobsTile ? 'lg:grid-cols-4' : 'lg:grid-cols-3'">
                <StatTile :label="copy.tiles.packages" :value="stats.packages" :detail="typeBreakdown(stats.byType)" to="/admin/packages" />
                <StatTile
                    :label="copy.tiles.registries"
                    :value="stats.groups"
                    :detail="subCount(stats.domains, 'Domain', 'Domains')"
                    to="/admin/groups"
                />
                <StatTile
                    :label="copy.tiles.tokens"
                    :value="stats.tokens"
                    :detail="subCount(stats.upstreams, 'Upstream', 'Upstreams')"
                    to="/admin/tokens"
                />
                <StatTile
                    v-if="jobsTile"
                    :label="copy.tiles.failedJobs"
                    :value="stats.failedJobs"
                    :detail="copy.tiles.toStatus"
                    :state="jobsFailing ? { label: copy.tiles.problem, tone: 'danger' } : undefined"
                    :value-tone="jobsFailing"
                    to="/admin/status"
                />
            </div>

            <Card :class="{ 'border-destructive bg-destructive-wash': failedPackages.length > 0 }">
                <CardHeader class="flex flex-row flex-wrap items-center gap-2">
                    <span
                        aria-hidden="true"
                        class="size-2 shrink-0 rounded-full"
                        :class="failedPackages.length > 0 ? 'bg-destructive' : 'bg-success'"
                    />
                    <CardTitle as="h2">{{ copy.failedPackages }}</CardTitle>
                    <template v-if="failedPackages.length > 0">
                        <Badge tone="danger">{{ failedHeader(failedPackages.length, stats.sync.failed) }}</Badge>
                        <Link
                            href="/admin/packages?status=failed"
                            class="ml-auto text-sm font-medium text-destructive-on-wash underline underline-offset-2"
                        >
                            {{ allFailedLink(stats.sync.failed) }}
                        </Link>
                    </template>
                </CardHeader>
                <CardContent>
                    <ul v-if="failedPackages.length > 0" class="flex flex-col gap-1">
                        <li v-for="p in failedPackages" :key="p.id">
                            <Link :href="`/admin/packages/${p.id}`" class="flex min-w-0 flex-col gap-1 rounded-lg px-2 py-2 hover:bg-muted">
                                <span class="flex min-w-0 items-center gap-2">
                                    <span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-destructive" />
                                    <span class="min-w-0 truncate font-mono text-sm">{{ p.name }}</span>
                                    <TypeBadge :type="p.type" class="shrink-0" />
                                    <span
                                        v-if="p.synced_at"
                                        class="ml-auto shrink-0 text-xs text-muted-foreground"
                                        :title="exact(p.synced_at_exact)"
                                    >
                                        {{ p.synced_at }}
                                    </span>
                                </span>
                                <span v-if="p.error" class="truncate text-xs text-destructive-on-wash" :title="p.error">{{ p.error }}</span>
                            </Link>
                        </li>
                    </ul>
                    <p v-else class="text-sm text-muted-foreground">{{ copy.noFailedPackages }}</p>
                </CardContent>
            </Card>

            <div v-if="!showEmptyDashboard(stats.packages)" class="grid items-start gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle as="h2">{{ copy.syncStatus }}</CardTitle>
                        <p class="text-sm text-muted-foreground">{{ syncSummary(stats.versions, stats.packages) }}</p>
                    </CardHeader>
                    <CardContent>
                        <SegmentedBar v-if="syncTotal > 0" :segments="segments" legend />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle as="h2">{{ copy.recent }}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p v-if="recent.length === 0" class="text-sm text-muted-foreground">{{ copy.noRecent }}</p>
                        <ul v-else class="flex flex-col gap-1">
                            <li v-for="r in recent" :key="r.id" class="flex min-w-0 items-center gap-2 px-2 py-2">
                                <span aria-hidden="true" class="size-2 shrink-0 rounded-full" :class="dotFor(r.status)" />
                                <span class="min-w-0 truncate font-mono text-sm">{{ r.name }}</span>
                                <TypeBadge :type="r.type" class="ml-auto shrink-0" />
                                <span v-if="r.synced_at" class="shrink-0 text-xs text-muted-foreground" :title="exact(r.synced_at_exact)">{{ r.synced_at }}</span>
                            </li>
                        </ul>
                    </CardContent>
                </Card>
            </div>

            <Card v-else>
                <EmptyState :title="copy.noRecent" :description="copy.emptyLead">
                    <template #actions>
                        <Button as-child>
                            <Link href="/admin/packages">{{ copy.createFirst }}</Link>
                        </Button>
                    </template>
                </EmptyState>
            </Card>
        </div>
    </AppLayout>
</template>
