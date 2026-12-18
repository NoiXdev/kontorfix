<script setup lang="ts">
import ActivityDetailDialog from '@/components/kontorfix/ActivityDetailDialog.vue';
import { burstOutcomes, entryLine, timelineProps } from '@/components/kontorfix/activityTimeline';
import { groupBursts, type ActivityEntry } from '@/lib/activityGroups';
import { toTimelineItems } from '@/lib/activityPresentation';
import { Badge, Button, Timeline, type TimelineItem } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';

const props = withDefaults(
    defineProps<{
        activities: ActivityEntry[];
        showSubject?: boolean;
        compact?: boolean;
        chronological?: boolean;
        emptyText?: string;
    }>(),
    {
        showSubject: false,
        compact: false,
        // The per-subject tabs never offer a sort control — every list they render is
        // newest/oldest by timestamp — so they can omit this prop and still fold correctly.
        // Only the global page, which can be sorted by `description` or `log_name`, passes
        // a computed value here.
        chronological: true,
        emptyText: 'Noch keine Aktivität.',
    },
);

const view = computed(() => {
    const rows = groupBursts(props.activities, props.chronological);
    const { items, entries } = toTimelineItems(rows, { showSubject: props.showSubject, compact: props.compact });

    const lines = new Map(Array.from(entries, ([id, entry]) => [id, entryLine(entry, props.showSubject)]));

    return { items, entries, lines, outcomes: burstOutcomes(rows, items) };
});

const tl = computed(() => timelineProps({ compact: props.compact, showSubject: props.showSubject }));

/** The entry behind a non-group item; a group's item id is not in the map. */
function entryOf(item: TimelineItem): ActivityEntry | undefined {
    return view.value.entries.get(item.id);
}

const selected = ref<ActivityEntry | null>(null);
const detailOpen = ref(false);

function openDetail(item: TimelineItem) {
    const entry = entryOf(item);

    if (entry) {
        selected.value = entry;
        detailOpen.value = true;
    }
}
</script>

<template>
    <div>
        <Timeline :items="view.items" :density="tl.density" :group-by-day="tl.groupByDay" :day-heading-as="tl.dayHeadingAs">
            <template #action="{ item }">
                <template v-if="view.lines.get(item.id)">
                    <Button
                        type="button"
                        variant="ghost"
                        class="h-auto min-h-8 w-full min-w-0 flex-wrap justify-start gap-x-2 gap-y-1 py-1 text-left font-normal whitespace-normal"
                        @click="openDetail(item)"
                    >
                        <Badge :tone="view.lines.get(item.id)!.tone">{{ view.lines.get(item.id)!.label }}</Badge>
                        <span v-if="view.lines.get(item.id)!.extra" class="min-w-0 [overflow-wrap:break-word] text-muted-foreground">{{
                            view.lines.get(item.id)!.extra
                        }}</span>
                        <span v-if="view.lines.get(item.id)!.subject" class="min-w-0 [overflow-wrap:break-word]">{{
                            view.lines.get(item.id)!.subject
                        }}</span>
                        <span class="ml-auto text-xs text-muted-foreground">{{ view.lines.get(item.id)!.by }}</span>
                    </Button>
                </template>
                <template v-else>
                    {{ item.text }}
                    <span v-if="view.outcomes.get(item.id)" class="text-muted-foreground">({{ view.outcomes.get(item.id) }})</span>
                </template>
            </template>

            <template #empty>
                <p class="px-1 py-6 text-center text-sm text-muted-foreground">{{ emptyText }}</p>
            </template>
        </Timeline>

        <ActivityDetailDialog v-model:open="detailOpen" :entry="selected" />
    </div>
</template>
