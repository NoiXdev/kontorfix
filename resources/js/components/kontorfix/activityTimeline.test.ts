import { describe, expect, it } from 'vitest';

import { burstOutcome, groupBursts, type ActivityEntry } from '@/lib/activityGroups';
import { toTimelineItems } from '@/lib/activityPresentation';

import { actionButtonClass, entryLine, rowActionClass, timelineProps } from './activityTimeline';

function entry(id: number, over: Partial<ActivityEntry> = {}): ActivityEntry {
    return {
        id,
        log_name: 'package',
        event: 'updated',
        description: 'updated',
        subject_type: 'Package',
        subject_id: String(id),
        subject_label: `p${id}`,
        causer: 'Lena',
        changes: {},
        created_at: 'vor 1 Minute',
        created_at_exact: '2026-12-18 09:39:12',
        ...over,
    };
}

describe('toTimelineItems over groupBursts', () => {
    it('turns three same-minute entries into one group whose children resolve', () => {
        const rows = groupBursts([entry(1), entry(2), entry(3)], true);
        const { items, entries } = toTimelineItems(rows, { showSubject: true, compact: false });

        expect(items).toHaveLength(1);
        expect(items[0].children).toHaveLength(3);

        for (const child of items[0].children ?? []) {
            expect(entries.get(child.id)).toBeDefined();
        }
    });

    it('keeps an undated entry', () => {
        const rows = groupBursts([entry(1, { created_at_exact: null, created_at: null })], true);
        const { items, entries } = toTimelineItems(rows, { showSubject: false, compact: false });

        expect(items).toHaveLength(1);
        expect(items[0].at).toBeUndefined();
        expect(entries.get(items[0].id)?.id).toBe(1);
    });
});

function entriesOf(row: ReturnType<typeof groupBursts>[number]): ActivityEntry[] {
    return row.type === 'burst' ? row.entries : [row.entry];
}

describe('toTimelineItems outcomes', () => {
    it('carries the burst outcome in the item map', () => {
        const sync = (id: number, status: string) => entry(id, { changes: { attributes: { sync_status: status } } });
        const rows = groupBursts([sync(1, 'synced'), sync(2, 'synced'), sync(3, 'failed')], true);
        const burst = rows[0];
        const { outcomes } = toTimelineItems(rows, { showSubject: true, compact: false });

        expect(burst.type).toBe('burst');
        expect(burstOutcome(entriesOf(burst))).toBe('2 erfolgreich, 1 fehlgeschlagen');
        expect(outcomes.get(`burst-${entriesOf(burst)[0].id}`)).toBe(burstOutcome(entriesOf(burst)));
    });

    it('has no outcome for singles', () => {
        const rows = groupBursts([entry(1), entry(2, { created_at_exact: '2026-12-18 08:00:00' })], true);

        expect(toTimelineItems(rows, { showSubject: true, compact: false }).outcomes.size).toBe(0);
    });
});

describe('timelineProps', () => {
    it('is compact without day grouping for a subject tab', () => {
        expect(timelineProps({ compact: true, showSubject: false })).toEqual({
            density: 'compact',
            groupByDay: false,
            dayHeadingAs: 'h3',
        });
    });

    it('uses h2 day headings on the activity page', () => {
        expect(timelineProps({ compact: false, showSubject: true })).toEqual({
            density: 'comfortable',
            groupByDay: true,
            dayHeadingAs: 'h2',
        });
    });
});

describe('actionButtonClass', () => {
    it('fills the line only at comfortable density', () => {
        expect(actionButtonClass('comfortable')).toContain('w-full');
        expect(actionButtonClass('compact')).not.toMatch(/w-full|flex-1/);
    });
});

describe('rowActionClass', () => {
    it('keeps group children compact on a comfortable timeline, and lets a top-level entry fill the line', () => {
        const rows = groupBursts([entry(1), entry(2), entry(3), entry(9, { created_at_exact: '2026-12-18 08:00:00' })], true);
        const { items } = toTimelineItems(rows, { showSubject: true, compact: false });
        const group = items.find((item) => item.children?.length);
        const single = items.find((item) => !item.children?.length);

        expect(group?.children?.length).toBe(3);
        expect(rowActionClass(group!.children![0].id, items, 'comfortable')).toBe(actionButtonClass('compact'));
        expect(rowActionClass(single!.id, items, 'comfortable')).toBe(actionButtonClass('comfortable'));
        expect(rowActionClass(single!.id, items, 'compact')).toBe(actionButtonClass('compact'));
    });
});

describe('entryLine', () => {
    it('is danger for retention_applied and says von System without a causer', () => {
        const line = entryLine(entry(1, { event: 'retention_applied', causer: null }), false);

        expect(line.tone).toBe('danger');
        expect(line.by).toBe('von System');
        expect(line.label).toBe('Retention angewendet');
        expect(line.subject).toBeNull();
    });

    it('adds the subject only when asked and the entry has one', () => {
        expect(entryLine(entry(1), true).subject).toBe('Paket · p1');
        expect(entryLine(entry(1, { subject_type: null }), true).subject).toBeNull();
    });

    it('surfaces a custom description as extra', () => {
        expect(entryLine(entry(1, { description: 'Sonderfall' }), false).extra).toBe('Sonderfall');
        expect(entryLine(entry(1), false).extra).toBeNull();
    });
});
