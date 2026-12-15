/// <reference types="node" />
import { checkTheme, formatThemeReport } from '@noix-dev/brix-tokens/theme-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('resources/css/themes/kontorfix.css', 'utf8');

/** The declarations of the first rule whose selector list starts with `selector`. */
function block(sheet: string, selector: string): string {
    const start = sheet.indexOf(`\n${selector}`);
    if (start === -1) {
        throw new Error(`no rule starting with ${selector}`);
    }
    const open = sheet.indexOf('{', start);
    return sheet.slice(open + 1, sheet.indexOf('\n}', open));
}

const lightBlock = (sheet: string): string => block(sheet, "[data-brix-theme='kontorfix'] {");
const darkBlock = (sheet: string): string => block(sheet, ".dark [data-brix-theme='kontorfix'],");

describe('kontorfix theme', () => {
    it('binds the brix contract, readably, in both modes', () => {
        const report = checkTheme(css, { theme: 'kontorfix' });
        expect(report.ok, formatThemeReport(report)).toBe(true);
    });

    // Dark --primary is bound to a brand rung, so the rung carries the brand value and the
    // role is asserted on its var().
    it.each([
        ['--background', '#0d141f'],
        ['--card', '#151f2e'],
        ['--foreground', '#e9e4d9'],
        ['--primary', 'var\\(--brand\\)'],
        ['--brand', '#d07a45'],
        ['--brand-light', '#e29260'],
        ['--brand-alt', '#7fb5a2'],
        ['--success', '#6cbf8b'],
        ['--warning', '#d9a441'],
        // Brand value #D25B52, shifted minimally because the brix contract check requires 4.5:1.
        ['--destructive', '#d4635b'],
    ])('keeps the brand value %s = %s in dark mode', (role, value) => {
        expect(darkBlock(css).toLowerCase()).toMatch(new RegExp(`${role}:\\s*${value}`));
    });

    it.each([
        ['--background', '#efeae0'],
        // Brand value #A85A2E, shifted minimally because the brix contract check requires 4.5:1.
        ['--primary', '#9c542b'],
        ['--brand-dark', '#a85a2e'],
        ['--brand-alt', '#4e8973'],
    ])('keeps the brand value %s = %s in light mode', (role, value) => {
        expect(lightBlock(css).toLowerCase()).toMatch(new RegExp(`${role}:\\s*${value}`));
    });
});
