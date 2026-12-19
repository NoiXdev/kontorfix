/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(`resources/js/${path}`, 'utf8');

const index = read('pages/admin/activity/Index.vue');
const dialog = read('components/kontorfix/ActivityDetailDialog.vue');
const status = read('pages/admin/status/Index.vue');
const dashboard = read('pages/Dashboard.vue');

describe('activity index', () => {
    it('has one reset: the FilterBar one', () => {
        expect(index).not.toContain('ACTIVITY_COPY.resetFilter');
        expect(index).toContain('@reset="clearScope"');
    });

    it('draws the filtered-empty state as no-results without actions', () => {
        const emptyState = index.match(/<EmptyState[\s\S]*?(<\/EmptyState>|\/>)/)?.[0] ?? '';

        expect(emptyState).toContain('variant="no-results"');
        expect(emptyState).not.toContain('#actions');
    });

    it('shows the scope once, as a pill', () => {
        expect(index).not.toContain('scopeNotice(');
        expect(index).not.toContain('<Callout');
    });

    it('names the sort group plainly', () => {
        expect(index).toContain(':group-label="ACTIVITY_COPY.sortLabel"');
    });

    it('shows the active slot while pills exist and removes by id', () => {
        expect(index).toMatch(/v-if="filterPills\.length > 0"\s+#active/);
        expect(index).toContain("id === 'log'");
        expect(index).toContain('clearSubject()');
    });
});

describe('activity detail dialog', () => {
    it('words the by-line through the copy only', () => {
        expect(dialog).toContain('ACTIVITY_COPY.byLine(');
        expect(dialog).not.toContain('>von <');
        expect(dialog).not.toContain("'System'");
    });

    it('does not read the meta line twice', () => {
        expect(dialog).toContain(':description="ACTIVITY_COPY.detailDescription"');
        expect(dialog).toContain(':label="ACTIVITY_COPY.rawLabel"');
    });
});

describe('status refresh button', () => {
    const button = status.match(/<Button[^>]*@click="refresh"[\s\S]*?<\/Button>/)?.[0] ?? '';

    it('shows the busy state through loading only', () => {
        expect(button).toContain(':loading="busy"');
        expect(button).not.toContain(':disabled');
        expect(button).not.toContain('<RefreshCw');
    });

    it('binds aria-busy to the boolean', () => {
        expect(status).toContain(':aria-busy="busy"');
    });
});

describe('dashboard', () => {
    it('draws the recent time only when there is one', () => {
        expect(dashboard).toMatch(/<span v-if="r\.synced_at"[^>]*>/);
    });
});
