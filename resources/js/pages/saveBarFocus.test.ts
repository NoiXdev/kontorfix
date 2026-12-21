import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('.', import.meta.url));

// Every page with a SaveBar, found rather than listed, so a new form cannot slip past. brix 1.5.0
// will not focus a bar collapsed while clean and emits `focus-lost` instead, so each form has to say
// where the focus goes.
const forms = (readdirSync(root, { recursive: true }) as string[])
    .filter((file) => file.endsWith('.vue'))
    .map((file) => [file, readFileSync(`${root}/${file}`, 'utf8')] as const)
    .filter(([, src]) => /<SaveBar\b/.test(src));

describe('SaveBar focus-lost', () => {
    it('finds the five forms with a save bar', () => {
        expect(forms.map(([file]) => file).sort()).toEqual([
            'admin/mail/Index.vue',
            'admin/organizations/partials/SettingsTab.vue',
            'admin/storage/Index.vue',
            'admin/system/Index.vue',
            'settings/Profile.vue',
        ]);
    });

    it.each(forms)('%s moves the focus to the form heading above the bar', (_file, src) => {
        expect(src).toMatch(/<form\b[^>]*\sref="saveForm"/);
        expect(src).toMatch(/<SaveBar\b[^>]*@focus-lost="focusLastHeading\(saveForm\)"/s);
        expect(src).toContain("useTemplateRef<HTMLFormElement>('saveForm')");
    });
});
