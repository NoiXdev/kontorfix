/**
 * Decisions the shared activity timeline makes, kept out of the `.vue` file so they are
 * testable: the repo has no component-test tooling.
 */
import type { StateTone, TimelineItem } from '@noix-dev/brix-vue';

import { eventLabel, eventTone, extraDescription } from '@/lib/activityEvents';
import type { ActivityEntry, ActivityRow } from '@/lib/activityGroups';
import { ACTIVITY_COPY, subjectText } from '@/lib/activityPresentation';

/**
 * Props for brix `Timeline`. A subject's own tab (`compact`) draws one line per entry and no
 * day headings; the activity page (`showSubject`) owns the page's h1, so its day headings
 * are h2.
 */
export function timelineProps(opts: { compact: boolean; showSubject: boolean }): {
    density: 'comfortable' | 'compact';
    groupByDay: boolean;
    dayHeadingAs: 'h2' | 'h3';
} {
    return {
        density: opts.compact ? 'compact' : 'comfortable',
        groupByDay: !opts.compact,
        dayHeadingAs: opts.showSubject ? 'h2' : 'h3',
    };
}

/** What the `#action` button shows for one entry. */
export function entryLine(
    entry: ActivityEntry,
    showSubject: boolean,
): { label: string; tone: StateTone; extra: string | null; subject: string | null; by: string } {
    return {
        label: eventLabel(entry.event, entry.description),
        tone: eventTone(entry.event),
        extra: extraDescription(entry.event, entry.description),
        subject: showSubject && entry.subject_type ? subjectText(entry.subject_type, entry.subject_label) : null,
        by: ACTIVITY_COPY.byLine(entry.causer),
    };
}

/**
 * The outcome text of each group item ("3 erfolgreich, 1 fehlgeschlagen"), by item id.
 * `items` is `toTimelineItems(rows, …).items`, one item per row in the same order.
 */
export function burstOutcomes(rows: ActivityRow[], items: TimelineItem[]): Map<string | number, string> {
    const outcomes = new Map<string | number, string>();

    rows.forEach((row, index) => {
        if (row.type === 'burst' && row.outcome) {
            outcomes.set(items[index].id, row.outcome);
        }
    });

    return outcomes;
}
