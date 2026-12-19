#!/usr/bin/env node
/**
 * Fails when a Vue or TypeScript source under resources/js uses a fixed colour class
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

/** Blanks comments but keeps their newlines, so line numbers stay true. */
function stripComments(source) {
    const blank = (m) => m.replace(/[^\n]/g, ' ');
    return source
        .replace(/<!--[\s\S]*?-->/g, blank)
        .replace(/\/\*[\s\S]*?\*\//g, blank)
        .replace(/(^|\s)\/\/[^\n]*/g, (m, lead) => lead + blank(m.slice(lead.length)));
}

/** @param {string} source @returns {{ line: number; match: string }[]} */
export function findFixedColours(source) {
    const text = stripComments(source);
    const hits = [];
    for (const m of text.matchAll(FIXED)) {
        const start = m.index + m[0].length - m[1].length;
        hits.push({ line: text.slice(0, start).split('\n').length, match: m[1] });
    }
    return hits;
}

function* walk(dir) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) yield* walk(path);
        else if (/\.(vue|ts)$/.test(name) && !name.endsWith('.test.ts')) yield path;
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = fileURLToPath(new URL('..', import.meta.url));
    let failed = false;
    for (const file of walk(join(root, 'resources/js'))) {
        for (const { line, match } of findFixedColours(readFileSync(file, 'utf8'))) {
            console.log(`${relative(root, file)}:${line} ${match}`);
            failed = true;
        }
    }
    if (failed) {
        console.error('Fixed colour classes found. Use a theme role (bg-primary, text-foreground, ...).');
        process.exit(1);
    }
}
