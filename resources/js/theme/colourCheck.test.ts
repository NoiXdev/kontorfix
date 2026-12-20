import { expect, it } from 'vitest';
import { findFixedColours, findFixedColoursInCss } from '../../../scripts/check-colours.mjs';

it.each([
    'class="bg-red-500"', 'class="text-white"', 'class="bg-black/80"', 'class="border-slate-200/50"',
    'class="hover:text-emerald-600"', 'class="bg-[#ff0000]"', 'class="text-[rgb(1,2,3)]"',
    'class="fill-[hsl(0_0%_0%)]"', 'class="bg-copper"', 'class="text-paper"', 'class="bg-ink"',
    'class="bg-panel"', 'class="text-copper-hi"', 'class="text-destructive-foreground"',
    "const c = 'ring-amber-400';",
    'class="!text-white"', 'class="border-s-red-500"', 'class="drop-shadow-red-500"',
    'class="inset-ring-red-500"', 'class="text-shadow-black/50"', 'class="bg-[color:#fff]"',
    'class="text-[color:rgb(0,0,0)]"',
])('flags %s', (src) => expect(findFixedColours(src)).toHaveLength(1));

it.each([
    'class="text-verdigris"', 'class="bg-primary text-foreground"', 'class="text-[var(--kf-verdigris-text)]"',
    'class="bg-destructive-wash"', 'class="font-mono"', '<path fill="#4B5563" />', "color: '#4B5563',",
    '// bg-red-500 in a comment', '/* text-white */', '<!-- bg-black -->', 'class="text-whitespace"',
    'class="bg-redish"', 'class="shadow-md"', 'class="drop-shadow-lg"', 'class="text-shadow-sm"',
    'class="bg-[color:var(--x)]"',
])('allows %s', (src) => expect(findFixedColours(src)).toEqual([]));

it('reports the line', () => expect(findFixedColours('a\nclass="bg-red-500"')[0].line).toBe(2));

it('keeps a comment opener inside a string from hiding the next line', () => {
    const hits = findFixedColours("const s = '/* not a comment';\nconst c = 'bg-red-500';");
    expect(hits).toEqual([{ line: 2, match: 'bg-red-500' }]);
});

it('skips a multi-line comment and keeps the line numbers', () => {
    const hits = findFixedColours('/*\n bg-red-500\n*/\nclass="text-white"');
    expect(hits).toEqual([{ line: 4, match: 'text-white' }]);
});

it('scans the inside of a template literal', () => {
    expect(findFixedColours('const t = `\n  bg-black/80\n`;')).toEqual([{ line: 2, match: 'bg-black/80' }]);
});

it('does not let a stray apostrophe swallow the file', () => {
    const hits = findFixedColours("<p>Don't</p>\n<div class=\"bg-red-500\">");
    expect(hits).toEqual([{ line: 2, match: 'bg-red-500' }]);
});

it('keeps https:// out of the comment rule', () => {
    expect(findFixedColours("const u = 'https://x.dev'; // bg-red-500\nclass=\"text-white\"")).toEqual([
        { line: 2, match: 'text-white' },
    ]);
});

it('flags a colour utility in an @apply list', () => {
    expect(findFixedColoursInCss('.x {\n  @apply bg-red-500;\n}')).toEqual([{ line: 2, match: 'bg-red-500' }]);
});

it('flags an escaped variant in a selector', () => {
    expect(findFixedColoursInCss('.hover\\:text-white:hover { color: red; }')).toHaveLength(1);
});

it('never matches declarations or token definitions', () => {
    expect(findFixedColoursInCss(':root {\n  --sidebar-ring: #a85a2e;\n  color: var(--brand);\n}')).toEqual([]);
    expect(findFixedColoursInCss('@theme {\n  --color-red-500: #f00;\n  --color-white: #fff;\n}')).toEqual([]);
});

it('strips css comments string-aware and keeps line numbers', () => {
    const css = '/* .bg-red-500 */ .a { content: "/*"; }\n.b { @apply text-white; }';
    expect(findFixedColoursInCss(css)).toEqual([{ line: 2, match: 'text-white' }]);
});

it('does not treat // as a css comment', () => {
    expect(findFixedColoursInCss('.a { background: url(//cdn.x/a.png); }\n.b { @apply text-white; }')).toEqual([
        { line: 2, match: 'text-white' },
    ]);
});
