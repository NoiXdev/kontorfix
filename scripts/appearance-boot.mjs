#!/usr/bin/env node
/**
 * Writes resources/views/partials/appearance-boot.blade.php from appearanceBootPartial()
 * (resources/js/lib/appearanceBoot.ts): the inline script that applies the stored appearance
 * before first paint. The partial is committed; run this after a brix update.
 *
 * Usage: node scripts/appearance-boot.mjs (or npm run appearance:boot)
 */

import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const TARGET = 'resources/views/partials/appearance-boot.blade.php';

const out = await build({
    entryPoints: ['resources/js/lib/appearanceBoot.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
});
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

mkdirSync(dirname(TARGET), { recursive: true });
writeFileSync(TARGET, mod.appearanceBootPartial());
