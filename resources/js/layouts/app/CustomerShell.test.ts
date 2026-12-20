/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('resources/js/layouts/app/CustomerShell.vue', 'utf8');

it('mounts the toasts for the portal and the settings pages only', () => {
    expect(source).toMatch(/<ShellToasts\s+v-if="toasts"\s+audience="portal"\s*\/>/);
    expect(source).toMatch(/const toasts = computed\(\(\) => portal\.value !== null \|\| isSettingsPath\(page\.url\)\);/);
});
