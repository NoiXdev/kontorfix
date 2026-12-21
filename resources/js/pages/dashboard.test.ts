import { describe, expect, it } from 'vitest';

import { syncTone } from '@/lib/syncTone';

import { allFailedLink, failedHeader, scopeLine, showEmptyDashboard, showJobsTile, subCount, syncSegments, syncSummary, typeBreakdown } from './dashboard';

describe('scopeLine', () => {
    it('names the whole instance with the customer count', () => {
        expect(scopeLine({ all: true, count: 6, names: [] })).toBe('Alle Organisationen · 6 Kunden');
        expect(scopeLine({ all: true, count: 1, names: [] })).toBe('Alle Organisationen · 1 Kunde');
    });

    it('names a single organization', () => {
        expect(scopeLine({ all: false, count: 1, names: ['Acme GmbH'] })).toBe('Acme GmbH');
    });

    it('counts several organizations', () => {
        expect(scopeLine({ all: false, count: 3, names: ['A', 'B', 'C'] })).toBe('3 Kunden');
    });
});

describe('typeBreakdown', () => {
    it('keeps the given order', () => {
        expect(
            typeBreakdown({ composer: 286, npm: 74, docker: 38, python: 14 }),
        ).toBe('286 composer · 74 npm · 38 docker · 14 python');
    });

    it('says so when there are none', () => {
        expect(typeBreakdown({})).toBe('Noch keine');
    });
});

describe('subCount', () => {
    it('picks singular and plural', () => {
        expect(subCount(9, 'Domain', 'Domains')).toBe('9 Domains');
        expect(subCount(1, 'Upstream', 'Upstreams')).toBe('1 Upstream');
    });
});

describe('failed packages', () => {
    it('shows shown of total when the list is cut', () => {
        expect(failedHeader(6, 14)).toBe('6 von 14');
        expect(failedHeader(3, 3)).toBe('3');
        expect(allFailedLink(14)).toBe('Alle 14 ansehen');
    });
});

describe('showJobsTile', () => {
    it('shows the tile for a number, including zero, and hides it for null', () => {
        expect(showJobsTile(null)).toBe(false);
        expect(showJobsTile(0)).toBe(true);
        expect(showJobsTile(3)).toBe(true);
    });
});

describe('syncSegments', () => {
    it('lists the four states in order, each in its status dot tone', () => {
        expect(syncSegments({ synced: 10, syncing: 2, pending: 3, failed: 1 })).toEqual([
            { id: 'synced', label: 'Synchronisiert', value: 10, tone: 'success' },
            { id: 'syncing', label: 'Läuft', value: 2, tone: 'info' },
            { id: 'pending', label: 'Ausstehend', value: 3, tone: 'neutral' },
            { id: 'failed', label: 'Fehlgeschlagen', value: 1, tone: 'danger' },
        ]);
    });

    it('takes the same tone as the row dot for every state', () => {
        for (const segment of syncSegments({ synced: 1, syncing: 1, pending: 1, failed: 1 })) {
            expect(segment.tone).toBe(syncTone(segment.id));
            expect(segment).not.toHaveProperty('role');
        }
    });
});

describe('syncSummary', () => {
    it('formats numbers the German way', () => {
        expect(syncSummary(12345, 412)).toBe('12.345 Versionen über 412 Pakete');
    });
});

describe('showEmptyDashboard', () => {
    it('collapses only when no package exists, not when none has synced yet', () => {
        expect(showEmptyDashboard(0)).toBe(true);
        expect(showEmptyDashboard(3)).toBe(false);
    });
});
