import { describe, expect, it } from 'vitest';

import type { ActivityBurst, ActivityEntry } from './activityGroups';
import {
    ACTIVITY_COPY,
    burstHeadline,
    changeRows,
    deletedText,
    formatChangeValue,
    isoLocal,
    logOptions,
    activityFilterPills,
    scopeNotice,
    subjectText,
    toTimelineItems,
} from './activityPresentation';

function entry(id: number, over: Partial<ActivityEntry> = {}): ActivityEntry {
    return {
        id,
        log_name: 'package',
        event: 'created',
        description: 'created',
        subject_type: 'Upstream',
        subject_id: String(id),
        subject_label: `U${id}`,
        causer: 'Lena',
        changes: {},
        created_at: 'vor 1 Minute',
        created_at_exact: '2026-12-18 09:39:12',
        ...over,
    };
}

function burst(n: number, over: Partial<ActivityEntry> = {}): ActivityBurst {
    const entries = Array.from({ length: n }, (_, i) => entry(i + 1, over));

    return { type: 'burst', key: 'k', entries, count: n, outcome: null };
}

describe('scopeNotice', () => {
    it('is null without scope', () => {
        expect(scopeNotice({ subject: null, causer: null })).toBeNull();
    });

    it('names a subject with label', () => {
        expect(scopeNotice({ subject: { type: 'Package', label: 'acme/foo' }, causer: null })).toBe('Gefiltert auf Paket acme/foo');
    });

    it('names the plural for a subject without label', () => {
        expect(scopeNotice({ subject: { type: 'Package', label: '' }, causer: null })).toBe('Gefiltert auf Pakete');
        expect(scopeNotice({ subject: { type: 'Mystery', label: '' }, causer: null })).toBe('Gefiltert auf Einträge');
    });

    it('names a causer, with the plan copy for an unknown one', () => {
        expect(scopeNotice({ subject: null, causer: { id: '1', name: 'Lena Vogt' } })).toBe('Gefiltert auf Nutzer Lena Vogt');
        expect(scopeNotice({ subject: null, causer: { id: '1', name: null } })).toBe('Gefiltert auf Nutzer Unbekannt');
    });

    it('joins subject and causer', () => {
        expect(scopeNotice({ subject: { type: 'Group', label: 'main' }, causer: { id: '1', name: 'Lena Vogt' } })).toBe(
            'Gefiltert auf Registry main und Nutzer Lena Vogt',
        );
    });
});

describe('logOptions', () => {
    it('puts all areas first and keeps unmapped names raw', () => {
        expect(logOptions(['organization', 'retention', 'weird'])).toEqual([
            { value: '', label: 'Alle Bereiche' },
            { value: 'organization', label: 'Kunden' },
            { value: 'retention', label: 'Retention' },
            { value: 'weird', label: 'weird' },
        ]);
    });
});

describe('subjectText', () => {
    it('joins the singular and the label', () => {
        expect(subjectText('Package', 'acme/foo')).toBe('Paket · acme/foo');
        expect(subjectText('Mystery', 'x')).toBe('Mystery · x');
        expect(subjectText('Package')).toBe('Paket');
    });
});

describe('burstHeadline', () => {
    it('uses the plural and the verb', () => {
        expect(burstHeadline(burst(4), false)).toBe('4 Upstreams erstellt');
    });

    it('falls back to Einträge for an unknown type', () => {
        expect(burstHeadline(burst(3, { subject_type: 'Mystery' }), false)).toBe('3 Einträge erstellt');
    });

    it('names the noun and the time when compact', () => {
        expect(burstHeadline(burst(3, { event: 'updated' }), true)).toBe('3 Änderungen um 09:39');
    });

    it('formats the zone-aware time in the browser zone when compact', () => {
        const iso = '2026-12-18T09:39:12+00:00';
        const expected = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

        expect(burstHeadline(burst(3, { event: 'updated', created_at_iso: iso }), true)).toBe(`3 Änderungen um ${expected}`);
    });
});

describe('formatChangeValue', () => {
    it('formats each kind', () => {
        expect(formatChangeValue(true)).toEqual({ kind: 'text', text: 'Ja' });
        expect(formatChangeValue(false)).toEqual({ kind: 'text', text: 'Nein' });
        expect(formatChangeValue('')).toEqual({ kind: 'empty', text: 'leer' });
        expect(formatChangeValue(null)).toEqual({ kind: 'null', text: 'null' });
        expect(formatChangeValue(undefined)).toEqual({ kind: 'null', text: 'null' });
        expect(formatChangeValue({ a: 1 }).kind).toBe('structured');
        expect(formatChangeValue([1]).kind).toBe('structured');
        expect(formatChangeValue('Kadenz')).toEqual({ kind: 'text', text: 'Kadenz' });
        expect(formatChangeValue(3)).toEqual({ kind: 'text', text: '3' });
    });

    it('formats an ISO date-time', () => {
        const v = formatChangeValue('2026-12-18T09:39:12+00:00');

        expect(v.kind).toBe('text');
        expect(v.text).toMatch(/^18\.12\.2026, \d{2}:\d{2}$/);
    });
});

describe('changeRows', () => {
    it('reports deleted and none', () => {
        expect(changeRows({})).toBe('deleted');
        expect(changeRows({ attributes: {} })).toBe('none');
    });

    it('marks a key absent from old as new', () => {
        const rows = changeRows({ attributes: { name: 'B', size: 2 }, old: { name: 'A' } });

        expect(rows).toEqual([
            { field: 'name', before: { kind: 'text', text: 'A' }, after: { kind: 'text', text: 'B' } },
            { field: 'size', before: { kind: 'new', text: 'Neu gesetzt' }, after: { kind: 'text', text: '2' } },
        ]);
    });

    it('keeps a structured value structured', () => {
        const rows = changeRows({ attributes: { opts: { a: 1 } } });

        expect(rows).not.toBe('deleted');
        expect((rows as { after: { kind: string } }[])[0].after.kind).toBe('structured');
    });
});

