import { describe, expect, it } from 'vitest';
import { SYNC_STATUS_OPTIONS, syncStatusLabel, syncStatusTone } from './syncStatus';

describe('sync status words', () => {
    it('lists the four statuses in order', () => {
        expect(SYNC_STATUS_OPTIONS).toEqual([
            { value: 'pending', label: 'Wartet' },
            { value: 'syncing', label: 'Läuft…' },
            { value: 'synced', label: 'Synchronisiert' },
            { value: 'failed', label: 'Fehlgeschlagen' },
        ]);
    });

    it('labels each status', () => {
        expect(syncStatusLabel('pending')).toBe('Wartet');
        expect(syncStatusLabel('syncing')).toBe('Läuft…');
        expect(syncStatusLabel('synced')).toBe('Synchronisiert');
        expect(syncStatusLabel('failed')).toBe('Fehlgeschlagen');
    });

    it('maps each status to a tone', () => {
        expect(syncStatusTone('pending')).toBe('neutral');
        expect(syncStatusTone('syncing')).toBe('warning');
        expect(syncStatusTone('synced')).toBe('success');
        expect(syncStatusTone('failed')).toBe('danger');
    });
});
