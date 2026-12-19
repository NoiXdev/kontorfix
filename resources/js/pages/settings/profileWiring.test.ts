import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync('resources/js/pages/settings/Profile.vue', 'utf8');

describe('Profile.vue delete row', () => {
    it('derives the row from the isLastSuperAdmin prop', () => {
        expect(source).toContain('deleteRow(props.isLastSuperAdmin)');
    });

    it('binds the delete button to the row view', () => {
        expect(source).toMatch(/<Button[^>]*:disabled="deleteRowView\.disabled"[^>]*@click="openDelete"/);
    });

    it('binds the row hint to the row view', () => {
        expect(source).toContain(':hint="deleteRowView.hint"');
    });
});
