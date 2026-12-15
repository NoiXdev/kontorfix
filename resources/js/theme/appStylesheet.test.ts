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

it.each(['copper', 'copper-hi', 'verdigris', 'paper', 'ink', 'panel', 'destructive-foreground'])(
    'points the legacy utility %s at a theme role',
    (name) => {
        const line = css.match(new RegExp(`--color-${name}:\\s*([^;]+);`));
        expect(line?.[1]).toMatch(/^var\(--[a-z-]+\)$/);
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
