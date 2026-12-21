import type { BarSegment } from '@noix-dev/brix-vue';

import { syncTone } from '@/lib/syncTone';

/** Copy and logic for the dashboard. Template-only strings live here, not in the page. */

export interface DashboardScope {
    all: boolean;
    count: number;
    names: string[];
}

export interface SyncCounts {
    synced: number;
    syncing: number;
    pending: number;
    failed: number;
}

export const DASHBOARD_COPY = {
    title: 'Dashboard',
    tiles: {
        packages: 'Pakete',
        registries: 'Registries',
        tokens: 'Tokens',
        failedJobs: 'Fehlgeschlagene Jobs',
        toStatus: 'Zur Statusseite',
        problem: 'Problem',
    },
    failedPackages: 'Fehlgeschlagene Pakete',
    noFailedPackages: 'Keine fehlgeschlagenen Pakete.',
    syncStatus: 'Sync-Status',
    synced: 'Synchronisiert',
    syncing: 'Läuft',
    pending: 'Ausstehend',
    failed: 'Fehlgeschlagen',
    recent: 'Zuletzt synchronisiert',
    noRecent: 'Noch keine synchronisierten Pakete.',
    createFirst: 'Erstes Paket anlegen',
    emptyLead: 'Sobald ein Paket synchronisiert ist, steht es hier, und die Leiste „Sync-Status“ erscheint.',
    liveSynced: (name: string) => `Aktivität: ${name} synchronisiert`,
    liveFailed: (name: string) => `Aktivität: ${name}: Sync fehlgeschlagen`,
} as const;

export function scopeLine(scope: DashboardScope): string {
    if (scope.all) {
        return `Alle Organisationen · ${scope.count} ${scope.count === 1 ? 'Kunde' : 'Kunden'}`;
    }

    if (scope.names.length === 1) {
        return scope.names[0];
    }

    return `${scope.count} Kunden`;
}

/** `286 composer · 74 npm`, in the order the server sent (enum order, empty types left out). */
export function typeBreakdown(byType: Record<string, number>): string {
    const parts = Object.entries(byType).map(([type, count]) => `${count} ${type}`);

    return parts.length === 0 ? 'Noch keine' : parts.join(' · ');
}

export function subCount(n: number, singular: string, plural: string): string {
    return `${n} ${n === 1 ? singular : plural}`;
}

export function failedHeader(shown: number, total: number): string {
    return total > shown ? `${shown} von ${total}` : `${total}`;
}

export function allFailedLink(total: number): string {
    return `Alle ${total} ansehen`;
}

/** The jobs figure is withheld (null) outside the instance-wide view. */
export function showJobsTile(failedJobs: number | null): boolean {
    return failedJobs !== null;
}

/** Each part takes its row dot's tone, so the legend and the dots draw a state alike (pending is a ring). */
export function syncSegments(sync: SyncCounts): BarSegment[] {
    const segment = (id: keyof SyncCounts, label: string): BarSegment => ({ id, label, value: sync[id], tone: syncTone(id) });

    return [
        segment('synced', DASHBOARD_COPY.synced),
        segment('syncing', DASHBOARD_COPY.syncing),
        segment('pending', DASHBOARD_COPY.pending),
        segment('failed', DASHBOARD_COPY.failed),
    ];
}

export function syncSummary(versions: number, packages: number): string {
    const nf = new Intl.NumberFormat('de-DE');

    return `${nf.format(versions)} Versionen über ${nf.format(packages)} Pakete`;
}

/** The page collapses to one empty state only when there is no package at all. */
export function showEmptyDashboard(packages: number): boolean {
    return packages === 0;
}
