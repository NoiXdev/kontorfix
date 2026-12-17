<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/vue3';
import {
    Badge,
    Button,
    Callout,
    Disclosure,
    PageHeader,
    StatSummary,
    StatTile,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import { DECISION_COLUMNS, decisionBadge, formatPushedAt, tagCount } from '../packages/dockerRetention';
import ApplyPolicyDialog from './partials/ApplyPolicyDialog.vue';
import { DRY_RUN_EXCLUDES_INLINE_NOTE, DRY_RUN_EXPLANATION } from './policies';
import { DRY_RUN_TILES, NO_GOVERNED, NO_TAGS_ROW, repositoryCount, reportLine, truncationNotice } from './retentionPages';

interface ReportTag {
    name: string;
    pushed_at: string | null;
    keep: boolean;
    reason: string | null;
}

interface PackageReport {
    package: { id: string; name: string };
    // Mirrors RetentionReport::toArray(): never a bare policy, since an inline rule set has
    // no policy row.
    source: { tier: string; label: string | null; policy_id: string | null };
    kept_count: number;
    removed_count: number;
    tags: ReportTag[];
}

const props = defineProps<{
    policy: { id: string; name: string };
    reports: PackageReport[];
    totals: { removed: number; kept: number };
    packages_evaluated: number;
    packages_truncated: number;
}>();

const title = `Probelauf: ${props.policy.name}`;

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Retention', href: route('admin.retention-policies.index') },
    { title, href: route('admin.retention-policies.dry-run', props.policy.id) },
];

const applyOpen = ref(false);
</script>

<template>
    <Head :title="title" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex max-w-5xl flex-1 flex-col gap-6 p-4">
            <PageHeader :title="title" :description="`${DRY_RUN_EXPLANATION} ${DRY_RUN_EXCLUDES_INLINE_NOTE}`">
                <template #actions>
                    <Button variant="destructive" :disabled="props.totals.removed === 0" @click="applyOpen = true">Jetzt anwenden</Button>
                </template>
            </PageHeader>

            <StatSummary class="w-fit">
                <StatTile size="summary" :label="DRY_RUN_TILES.removed" :value="tagCount(props.totals.removed)" />
                <StatTile size="summary" :label="DRY_RUN_TILES.kept" :value="tagCount(props.totals.kept)" />
                <StatTile size="summary" :label="DRY_RUN_TILES.evaluated" :value="repositoryCount(props.packages_evaluated)" />
            </StatSummary>

            <!-- A bounded report SAYS it is bounded — silent truncation reads as full coverage. -->
            <Callout v-if="props.packages_truncated > 0" tone="warning">{{ truncationNotice(props.packages_truncated) }}</Callout>

            <p v-if="props.reports.length === 0" class="text-sm text-muted-foreground">{{ NO_GOVERNED }}</p>

            <section v-for="report in props.reports" :key="report.package.id" class="rounded-lg border border-border">
                <Disclosure :open="report.removed_count > 0" title-as="h2">
                    <template #summary>
                        <span class="font-mono break-words">{{ report.package.name }}</span>
                    </template>
                    <template #end>
                        <span class="text-sm text-muted-foreground">{{ reportLine(report.removed_count, report.kept_count) }}</span>
                    </template>

                    <Table :aria-label="report.package.name">
                        <TableHeader>
                            <TableRow>
                                <TableHead v-for="column in DECISION_COLUMNS" :key="column">{{ column }}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow v-for="tag in report.tags" :key="tag.name" class="align-top">
                                <TableCell class="font-mono break-words whitespace-normal">{{ tag.name }}</TableCell>
                                <TableCell class="text-muted-foreground">{{ formatPushedAt(tag.pushed_at) }}</TableCell>
                                <TableCell>
                                    <Badge :tone="decisionBadge(tag.keep).tone">{{ decisionBadge(tag.keep).label }}</Badge>
                                </TableCell>
                                <!-- An em dash for a removed tag, never an empty cell: empty reads like a missing
                                     value, the dash reads as "no rule keeps it". -->
                                <TableCell class="min-w-40 break-words whitespace-normal text-muted-foreground">{{ tag.reason ?? '—' }}</TableCell>
                            </TableRow>
                            <TableEmpty v-if="report.tags.length === 0" :colspan="DECISION_COLUMNS.length" class="text-muted-foreground">
                                {{ NO_TAGS_ROW }}
                            </TableEmpty>
                        </TableBody>
                    </Table>
                </Disclosure>
            </section>

            <ApplyPolicyDialog
                v-model:open="applyOpen"
                :policy="props.policy"
                :removed="props.totals.removed"
                :truncated="props.packages_truncated"
            />
        </div>
    </AppLayout>
</template>
