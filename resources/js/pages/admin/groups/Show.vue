<script setup lang="ts">
import ActivityTimeline from '@/components/kontorfix/ActivityTimeline.vue';
import RegistrySetup from '@/components/kontorfix/RegistrySetup.vue';
import { useUrlTab } from '@/composables/useUrlTab';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatBytes } from '@/lib/bytes';
import { type Severity } from '@/lib/severity';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { Badge, Card, CardContent, PageHeader, StatSummary, StatTile, Tabs } from '@noix-dev/brix-vue';
import { computed } from 'vue';
import { type AssignedPackage } from './packageAssignment';
import RegistryEdit from './partials/RegistryEdit.vue';
import RegistryDomains from './partials/RegistryDomains.vue';
import RegistryPackages from './partials/RegistryPackages.vue';
import RegistryTokens from './partials/RegistryTokens.vue';
import RegistryUpstreams from './partials/RegistryUpstreams.vue';
import { INDEX_COPY } from './registries';
import { type UpstreamPolicy } from './registryLinks';
import {
    DEFAULT_TAB,
    HEADER_COPY,
    headerLead,
    REGISTRY_TABS,
    REGISTRY_TABS_LABEL,
    STAT_COPY,
    TAB_HEADINGS,
    TAB_LABELS,
    type RegistryTab,
} from './registryPage';

interface GroupInfo {
    id: string;
    name: string;
    slug: string;
    public: boolean;
    portal_enabled: boolean;
    // Whether the OWNING organization's customer portal exists at all — see
    // Organization::portal_enabled's docblock. Not the same question as `portal_enabled`
    // above, which only answers whether this registry appears inside that portal once it
    // exists.
    organization_portal_enabled: boolean;
    organization: string | null;
    organization_id: string | null;
    // Supplied by App\Services\Registry\RegistryUrl — the URL form is stated once, in PHP.
    // `url_path` is the path as shown in the header, `url` the canonical URL as it stands,
    // and `url_pattern` that URL with `{registry}` where the slug goes, for the "and this is
    // what it becomes" half of the confirmation. Nothing here is assembled in this file.
    url_path: string;
    url: string;
    url_pattern: string;
}

// The assignment, not just the package: `shared` says whether other tenants receive it
// too, and `available_until`/`in_force` say whether this registry actually serves it right
// now. See `./packageAssignment` for what an expiry does — it is not what it looks like.
type PackageRow = AssignedPackage;

interface DomainRow {
    id: string;
    hostname: string;
}

interface UpstreamRow {
    id: string;
    type: string;
    url: string;
    policy: UpstreamPolicy;
}

// The registry's tokens that are not revoked (GroupController::show()).
interface TokenRow {
    id: string;
    name: string;
    ability: 'read' | 'publish';
    // A German relative string ("vor 3 Tagen"), or null for never used.
    last_used_at: string | null;
    // `YYYY-MM-DD`, or null for a token that never expires.
    expires_at: string | null;
}

interface Setup {
    composer: string;
    auth: string;
    npm: string;
    pip: string;
    twine: string;
    // Docker's raw facts, forwarded verbatim to RegistrySetup — see SetupSnippetBuilder.
    // Named here rather than left off: this interface used to omit them, which let the page
    // forward a payload whose Docker half it did not describe at all.
    dockerHost: string;
    dockerRepositoryPrefix: string;
    dockerHasDomain: boolean;
    dockerExample: string | null;
}

interface ActivityRow {
    id: number;
    log_name: string | null;
    event: string | null;
    description: string;
    subject_type: string | null;
    subject_id: string | null;
    subject_label: string | null;
    causer: string | null;
    changes: Record<string, unknown>;
    created_at: string | null;
    created_at_exact: string | null;
}

const props = defineProps<{
    group: GroupInfo;
    packages: PackageRow[];
    domains: DomainRow[];
    upstreams: UpstreamRow[];
    tokens: TokenRow[];
    setup: Setup;
    // What this organization MAY serve (RegistryTypeService::effectiveFor()), not what is
    // already in the registry. This used to be `[...new Set(packages.map(p => p.type))]`
    // computed in this file, and a registry with no packages therefore showed no setup
    // instructions at all — the state every registry is in on the day it is created.
    types: string[];
    stats: { downloads: number; storage_bytes: number; packages: number };
    activities: ActivityRow[];
    // The application's own calendar day (`YYYY-MM-DD`), from the controller. Not derived
    // from the browser clock: the application runs in UTC and a browser west of it is on
    // the previous day for several hours, so the two would disagree about whether a chosen
    // date has already passed.
    today: string;
    // Whether the current caller may open admin.organizations.show — customer/organization
    // management is super-admin only (see EnsureSuperAdmin). Decided server-side rather than
    // re-derived here: see GroupController::show()'s docblock on the field of the same name.
    can_manage_organization: boolean;
    // The registry's own vulnerability-blocking threshold and grace period, plus whether
    // scanning is switched on for the instance at all — see GroupController::show()'s
    // docblock on the field of the same name for why `enabled` is not this registry's own
    // setting.
    scan_blocking: { enabled: boolean; severity: Severity | null; grace_days: number };
}>();

