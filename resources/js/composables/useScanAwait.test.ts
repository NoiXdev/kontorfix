import type { ScanCard } from '@/components/kontorfix/ScanFindings.vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScanAwait, SCAN_POLL_BUDGET_MS, SCAN_POLL_DELAYS_MS, scanFingerprint, scanSettled } from './useScanAwait';

// The clock is faked: every poll is a real wall-clock wait in the page.
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function card(over: Partial<ScanCard> = {}): ScanCard {
    return {
        status: 'ok',
        status_label: 'Geprüft',
        scanner: 'Trivy 0.50.1',
        scanned_at: 'vor 3 Tagen',
        scanned_at_exact: '2026-12-12 10:00:00',
        failed_at_exact: null,
        stale: false,
        error: null,
        counts: { critical: 0, high: 1, medium: 0, low: 0, unknown: 0 },
        blocked: false,
        blocks_at: null,
        findings_total: 1,
        findings: [],
        ...over,
    };
}

/**
 * A stand-in for the page: `cards` is what `props.scans` holds, and each reload applies the
 * next scripted change (or none) before it resolves.
 */
function harness(changes: Array<(cards: Record<string, ScanCard | null>) => void>, delays?: readonly number[]) {
    const cards: Record<string, ScanCard | null> = {};
    const reload = vi.fn(async () => {
        changes.shift()?.(cards);
    });
    const awaiter = createScanAwait({ reload, read: (id) => cards[id] ?? null, delays });

    return { cards, reload, awaiter };
}

describe('the poll schedule', () => {
    it('backs off and spends exactly the scanner timeout', () => {
        expect(SCAN_POLL_DELAYS_MS.slice(0, 7)).toEqual([2000, 3000, 5000, 8000, 13000, 21000, 30000]);
        expect(SCAN_POLL_DELAYS_MS.reduce((a, b) => a + b, 0)).toBe(SCAN_POLL_BUDGET_MS);
        expect(SCAN_POLL_BUDGET_MS).toBe(600_000);
    });
});

describe('scanSettled', () => {
    it('settles a rescan that never wrote pending, by its new stamp', () => {
        const before = card();
        const after = card({ scanned_at: 'vor 1 Sekunde', scanned_at_exact: '2026-12-15 09:00:00' });

        expect(scanSettled(before, after)).toBe(true);
    });

    it('does not settle on the relative stamp alone, which moves with the clock', () => {
        expect(scanSettled(card({ scanned_at: 'vor 5 Minuten' }), card({ scanned_at: 'vor 6 Minuten' }))).toBe(false);
    });

    it('settles a failed rescan beside a kept verdict, by its failure stamp', () => {
        const stale = card({ stale: true, error: 'Scanner nicht erreichbar', failed_at_exact: '2026-12-14 08:00:00' });

        expect(scanSettled(stale, { ...stale, failed_at_exact: '2026-12-15 09:00:00' })).toBe(true);
    });

    it('never settles on nothing or on pending', () => {
        expect(scanSettled(null, null)).toBe(false);
        expect(scanSettled(null, card({ status: 'pending', scanned_at: null, scanned_at_exact: null }))).toBe(false);
        expect(scanSettled(card(), card())).toBe(false);
    });

    it('fingerprints the fields a rescan writes', () => {
        const base = scanFingerprint(card());

        expect(scanFingerprint(null)).not.toBe(base);
        expect(scanFingerprint(card({ status: 'failed' }))).not.toBe(base);
        expect(scanFingerprint(card({ error: 'x' }))).not.toBe(base);
        expect(scanFingerprint(card({ counts: { critical: 1, high: 1, medium: 0, low: 0, unknown: 0 } }))).not.toBe(base);
        expect(scanFingerprint(card({ stale: true }))).not.toBe(base);
        expect(scanFingerprint(card({ blocked: true }))).not.toBe(base);
    });
});

