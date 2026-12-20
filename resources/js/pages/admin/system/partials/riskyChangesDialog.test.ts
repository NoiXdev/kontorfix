import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const source = readFileSync(fileURLToPath(new URL('./RiskyChangesDialog.vue', import.meta.url)), 'utf8');

describe('RiskyChangesDialog', () => {
    it('holds the panel against Escape and an outside press while the save runs', () => {
        const tag = source.match(/<Dialog\b[^>]*>/)?.[0] ?? '';
        expect(tag).toContain(':persistent="props.busy"');
    });

    it('draws the go-ahead in the warning tone', () => {
        const tags = source.match(/<Button\b[^>]*>/g) ?? [];
        const confirm = tags.find((t) => t.includes("emit('confirm')")) ?? '';
        const cancel = tags.find((t) => t.includes("emit('update:open', false)")) ?? '';
        expect(confirm).toContain('variant="warning"');
        expect(confirm).toContain(':loading="props.busy"');
        expect(cancel).toContain('variant="ghost"');
    });
});
