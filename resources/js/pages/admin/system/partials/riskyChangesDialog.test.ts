import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const source = readFileSync(fileURLToPath(new URL('./RiskyChangesDialog.vue', import.meta.url)), 'utf8');

describe('RiskyChangesDialog', () => {
    it('holds the panel against Escape and an outside press while the save runs', () => {
        const tag = source.match(/<Dialog\b[^>]*>/)?.[0] ?? '';
        expect(tag).toContain(':persistent="props.busy"');
    });
});