describe('createScanAwait', () => {
    it('settles an ok → ok rescan with a new stamp, which never passes through pending', async () => {
        const { cards, reload, awaiter } = harness([
            () => {},
            (c) => (c.m1 = card({ scanned_at_exact: '2026-12-15 09:00:00', counts: { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 } })),
        ]);
        cards.m1 = card();

        awaiter.start('m1', card());
        expect(awaiter.state('m1')).toBe('awaiting');

        await vi.advanceTimersByTimeAsync(2000);
        expect(reload).toHaveBeenCalledTimes(1);
        expect(awaiter.state('m1')).toBe('awaiting');

        await vi.advanceTimersByTimeAsync(3000);
        expect(reload).toHaveBeenCalledTimes(2);
        expect(awaiter.state('m1')).toBe('idle');

        // Nothing left to wait for: no further reloads.
        await vi.advanceTimersByTimeAsync(60_000);
        expect(reload).toHaveBeenCalledTimes(2);
    });

    it('settles null → pending → ok only at ok', async () => {
        const { reload, awaiter } = harness([
            (c) => (c.m1 = card({ status: 'pending', scanned_at: null, scanned_at_exact: null })),
            () => {},
            (c) => (c.m1 = card()),
        ]);

        awaiter.start('m1', null);

        await vi.advanceTimersByTimeAsync(2000);
        expect(awaiter.state('m1')).toBe('awaiting');
        await vi.advanceTimersByTimeAsync(3000);
        expect(awaiter.state('m1')).toBe('awaiting');
        await vi.advanceTimersByTimeAsync(5000);
        expect(awaiter.state('m1')).toBe('idle');
        expect(reload).toHaveBeenCalledTimes(3);
    });

    it('does not wait at all when the answer is already on the page', () => {
        const { cards, reload, awaiter } = harness([]);
        cards.m1 = card({ scanned_at_exact: '2026-12-15 09:00:00' });

        awaiter.start('m1', card());

        expect(awaiter.state('m1')).toBe('idle');
        expect(vi.getTimerCount()).toBe(0);
        expect(reload).not.toHaveBeenCalled();
    });

    it('gives up on an unchanged card once the budget is spent', async () => {
        const { cards, reload, awaiter } = harness([]);
        cards.m1 = card();

        awaiter.start('m1', card());

        await vi.advanceTimersByTimeAsync(SCAN_POLL_BUDGET_MS - 1);
        expect(awaiter.state('m1')).toBe('awaiting');

        await vi.advanceTimersByTimeAsync(1);
        expect(awaiter.state('m1')).toBe('gave_up');
        expect(reload).toHaveBeenCalledTimes(SCAN_POLL_DELAYS_MS.length);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('settles two manifests independently on one timer', async () => {
        const { cards, reload, awaiter } = harness([
            (c) => (c.m1 = card({ scanned_at_exact: '2026-12-15 09:00:00' })),
            () => {},
            (c) => (c.m2 = card({ status: 'failed', error: 'kaputt' })),
        ]);
        cards.m1 = card();

        awaiter.start('m1', card());
        awaiter.start('m2', null);
        expect(vi.getTimerCount()).toBe(1);

        await vi.advanceTimersByTimeAsync(2000);
        expect(awaiter.state('m1')).toBe('idle');
        expect(awaiter.state('m2')).toBe('awaiting');

        await vi.advanceTimersByTimeAsync(3000 + 5000);
        expect(awaiter.state('m2')).toBe('idle');
        expect(reload).toHaveBeenCalledTimes(3);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('clears the timer on stop()', async () => {
        const { cards, reload, awaiter } = harness([]);
        cards.m1 = card();

        awaiter.start('m1', card());
        expect(vi.getTimerCount()).toBe(1);

        awaiter.stop();
        expect(vi.getTimerCount()).toBe(0);

        await vi.advanceTimersByTimeAsync(SCAN_POLL_BUDGET_MS);
        expect(reload).not.toHaveBeenCalled();
    });

    it('schedules nothing after stop() while a reload is in flight', async () => {
        let finish: () => void = () => {};
        const reload = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
        const awaiter = createScanAwait({ reload, read: () => card(), delays: [1000, 1000, 1000] });

        awaiter.start('m1', card());
        await vi.advanceTimersByTimeAsync(1000);
        expect(reload).toHaveBeenCalledTimes(1);

        awaiter.stop();
        finish();
        await vi.advanceTimersByTimeAsync(5000);

        expect(reload).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('waits again after giving up when the manifest is started anew', async () => {
        const { cards, awaiter } = harness([], [1000]);
        cards.m1 = card();

        awaiter.start('m1', card());
        await vi.advanceTimersByTimeAsync(1000);
        expect(awaiter.state('m1')).toBe('gave_up');

        awaiter.start('m1', card());
        expect(awaiter.state('m1')).toBe('awaiting');
    });

    it('returns to idle when a later response brings the verdict of a manifest it gave up on', async () => {
        const { cards, awaiter } = harness([], [1000]);
        cards.m1 = card();

        awaiter.start('m1', card());
        await vi.advanceTimersByTimeAsync(1000);
        expect(awaiter.state('m1')).toBe('gave_up');

        // Still pending or unchanged: the reload sentence stays.
        cards.m1 = card({ status: 'pending' });
        expect(awaiter.state('m1')).toBe('gave_up');
        cards.m1 = card();
        expect(awaiter.state('m1')).toBe('gave_up');

        // Another write's full response carries the new verdict.
        cards.m1 = card({ scanned_at_exact: '2026-12-15 09:30:00' });
        expect(awaiter.state('m1')).toBe('idle');
    });
});
