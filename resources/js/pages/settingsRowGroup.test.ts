import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('.', import.meta.url));

const vueFiles = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.vue'));

// A SettingsRow's opening tag, quote-aware, and the body up to its closing tag.
const ROW = /<SettingsRow\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/SettingsRow>/g;
const GROUP_CONTROL = /<SegmentedChoice\b|<RadioGroup\b|role="(?:group|radiogroup)"/;
const GROUP_PROP = /\sgroup(?=[\s/>]|$)/;

const rows = vueFiles.flatMap((file) =>
    [...readFileSync(`${root}/${file}`, 'utf8').matchAll(ROW)].map(([, attrs, body]) => ({
        file,
        attrs,
        isGroup: GROUP_CONTROL.test(body),
    })),
);

describe('SettingsRow group', () => {
    it('finds the three group rows', () => {
        expect(
            rows
                .filter((r) => r.isGroup)
                .map((r) => r.file)
                .sort(),
        ).toEqual(['admin/mail/Index.vue', 'admin/storage/Index.vue', 'admin/system/Index.vue']);
    });

    it.each(rows.map((r) => [r.file, r] as const))('%s: group is set exactly on group controls', (_file, row) => {
        expect(GROUP_PROP.test(row.attrs)).toBe(row.isGroup);
    });
});
