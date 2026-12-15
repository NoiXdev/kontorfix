import type { SyncStatus } from '@/lib/syncStatusPoll';

export const SYNC_STATUS_OPTIONS: readonly { value: SyncStatus; label: string }[] = [
    { value: 'pending', label: 'Wartet' },
    { value: 'syncing', label: 'Läuft…' },
    { value: 'synced', label: 'Synchronisiert' },
    { value: 'failed', label: 'Fehlgeschlagen' },
];

export function syncStatusLabel(status: SyncStatus): string {
    return SYNC_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

export function syncStatusTone(status: SyncStatus): 'neutral' | 'warning' | 'success' | 'danger' {
    switch (status) {
        case 'pending':
            return 'neutral';
        case 'syncing':
            return 'warning';
        case 'synced':
            return 'success';
        case 'failed':
            return 'danger';
    }
}
