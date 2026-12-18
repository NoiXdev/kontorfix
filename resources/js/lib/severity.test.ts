import { describe, expect, it } from 'vitest';
import { SEVERITIES_WORST_FIRST, SEVERITY_OPTIONS, severityBadge, severityCounts, severityLabel } from './severity';

describe('severity', () => {
    it('lists the five severities from least to most severe', () => {
        // The same ladder VulnerabilitySeverity::rank() defines. A select that offered them
        // in a different order would make an operator pick the wrong threshold.
        expect(SEVERITY_OPTIONS.map((o) => o.value)).toEqual(['unknown', 'low', 'medium', 'high', 'critical']);
        expect(SEVERITIES_WORST_FIRST).toEqual(['critical', 'high', 'medium', 'low', 'unknown']);
    });

    it('labels every severity in German', () => {
        expect(SEVERITY_OPTIONS.map((o) => o.label)).toEqual(['Unbekannt', 'Niedrig', 'Mittel', 'Hoch', 'Kritisch']);
        expect(severityLabel('critical')).toBe('Kritisch');
        expect(severityLabel('low')).toBe('Niedrig');
    });

    it('falls back rather than rendering a raw value', () => {
        // A scanner that invents a severity must not leak its wire word into the UI.
        expect(severityLabel('catastrophic')).toBe('Unbekannt');
        expect(severityLabel(null)).toBe('Unbekannt');
        expect(severityBadge(undefined)).toEqual({ tone: 'neutral' });
        expect(severityBadge('catastrophic')).toEqual({ tone: 'neutral' });
    });

    it('draws each severity as a brix badge tone or hue', () => {
        expect(severityBadge('critical')).toEqual({ tone: 'danger', dot: true });
        expect(severityBadge('high')).toEqual({ hue: 'red' });
        expect(severityBadge('medium')).toEqual({ tone: 'warning' });
        expect(severityBadge('low')).toEqual({ hue: 'blue' });
        expect(severityBadge('unknown')).toEqual({ tone: 'neutral' });
    });

    it('never uses the orange hue, which kontorfix binds to verdigris', () => {
        for (const severity of SEVERITIES_WORST_FIRST) {
            expect(severityBadge(severity)).not.toEqual({ hue: 'orange' });
        }
    });

    it('counts only the severities that occur, worst first', () => {
        expect(severityCounts({ critical: 1, high: 3, medium: 0, low: 2, unknown: 0 })).toEqual([
            { severity: 'critical', label: '1 Kritisch' },
            { severity: 'high', label: '3 Hoch' },
            { severity: 'low', label: '2 Niedrig' },
        ]);
        expect(severityCounts({ critical: 0, high: 0, medium: 0, low: 0, unknown: 4 })).toEqual([{ severity: 'unknown', label: '4 Unbekannt' }]);
        expect(severityCounts({ critical: 0, high: 0, medium: 0, low: 0, unknown: 0 })).toEqual([]);
    });
});
