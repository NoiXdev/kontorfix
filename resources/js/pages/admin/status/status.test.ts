import { describe, expect, it } from 'vitest';

import { checkLink, groupChecks, STATUS_COPY, summaryLine, type Check } from './status';

const c = (key: string, ok: boolean): Check => ({ key, label: key.toUpperCase(), ok, detail: 'd' });
const at = new Date(2026, 11, 18, 9, 5);

describe('groupChecks', () => {
    it('splits problems from fine and keeps server order in each', () => {
        const { problems, fine } = groupChecks([c('a', true), c('b', false), c('c', true), c('d', false)]);

        expect(problems.map((x) => x.key)).toEqual(['b', 'd']);
        expect(fine.map((x) => x.key)).toEqual(['a', 'c']);
    });
});

describe('summaryLine', () => {
    it('counts problems in the plural', () => {
        expect(summaryLine([c('a', false), c('b', false), c('c', true)], at)).toBe('Geprüft um 09:05 · 2 Probleme, 1 in Ordnung');
    });

    it('uses the singular for one problem', () => {
        expect(summaryLine([c('a', false), c('b', true)], at)).toBe('Geprüft um 09:05 · 1 Problem, 1 in Ordnung');
    });

    it('says everything is fine without problems', () => {
        expect(summaryLine([c('a', true), c('b', true)], at)).toBe('Geprüft um 09:05 · Alles in Ordnung · 2 Prüfungen');
    });

    it('uses the singular for one check', () => {
        expect(summaryLine([c('a', true)], at)).toBe('Geprüft um 09:05 · Alles in Ordnung · 1 Prüfung');
    });

    it('handles no checks', () => {
        expect(summaryLine([], at)).toBe('Geprüft um 09:05 · Keine Prüfungen');
    });
});

describe('checkLink', () => {
    it('links only a failing queue check', () => {
        expect(checkLink(c('queue', false))).toEqual({ href: '/horizon/failed', text: STATUS_COPY.queueLink });
        expect(checkLink(c('queue', true))).toBeNull();
        expect(checkLink(c('database', false))).toBeNull();
    });
});
