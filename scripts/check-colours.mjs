#!/usr/bin/env node
/**
 * Fails when a Vue, TypeScript or script source under resources/js, or a stylesheet under
 * resources/css, uses a fixed colour class
 * (`bg-red-500`, `text-white`, `bg-[#fff]`) or one of the removed legacy aliases
 * (`bg-copper`, `text-paper`, ...). Pages use theme roles (`bg-primary`, `text-foreground`).
 *
 * Usage: node scripts/check-colours.mjs
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const PREFIX = String.raw`(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|inset-ring|outline|fill|stroke|from|via|to|divide|placeholder|caret|accent|decoration|shadow|drop-shadow|inset-shadow|text-shadow)`;
const PALETTE =
    'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const ALIASES = 'copper-hi|copper|destructive-foreground|ink|panel|paper';
const VALUE = String.raw`(?:(?:${PALETTE})(?:-\d{2,3})?(?:\/\d+)?|(?:white|black)(?:\/\d+)?|\[(?:color:)?(?:#|rgba?\(|hsla?\(|oklch\(|oklab\(|color\()[^\]]*\]|(?:${ALIASES}))`;
const FIXED = new RegExp(String.raw`(?:^|[\s"'\`:!])(${PREFIX}-${VALUE})(?![\w-])`, 'gm');

const blank = (text) => text.replace(/[^\n]/g, ' ');

/**
 * Blanks comments in one pass and keeps their newlines, so line numbers stay true. String
 * contents are kept, and a comment opener inside a string starts nothing. A `'` or `"` string
 * also ends at a newline, so a stray apostrophe in template text cannot swallow the file.
 * `script: false` is CSS: only `/* *\/` comments, no `//`, no `<!-- -->`, no backticks.
 */
function stripComments(source, { script = true } = {}) {
    let out = '';
    let i = 0;
    const n = source.length;
    while (i < n) {
        const c = source[i];
        const skipTo = (close, length) => {
            const end = source.indexOf(close, i + length);
            return end < 0 ? n : end + close.length;
        };
        let stop = -1;
        if (c === '/' && source[i + 1] === '*') stop = skipTo('*/', 2);
        else if (script && source.startsWith('<!--', i)) stop = skipTo('-->', 4);
        else if (script && c === '/' && source[i + 1] === '/' && (i === 0 || /\s/.test(source[i - 1]))) {
            const end = source.indexOf('\n', i);
            stop = end < 0 ? n : end;
        }
        if (stop >= 0) {
            out += blank(source.slice(i, stop));
            i = stop;
        } else if (c === "'" || c === '"' || (script && c === '`')) {
            let j = i + 1;
            while (j < n && source[j] !== c && !(c !== '`' && source[j] === '\n')) j += source[j] === '\\' ? 2 : 1;
            const end = Math.min(source[j] === c ? j + 1 : j, n);
            out += source.slice(i, end);
            i = end;
        } else {
            out += c;
            i++;
        }
    }
    return out;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** @param {string} source @returns {{ line: number; match: string }[]} */
export function findFixedColours(source) {
    const text = stripComments(source);
    const hits = [];
    for (const m of text.matchAll(FIXED)) {
        const start = m.index + m[0].length - m[1].length;
        hits.push({ line: lineOf(text, start), match: m[1] });
    }
    return hits;
}

// In a selector a class follows `.`, and an unescaped variant (`hover:text-white`) follows `:`.
const FIXED_IN_SELECTOR = new RegExp(String.raw`(?:^|[\s.:!,>+~(])(${PREFIX}-${VALUE})(?![\w-])`, 'gm');

/**
 * Colour utilities in a stylesheet: in `@apply` lists and in selectors that name a utility class.
 * Declarations (`--x: #fff;`, `color: var(--brand)`) are never matched, so token definitions pass.
 * @param {string} source @returns {{ line: number; match: string }[]}
 */
export function findFixedColoursInCss(source) {
    const text = stripComments(source, { script: false });
    const hits = [];
    const collect = (re, chunk, offset, unescape) => {
        const body = unescape ? chunk.replace(/\\(.)/gs, ' $1') : chunk;
        for (const m of body.matchAll(re)) {
            const start = m.index + m[0].length - m[1].length;
            hits.push({ line: lineOf(text, offset + start), match: m[1] });
        }
    };
    for (const m of text.matchAll(/@apply\b([^;{}]*)/g)) collect(FIXED, m[1], m.index + 6, false);
    let from = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === ';' || c === '}') from = i + 1;
        else if (c === '{') {
            const chunk = text.slice(from, i);
            if (!/^\s*@/.test(chunk)) collect(FIXED_IN_SELECTOR, chunk, from, true);
            from = i + 1;
        }
    }
    return hits;
}

function* walk(root) {
    function* files(dir) {
        for (const name of readdirSync(dir)) {
            const path = join(dir, name);
            if (statSync(path).isDirectory()) yield* files(path);
            else yield path;
        }
    }
    for (const file of files(join(root, 'resources/js'))) {
        if (/\.(vue|ts|mjs)$/.test(file) && !/\.test\.(ts|mjs)$/.test(file)) yield { file, check: findFixedColours };
    }
    for (const file of files(join(root, 'resources/css'))) {
        if (file.endsWith('.css')) yield { file, check: findFixedColoursInCss };
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = fileURLToPath(new URL('..', import.meta.url));
    let failed = false;
    for (const { file, check } of walk(root)) {
        for (const { line, match } of check(readFileSync(file, 'utf8'))) {
            console.log(`${relative(root, file)}:${line} ${match}`);
            failed = true;
        }
    }
    if (failed) {
        console.error('Fixed colour classes found. Use a theme role (bg-primary, text-foreground, ...).');
        process.exit(1);
    }
}
