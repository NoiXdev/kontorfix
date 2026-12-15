/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('resources/js/layouts/app/ConsoleShell.vue', 'utf8');

it('marks the content column as an Inertia scroll region', () => {
    // The shell remounts on every visit; Inertia restores `scroll-region` elements for
    // preserveScroll visits and Back/Forward.
    expect(source).toMatch(/<main[^>]*\sscroll-region[\s>]/);
});
