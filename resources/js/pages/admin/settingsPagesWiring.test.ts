/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const system = readFileSync('resources/js/pages/admin/system/Index.vue', 'utf8');
const mail = readFileSync('resources/js/pages/admin/mail/Index.vue', 'utf8');
const storage = readFileSync('resources/js/pages/admin/storage/Index.vue', 'utf8');
const settingsTab = readFileSync('resources/js/pages/admin/organizations/partials/SettingsTab.vue', 'utf8');

/** The body of `function <name>() { … }` in a page's script. */
function body(source: string, name: string): string {
    const start = source.indexOf(`function ${name}(`);
    expect(start, `function ${name}`).toBeGreaterThan(-1);
    const end = source.indexOf('\n}\n', start);

    return source.slice(start, end);
}

describe('the settings pages: the decisions around the save (7b-14)', () => {
    it('decline: the dialog is bound to its open flag, so cancel only closes it', () => {
        expect(system).toMatch(/<RiskyChangesDialog[^>]*v-model:open="dialogOpen"/s);
        expect(storage).toMatch(/<ConfirmDialog[^>]*v-model:open="confirmOpen"/s);
    });

    it('accept: confirm sends, and the send closes the dialog when it finishes', () => {
        expect(system).toMatch(/<RiskyChangesDialog[^>]*@confirm="send"/s);
        expect(storage).toMatch(/<ConfirmDialog[^>]*@confirm="send"/s);
        expect(body(system, 'send')).toMatch(/onFinish: \(\) => \{\s*dialogOpen\.value = false;/);
        expect(body(storage, 'send')).toMatch(/onFinish: \(\) => \{\s*confirmOpen\.value = false;/);
    });

    it('discard: the bar resets the form and clears its errors', () => {
        for (const page of [system, mail, storage]) {
            expect(page).toMatch(/<SaveBar[^>]*@discard="discard"/s);
            expect(body(page, 'discard')).toContain('form.reset()');
            expect(body(page, 'discard')).toContain('form.clearErrors()');
        }
        expect(body(mail, 'discard')).toContain('probeErrors.forget()');
        expect(body(storage, 'discard')).toContain('probeErrors.forget()');
    });

    it('watch: an edit takes the test result and its field errors away', () => {
        for (const page of [mail, storage]) {
            expect(page).toMatch(/watch\([\s\S]*?\(\) => \{\s*clear\(\);\s*probeErrors\.drop\(\);/);
        }
    });
});

describe('the settings pages: polish (U6)', () => {
    it('7b-9: the mail test button waits for a recipient that is more than blanks', () => {
        expect(mail).toContain(':disabled="!recipientReady(recipient)"');
        expect(mail).toContain('recipient: recipient.value.trim()');
    });

    it('7b-8: both driver choices say they are invalid and name the driver hint', () => {
        for (const page of [mail, storage]) {
            expect(page).toMatch(/<SegmentedChoice[^>]*:aria-invalid="invalid \|\| undefined"/s);
            expect(page).toMatch(/<SegmentedChoice[^>]*:aria-describedby="[^"]*DRIVER_HINT_ID/s);
            expect(page).toContain(':id="DRIVER_HINT_ID"');
        }
        expect(mail).toContain("const DRIVER_HINT_ID = 'mail-driver-hint'");
        expect(storage).toContain("const DRIVER_HINT_ID = 'storage-driver-hint'");
        // Mail's hint renders for `log` only, so the id joins the description only then.
        expect(mail).toMatch(/form\.mailer === 'log' \? DRIVER_HINT_ID : undefined/);
    });

    it('7b-12a: the risky-changes dialog sits outside the form, as the storage one does', () => {
        expect(system.indexOf('<RiskyChangesDialog')).toBeGreaterThan(system.indexOf('</form>'));
    });

    it('7b-2: the organization settings form takes the clean bar class too', () => {
        expect(settingsTab).toMatch(/<SaveBar[^>]*:class="saveBarClass\(saveState\)"/s);
    });
});
