/// <reference types="node" />
import { checkTheme, formatThemeReport } from '@noix-dev/brix-tokens/theme-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('resources/css/themes/kontorfix.css', 'utf8');

const squash = (text: string): string => text.replace(/\s+/g, ' ').replace(/ ?, ?/g, ',').trim();

/**
 * The declarations of the first rule whose selector list (whitespace normalised) starts with
 * `selector`, at any brace depth and however it is formatted. Declarations split on `;` outside
 * parentheses.
 */
export function declarations(sheet: string, selector: string): Map<string, string> {
    const text = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
    const wanted = squash(selector);
    let from = 0;
    for (let open = text.indexOf('{'); open !== -1; open = text.indexOf('{', open + 1)) {
        const head = Math.max(text.lastIndexOf('{', open - 1), text.lastIndexOf('}', open - 1), text.lastIndexOf(';', open - 1));
        from = head + 1;
        if (!squash(text.slice(from, open)).startsWith(wanted)) continue;

        let depth = 1;
        let close = open + 1;
        for (; close < text.length && depth > 0; close++) {
            if (text[close] === '{') depth++;
            if (text[close] === '}') depth--;
        }
        const body = text.slice(open + 1, close - 1);

        const map = new Map<string, string>();
        let level = 0;
        let start = 0;
        const push = (end: number): void => {
            const decl = body.slice(start, end);
            const colon = decl.indexOf(':');
            if (colon > 0) map.set(decl.slice(0, colon).trim(), decl.slice(colon + 1).trim());
        };
        for (let i = 0; i < body.length; i++) {
            if (body[i] === '(') level++;
            else if (body[i] === ')') level--;
            else if (body[i] === ';' && level === 0) {
                push(i);
                start = i + 1;
            }
        }
        push(body.length);
        return map;
    }
    throw new Error(`no rule starting with ${selector}`);
}

const LIGHT = "[data-brix-theme='kontorfix']";
const DARK = ".dark [data-brix-theme='kontorfix'],";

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
        ['--primary', 'var(--brand)'],
        ['--brand', '#d07a45'],
        ['--brand-light', '#e29260'],
        ['--brand-alt', '#7fb5a2'],
        ['--success', '#6cbf8b'],
        ['--warning', '#d9a441'],
        // Brand value #D25B52, shifted minimally because the brix contract check requires 4.5:1.
        ['--destructive', '#d4635b'],
    ])('keeps the brand value %s = %s in dark mode', (role, value) => {
        expect(declarations(css, DARK).get(role)?.toLowerCase()).toBe(value);
    });

    it.each([
        ['--background', '#efeae0'],
        // Brand value #A85A2E, shifted minimally because the brix contract check requires 4.5:1.
        ['--primary', '#9c542b'],
        ['--brand-dark', '#a85a2e'],
        ['--brand-alt', '#4e8973'],
    ])('keeps the brand value %s = %s in light mode', (role, value) => {
        expect(declarations(css, LIGHT).get(role)?.toLowerCase()).toBe(value);
    });

    it('lays the dark sidebar accent as the copper wash', () => {
        expect(declarations(css, DARK).get('--sidebar-accent')).toBe('#2f2c31');
    });

    it('rings the sidebar in the brand rung of each mode', () => {
        expect(declarations(css, LIGHT).get('--sidebar-ring')).toBe('var(--brand-dark)');
        expect(declarations(css, DARK).get('--sidebar-ring')).toBe('var(--brand)');
    });

    it('reads a rule however it is formatted', () => {
        expect(declarations('a{--x:1}\n.b ,\n .c {  --y : 2 ; }', '.b,.c').get('--y')).toBe('2');
    });
});
