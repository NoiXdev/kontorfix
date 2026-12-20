import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

const files = {
    dashboard: read('./Dashboard.vue'),
    status: read('./admin/status/Index.vue'),
    upstreams: read('./admin/upstreams/Index.vue'),
    sweeper: read('./admin/oci/Sweeper.vue'),
};

describe('status dots', () => {
    it.each(Object.entries(files))('%s has no hand-built dot', (_name, src) => {
        expect(src).not.toMatch(/<span[^>]*aria-hidden[^>]*rounded-full[^>]*bg-/s);
        expect(src).not.toMatch(/<span[^>]*rounded-full[^>]*aria-hidden/s);
        expect(src).not.toContain('\\u200b');
        expect(src).not.toContain('​');
    });

    it.each(Object.entries(files))('%s: every StatusDot is decorative and unnamed', (_name, src) => {
        const tags = src.match(/<StatusDot\b[^>]*>/gs) ?? [];
        expect(tags.length).toBeGreaterThan(0);
        for (const tag of tags) {
            expect(tag).toMatch(/\sdecorative[\s/>]/);
            expect(tag).not.toMatch(/(?::|\s)(label|state|title)=/);
        }
    });

    it('upstreams still renders the enabled words as text', () => {
        expect(files.upstreams).toContain('{{ row.enabled ? INDEX_COPY.yes : INDEX_COPY.no }}');
    });

    it('sweeper still renders the running title', () => {
        expect(files.sweeper).toContain('{{ RUNNING_NOTICE.title }}');
    });

    it('dashboard maps tones through syncTone', () => {
        expect(files.dashboard).toContain('syncTone(');
        expect(files.dashboard).not.toMatch(/syncDot|dotFor/);
    });
});
