<script setup lang="ts">
import ActivityTimeline from '@/components/kontorfix/ActivityTimeline.vue';
import { useActivityQuery, type ActivityFilters } from '@/composables/useActivityQuery';
import AppLayout from '@/layouts/AppLayout.vue';
import { ACTIVITY_COPY, logOptions as buildLogOptions, scopeNotice, type ActivityScope } from '@/lib/activityPresentation';
import { type ActivityEntry } from '@/lib/activityGroups';
import { mergeQuery } from '@/lib/listingQuery';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/vue3';
import { ActiveFilters, Button, Callout, EmptyState, FilterBar, PageHeader, Pagination, SegmentedChoice, SelectField } from '@noix-dev/brix-vue';
import { computed } from 'vue';

interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
}

const props = defineProps<{
    activities: Paginated<ActivityEntry>;
    filters: ActivityFilters;
    scope: ActivityScope;
    logNames: string[];
    pageSizes: number[];
}>();

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Aktivität', href: '/admin/activity' }];

// Every control on this page writes into the query string and nothing else — no local
// filtering. `useActivityQuery` builds those parameters (and is where they are tested);
// the page only renders the current values and hands changes back.
const { logFilter, setLog, setDirection, setPerPage, clearScope } = useActivityQuery(() => props.filters);

const logOptions = computed(() => buildLogOptions(props.logNames));
const logLabel = computed(() => logOptions.value.find((option) => option.value === logFilter.value && option.value !== '')?.label ?? null);

const directionOptions = [
    { value: 'desc', label: ACTIVITY_COPY.newestFirst },
    { value: 'asc', label: ACTIVITY_COPY.oldestFirst },
];
const directionName = computed(() => (props.filters.direction === 'desc' ? ACTIVITY_COPY.newestFirst : ACTIVITY_COPY.oldestFirst));

// The area is the one filter the select cannot clear itself (an empty value is "nothing
// chosen" there), so it is also drawn as a removable pill, next to the bar's reset.
const activeFilters = computed(() => (logLabel.value ? [{ id: 'log', label: `Bereich: ${logLabel.value}` }] : []));

const notice = computed(() => scopeNotice(props.scope));

// Any of the four filters makes an empty list an answer to a question rather than a fresh
// install, so it gets its own words and a way back.
const filtered = computed(() => Boolean(props.filters.log || props.filters.subject_type || props.filters.subject_id || props.filters.causer));
const filteredEmpty = computed(() => filtered.value && props.activities.data.length === 0);
const emptyText = computed(() => ACTIVITY_COPY.filteredEmptyText(props.scope, logLabel.value));

// The direction control only ever writes `sort=created_at` (see `useActivityQuery`), but the
// controller also accepts `description` and `log_name` for a hand-edited or bookmarked URL
// (`ActivityController::SORTABLE`). Under either of those the list is not in time order, so
// burst folding — which assumes time-adjacent rows are related — must not run.
const chronological = computed(() => !props.filters.sort || props.filters.sort === 'created_at');

function onDirection(value: string): void {
    setDirection(value === 'asc' ? 'asc' : 'desc');
}

function onPerPage(choice: number | 'all'): void {
    // `show-all` is off, so only a listed size ever arrives.
    if (choice !== 'all') {
        setPerPage(choice);
    }
}

function goToPage(page: number): void {
    router.get(window.location.pathname, mergeQuery({ page: String(page) }), { preserveState: true, preserveScroll: true, replace: true });
}
</script>

<template>
    <Head title="Aktivität" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-1 flex-col gap-4 p-4">
            <PageHeader :title="ACTIVITY_COPY.title" :description="ACTIVITY_COPY.lead" />

            <FilterBar label="Aktivität filtern" :active-count="activeFilters.length" @reset="clearScope">
                <SelectField
                    :model-value="logFilter"
                    :options="logOptions"
                    placeholder="Alle Bereiche"
                    aria-label="Bereich"
                    class="w-56"
                    @update:model-value="setLog"
                />

                <!--
                    What is left of the sortable column headers the timeline replaced: the
                    day grouping only reads in chronological order, so the direction is the
                    part of that sorting still worth reaching. It writes `sort`/`direction`,
                    the same query parameters the headers wrote.
                -->
                <SegmentedChoice
                    :model-value="filters.direction"
                    :options="directionOptions"
                    :group-label="`Sortierrichtung umschalten — aktuell: ${directionName}`"
                    @update:model-value="onDirection"
                />

                <!-- Only while a filter is on: a folded brix FilterBar never mounts ActiveFilters, so an always-present slot makes it draw Reset with nothing to reset. -->
                <template v-if="activeFilters.length > 0" #active>
                    <ActiveFilters :filters="activeFilters" @remove="setLog('')" />
                </template>

                <template #count>{{ ACTIVITY_COPY.entryCount(activities.total) }}</template>
            </FilterBar>

            <Callout v-if="notice" tone="info">
                {{ notice }}
                <template #actions>
                    <Button type="button" variant="outline" size="sm" @click="clearScope">{{ ACTIVITY_COPY.resetFilter }}</Button>
                </template>
            </Callout>

            <div class="rounded-xl border p-4">
                <EmptyState v-if="filteredEmpty" :title="ACTIVITY_COPY.filteredEmptyTitle" :description="emptyText">
                    <template #actions>
                        <Button type="button" variant="outline" size="sm" @click="clearScope">{{ ACTIVITY_COPY.resetFilter }}</Button>
                    </template>
                </EmptyState>
                <ActivityTimeline v-else :activities="activities.data" show-subject :chronological="chronological" :empty-text="ACTIVITY_COPY.empty" />
            </div>

            <Pagination
                v-if="activities.total > 0"
                :current-page="activities.current_page"
                :last-page="activities.last_page"
                :total="activities.total"
                :per-page="activities.per_page"
                page-size-switch
                :page-sizes="pageSizes"
                :range-label="ACTIVITY_COPY.rangeLabel"
                :page-label="ACTIVITY_COPY.pageLabel"
                @update:page="goToPage"
                @update:per-page="onPerPage"
            />
        </div>
    </AppLayout>
</template>
