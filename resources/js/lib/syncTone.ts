import type { StateTone } from '@noix-dev/brix-vue';

const TONES: Record<string, StateTone> = {
    synced: 'success',
    syncing: 'info',
    pending: 'neutral',
    failed: 'danger',
};

/** Dot tone for a package sync status; anything unknown reads as neutral. */
export function syncTone(status: string): StateTone {
    return Object.hasOwn(TONES, status) ? TONES[status] : 'neutral';
}
