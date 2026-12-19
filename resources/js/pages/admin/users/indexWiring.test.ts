import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'Index.vue'), 'utf8');

describe('users Index wiring', () => {
    it('draws the ShieldCheck badge for effective super-admins', () => {
        expect(source).toMatch(/<Badge v-if="row\.is_effective_super_admin" tone="info">\s*<ShieldCheck/);
    });

    it('declares the effective flag on the row type', () => {
        expect(source).toContain('is_effective_super_admin: boolean;');
    });
});
