/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('resources/js/layouts/app/ConsoleShell.vue', 'utf8');

it('marks the content column as an Inertia scroll region', () => {
    // Inertia restores `scroll-region` elements for preserveScroll visits and Back/Forward.
    expect(source).toMatch(/<main[^>]*\sscroll-region[\s>]/);
});

it('mounts the portal bar only where a portal is addressed', () => {
    expect(source).toMatch(/<PortalBar\s+v-if="page\.props\.portal"\s*\/>/);
});

it('mounts the toasts on every console page, without a portal condition', () => {
    // The group 4 rule toasted only where a portal is addressed, because the admin pages mounted
    // their own flash toast. Those are gone, so the shell toasts every page.
    expect(source).toMatch(/<ShellToasts\s+audience="console"\s*\/>/);
    expect(source).not.toMatch(/<ShellToasts[^>]*v-if/);
    expect(source).not.toContain('FlashToast');
});

it('puts the portal bar inside the scroll region, above the page', () => {
    const main = source.slice(source.indexOf('<main'), source.indexOf('</main>'));

    expect(main.indexOf('<PortalBar')).toBeGreaterThan(-1);
    expect(main.indexOf('<PortalBar')).toBeLessThan(main.indexOf('<slot'));
});

it('leaves the old header component out', () => {
    expect(source).not.toContain('PortalHeader');
});
