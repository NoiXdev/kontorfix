/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('resources/js/layouts/app/ConsoleShell.vue', 'utf8');

it('marks the content column as an Inertia scroll region', () => {
    // The shell remounts on every visit; Inertia restores `scroll-region` elements for
    // preserveScroll visits and Back/Forward.
    expect(source).toMatch(/<main[^>]*\sscroll-region[\s>]/);
});

it('mounts the portal bar and the portal toasts only where a portal is addressed', () => {
    // Admin pages keep their own FlashToast, so a toast host here would double their messages.
    expect(source).toMatch(/<PortalBar\s+v-if="page\.props\.portal"\s*\/>/);
    expect(source).toMatch(/<PortalToasts\s+v-if="page\.props\.portal"\s*\/>/);
});

it('puts the portal bar inside the scroll region, above the page', () => {
    const main = source.slice(source.indexOf('<main'), source.indexOf('</main>'));

    expect(main.indexOf('<PortalBar')).toBeGreaterThan(-1);
    expect(main.indexOf('<PortalBar')).toBeLessThan(main.indexOf('<slot'));
});

it('leaves the old header component out', () => {
    expect(source).not.toContain('PortalHeader');
});