describe('isoLocal', () => {
    it('turns the server stamp into a local ISO string', () => {
        expect(isoLocal('2026-12-18 09:39:12')).toBe('2026-12-18T09:39:12');
        expect(isoLocal(null)).toBeUndefined();
        expect(isoLocal(undefined)).toBeUndefined();
    });
});

describe('toTimelineItems', () => {
    const opts = { showSubject: true, compact: false };

    it('maps a single entry and keeps an undated one', () => {
        const dated = entry(1);
        const undated = entry(2, { created_at_exact: null });
        const { items, entries } = toTimelineItems(
            [
                { type: 'single', entry: dated },
                { type: 'single', entry: undated },
            ],
            opts,
        );

        expect(items).toHaveLength(2);
        expect(items[0].at).toBe('2026-12-18T09:39:12');
        expect(items[0].tone).toBe('success');
        expect(items[1].at).toBeUndefined();
        expect(entries.get(1)).toBe(dated);
    });

    it('prefers the zone-aware stamp over the server wall time', () => {
        const { items } = toTimelineItems([{ type: 'single', entry: entry(1, { created_at_iso: '2026-12-18T09:39:12+00:00' }) }], opts);

        expect(items[0].at).toBe('2026-12-18T09:39:12+00:00');
    });

    it('turns a burst into one item with its children', () => {
        const { items, entries } = toTimelineItems([burst(3)], opts);

        expect(items).toHaveLength(1);
        expect(items[0].id).toBe('burst-1');
        expect(items[0].text).toBe('3 Upstreams erstellt');
        expect(items[0].at).toBeUndefined();
        expect(items[0].children).toHaveLength(3);
        expect(entries.size).toBe(3);
    });
});

describe('ACTIVITY_COPY', () => {
    it('builds counts and labels', () => {
        expect(ACTIVITY_COPY.entryCount(1)).toBe('1 Eintrag');
        expect(ACTIVITY_COPY.entryCount(5)).toBe('5 Einträge');
        expect(ACTIVITY_COPY.rangeLabel(1, 25, 90)).toBe('1–25 von 90');
        expect(ACTIVITY_COPY.pageLabel(2, 4)).toBe('Seite 2 von 4');
        expect(ACTIVITY_COPY.byLine(null)).toBe('von System');
        expect(ACTIVITY_COPY.byLine('Lena')).toBe('von Lena');
    });

    it('words the filtered-empty text', () => {
        expect(ACTIVITY_COPY.filteredEmptyText({ subject: null, causer: { id: '1', name: 'Lena Vogt' } }, 'Retention')).toBe(
            'Lena Vogt hat im Bereich „Retention“ nichts geändert.',
        );
        expect(ACTIVITY_COPY.filteredEmptyText({ subject: null, causer: null }, 'Retention')).toBe('Für diese Auswahl gibt es keine Einträge.');
        expect(ACTIVITY_COPY.filteredEmptyText({ subject: null, causer: { id: '1', name: 'Lena Vogt' } }, null)).toBe(
            'Für diese Auswahl gibt es keine Einträge.',
        );
    });
});

describe('changeRows booleans', () => {
    it('reads an operator flag as Nein and Ja', () => {
        const rows = changeRows({ attributes: { is_operator: true }, old: { is_operator: false } });

        expect(rows).toEqual([{ field: 'is_operator', before: { kind: 'text', text: 'Nein' }, after: { kind: 'text', text: 'Ja' } }]);
    });
});

describe('deletedText', () => {
    it('says no fields were recorded when the description only repeats the event', () => {
        expect(deletedText('deleted', 'deleted')).toBe('Gelöscht, keine Felder aufgezeichnet.');
        expect(deletedText('deleted', null)).toBe('Gelöscht, keine Felder aufgezeichnet.');
    });

    it('shows a custom description', () => {
        expect(deletedText('deleted', 'Entfernt durch Aufbewahrung')).toBe('Entfernt durch Aufbewahrung');
    });
});

describe('activityFilterPills', () => {
    it('lists the area pill before the scope pill', () => {
        expect(activityFilterPills('Pakete', { subject: null, causer: { id: 'u', name: 'Ann' } })).toEqual([
            { id: 'log', label: 'Bereich: Pakete' },
            { id: 'scope', label: 'Nutzer Ann' },
        ]);
    });

    it('is empty when nothing is set', () => {
        expect(activityFilterPills(null, { subject: null, causer: null })).toEqual([]);
    });
});

describe('ACTIVITY_COPY plain labels', () => {
    it('does not name an unknown causer in the filtered-empty text', () => {
        expect(ACTIVITY_COPY.filteredEmptyText({ subject: null, causer: { id: 'u', name: null } }, 'Pakete')).toBe(
            'Für diese Auswahl gibt es keine Einträge.',
        );
    });

    it('has the dialog and sort labels and no per-page label', () => {
        expect(ACTIVITY_COPY.detailDescription).toBe('Die Felder, die dieser Eintrag geändert hat.');
        expect(ACTIVITY_COPY.rawLabel).toBe('Rohdaten');
        expect(ACTIVITY_COPY.sortLabel).toBe('Sortierung');
        expect('perPageLabel' in ACTIVITY_COPY).toBe(false);
    });
});
