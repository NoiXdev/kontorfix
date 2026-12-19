/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('resources/css/app.css', 'utf8');

it('builds on brix-tokens and the kontorfix theme in one file', () => {
    expect(css).toContain("@import '@noix-dev/brix-tokens';");
    expect(css).toContain("@import './themes/kontorfix.css';");
    expect(css).toContain("@import '@noix-dev/brix-vue/styles.css';");
    expect(css).not.toContain("@import 'tailwindcss';");
});

it('keeps no shadcn hsl tokens', () => {
    expect(css).not.toMatch(/hsl\(var\(--/);
});

it('keeps text-verdigris on the verdigris text rung', () => {
    expect(css).toContain('--color-verdigris: var(--kf-verdigris-text);');
});

it.each(['ink', 'panel', 'paper', 'copper', 'copper-hi', 'destructive-foreground'])(
    'drops the legacy alias %s',
    (name) => {
        expect(css).not.toContain(`--color-${name}:`);
    },
);

it('reads the deeper verdigris rung as text in light mode and the plain one at night', () => {
    expect(css).toMatch(/\[data-brix-theme='kontorfix'\]\s*\{\s*--kf-verdigris-text:\s*var\(--brand-alt-dark\);/);
    expect(css).toMatch(/\[data-brix-theme='kontorfix'\]\.dark\s*\{\s*--kf-verdigris-text:\s*var\(--brand-alt\);/);
});

it('declares the native colour scheme for each mode', () => {
    expect(css).toMatch(/\[data-brix-theme='kontorfix'\]\s*\{[^}]*color-scheme:\s*light;/);
    expect(css).toMatch(/\[data-brix-theme='kontorfix'\]\.dark\s*\{[^}]*color-scheme:\s*dark;/);
});

it('draws the portal tab label in ink and only the underline in verdigris', () => {
    const rule = /\.kfx-portal-tabs\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/--primary-on-wash:\s*var\(--foreground\);/);
    expect(rule).toMatch(/--primary:\s*var\(--brand-alt\);/);
});
