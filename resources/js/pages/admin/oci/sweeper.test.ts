import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    budgetCaption,
    GRACE_HELD_CAPTION,
    hasWork,
    lastRunLine,
    lastRunTitle,
    NOTHING_TO_SWEEP,
    RUNNING_NOTICE,
    SWEEP_CONFIRMATION,
    SWEEPER_COPY,
    SWEEPER_EXPLANATION,
} from './sweeper';

describe('sweeper copy', () => {
    it('names all four jobs and disclaims rule knowledge', () => {
        expect(SWEEPER_EXPLANATION).toContain('Manifeste');
        expect(SWEEPER_EXPLANATION).toContain('Blobs');
        expect(SWEEPER_EXPLANATION).toContain('Upload-Sessions');
        expect(SWEEPER_EXPLANATION).toContain('beim Push angelegte Repositories');
        // The separation the whole design rests on: the sweeper knows no rules.
        expect(SWEEPER_EXPLANATION).toContain('Regeln kennt sie nicht');
    });

    it('explains a non-zero grace count as the mechanism working, not a fault', () => {
        // The figure exists to be seen (spec: shown, not hidden) — and without this
        // sentence, a growing number during a push reads as a problem to report.
        expect(GRACE_HELD_CAPTION).toContain('kein Fehler');
        expect(GRACE_HELD_CAPTION).toContain('laufende Pushes');
    });

    it('promises the dialog only what the sweeper guarantees', () => {
        expect(SWEEP_CONFIRMATION).toContain('unerreichbar');
        expect(SWEEP_CONFIRMATION).toContain('Schonfrist');
        expect(SWEEP_CONFIRMATION).toContain('nie betroffen');
    });

    it('keeps the formal register', () => {
        for (const copy of [SWEEPER_EXPLANATION, GRACE_HELD_CAPTION, SWEEP_CONFIRMATION]) {
            expect(copy).not.toMatch(/\bdu\b|\bdein/i);
        }
    });
});

const NONE = { manifests_removed: 0, blobs_remaining: 0, uploads_removed: 0, repositories_removed: 0 };

describe('sweeper page copy', () => {
    it('carries the mockup words', () => {
        expect(SWEEPER_COPY.title).toBe('Speicherbereinigung');
        expect(SWEEPER_COPY.run).toBe('Jetzt bereinigen');
        expect(SWEEPER_COPY.confirm).toBe('Bereinigen');
        expect(SWEEPER_COPY.queueing).toBe('Wird eingereiht …');
        expect(RUNNING_NOTICE.title).toBe('Bereinigung läuft im Hintergrund.');
        expect(NOTHING_TO_SWEEP).toBe('Gerade gibt es nichts zu bereinigen.');
    });

    it('words the budget caption with the number', () => {
        expect(budgetCaption(1000)).toBe('warten auf den nächsten Lauf (Budget: 1000 pro Lauf)');
    });

    it('keeps the formal register', () => {
        const all = [...Object.values(SWEEPER_COPY).filter((v) => typeof v === 'string'), RUNNING_NOTICE.body, NOTHING_TO_SWEEP];
        for (const copy of all) {
            expect(copy).not.toMatch(/\bdu\b|\bdein/i);
        }
    });
});

describe('hasWork', () => {
    it('is false when every figure is zero', () => {
        expect(hasWork(NONE)).toBe(false);
    });

    it.each(['manifests_removed', 'blobs_remaining', 'uploads_removed', 'repositories_removed'] as const)('is true for %s', (key) => {
        expect(hasWork({ ...NONE, [key]: 1 })).toBe(true);
    });

    it('does not count what the grace period holds', () => {
        expect(hasWork({ ...NONE, blobs_held_by_grace: 18 } as typeof NONE)).toBe(false);
    });
});

describe('lastRunLine', () => {
    const run = (properties: Record<string, number>) => ({ last_run: { properties } });

    it('uses the singular for one of each, without bytes', () => {
        expect(lastRunLine(run({ manifests_removed: 1, blobs_removed: 1, uploads_removed: 1, repositories_removed: 1 }))).toBe(
            '1 Manifest, 1 Blob, 1 Session, 1 Repository entfernt',
        );
    });

    it('uses the plural otherwise, with zero and missing keys as 0', () => {
        expect(lastRunLine(run({ manifests_removed: 12, blobs_removed: 340, uploads_removed: 2 }))).toBe(
            '12 Manifeste, 340 Blobs, 2 Sessions, 0 Repositories entfernt',
        );
    });

    it('appends the reclaimed bytes only when there are some', () => {
        expect(
            lastRunLine(run({ manifests_removed: 12, blobs_removed: 340, uploads_removed: 2, repositories_removed: 1, bytes_reclaimed: 1932735283 })),
        ).toBe('12 Manifeste, 340 Blobs, 2 Sessions, 1 Repository entfernt · 1,8 GiB freigegeben');
        expect(lastRunLine(run({ bytes_reclaimed: 0 }))).not.toContain('freigegeben');
    });
});

describe('lastRunTitle', () => {
    it('is the exact time in the browser zone, with seconds', () => {
        const title = lastRunTitle({ created_at_iso: '2026-12-19T22:30:05+00:00' });

        expect(title).toMatch(/^\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}:05$/);
    });

    it('is undefined when there is no run or no time', () => {
        expect(lastRunTitle({ created_at_iso: null })).toBeUndefined();
        expect(lastRunTitle(null)).toBeUndefined();
    });

    it('is what the page puts on the last run, not the zone-less wall time', () => {
        const page = readFileSync('resources/js/pages/admin/oci/Sweeper.vue', 'utf8');

        expect(page).toContain(':title="lastRunTitle(props.last_run)"');
        expect(page).not.toContain('created_at_exact');
    });
});
