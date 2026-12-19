import { expect, it } from 'vitest';
import { findFixedColours } from '../../../scripts/check-colours.mjs';

it.each([
    'class="bg-red-500"', 'class="text-white"', 'class="bg-black/80"', 'class="border-slate-200/50"',
    'class="hover:text-emerald-600"', 'class="bg-[#ff0000]"', 'class="text-[rgb(1,2,3)]"',
    'class="fill-[hsl(0_0%_0%)]"', 'class="bg-copper"', 'class="text-paper"', 'class="bg-ink"',
    'class="bg-panel"', 'class="text-copper-hi"', 'class="text-destructive-foreground"',
    "const c = 'ring-amber-400';",
])('flags %s', (src) => expect(findFixedColours(src)).toHaveLength(1));

it.each([
    'class="text-verdigris"', 'class="bg-primary text-foreground"', 'class="text-[var(--kf-verdigris-text)]"',
    'class="bg-destructive-wash"', 'class="font-mono"', '<path fill="#4B5563" />', "color: '#4B5563',",
    '// bg-red-500 in a comment', '/* text-white */', '<!-- bg-black -->', 'class="text-whitespace"',
    'class="bg-redish"',
])('allows %s', (src) => expect(findFixedColours(src)).toEqual([]));

it('reports the line', () => expect(findFixedColours('a\nclass="bg-red-500"')[0].line).toBe(2));