const breadcrumbs: BreadcrumbItem[] = [
    { title: INDEX_COPY.title, href: route('admin.groups.index') },
    { title: props.group.name, href: route('admin.groups.show', props.group.id) },
];

// --- Tabs, in the URL (V38) ---
const tab = useUrlTab<RegistryTab>(() => REGISTRY_TABS, DEFAULT_TAB);
const tabItems = REGISTRY_TABS.map((value) => ({ value, label: TAB_LABELS[value] }));

const pageProps = usePage();
// Attaching a hostname is operator-only server-side (routes/web.php) — a hostname is an
// instance-wide, globally unique claim. Detaching stays with the owning organization.
const isSuper = computed(() => (pageProps.props.auth as { can?: { super?: boolean } } | undefined)?.can?.super === true);
const canAttachDomain = isSuper;
</script>

<template>
    <Head :title="props.group.name" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-6 p-4">
            <header class="flex flex-col gap-3">
                <!-- brix draws the description as plain text, so the address is no longer set in mono. -->
                <PageHeader :title="props.group.name" :description="headerLead(props.group.url_path, props.group.organization)">
                    <template #badges>
                        <Badge :tone="props.group.public ? 'success' : 'neutral'">
                            {{ props.group.public ? HEADER_COPY.public : HEADER_COPY.private }}
                        </Badge>
                        <Badge v-if="!props.group.portal_enabled" tone="neutral" :title="INDEX_COPY.collectionTitle">
                            {{ INDEX_COPY.collection }}
                        </Badge>
                    </template>
                    <!-- The activity log is operator-only (V38); anyone else would land on a 403. -->
                    <template v-if="isSuper" #actions>
                        <Link
                            :href="route('admin.activity.index', { subject_type: 'Group', subject_id: props.group.id })"
                            class="text-sm text-primary-on-wash underline-offset-4 hover:underline"
                        >
                            {{ HEADER_COPY.activity }}
                        </Link>
                    </template>
                </PageHeader>

                <!-- Rolled up over every assigned package, lapsed assignments included. -->
                <StatSummary class="w-fit">
                    <StatTile
                        size="summary"
                        :label="STAT_COPY.downloads"
                        :value="props.stats.downloads.toLocaleString('de-DE')"
                        :detail="STAT_COPY.downloadsDetail"
                    />
                    <StatTile size="summary" :label="STAT_COPY.storage" :value="formatBytes(props.stats.storage_bytes)" />
                    <StatTile size="summary" :label="STAT_COPY.packages" :value="props.stats.packages" />
                </StatSummary>
            </header>

            <Tabs
                :items="tabItems"
                :model-value="tab"
                kind="tabs"
                :list-label="REGISTRY_TABS_LABEL"
                @update:model-value="tab = $event as RegistryTab"
            >
                <template #bearbeiten>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.bearbeiten }}</h2>
                        <RegistryEdit
                            :group="props.group"
                            :can-manage-organization="props.can_manage_organization"
                            :scan-blocking="props.scan_blocking"
                        />
                    </div>
                </template>

                <template #pakete>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.pakete }}</h2>
                        <RegistryPackages :group-id="props.group.id" :packages="props.packages" :today="props.today" />
                    </div>
                </template>

                <template #domains>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.domains }}</h2>
                        <RegistryDomains :group-id="props.group.id" :domains="props.domains" :can-attach-domain="canAttachDomain" />
                    </div>
                </template>

                <template #upstreams>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.upstreams }}</h2>
                        <RegistryUpstreams :group-id="props.group.id" :upstreams="props.upstreams" />
                    </div>
                </template>

                <template #tokens>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.tokens }}</h2>
                        <RegistryTokens :group-id="props.group.id" :organization-id="props.group.organization_id" :tokens="props.tokens" />
                    </div>
                </template>

                <template #einrichtung>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.einrichtung }}</h2>
                        <RegistrySetup
                            :snippets="props.setup"
                            :types="props.types"
                            audience="operator"
                            store-route="admin.tokens.store"
                            :store-payload="{ organization_id: props.group.organization_id, group_id: props.group.id }"
                            :personal-tokens="props.tokens"
                            :can-attach-domain="canAttachDomain"
                        />
                    </div>
                </template>

                <template #aktivitaet>
                    <div class="flex flex-col gap-4 pt-4">
                        <h2 class="text-lg font-semibold">{{ TAB_HEADINGS.aktivitaet }}</h2>
                        <Card>
                            <CardContent>
                                <ActivityTimeline :activities="props.activities" compact />
                            </CardContent>
                        </Card>
                    </div>
                </template>
            </Tabs>
        </div>
    </AppLayout>
</template>
