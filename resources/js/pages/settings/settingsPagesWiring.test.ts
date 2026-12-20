import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(`resources/js/pages/${path}`, 'utf8');

const twoFactor = read('settings/TwoFactor.vue');
const passkeys = read('settings/Passkeys.vue');
const profile = read('settings/Profile.vue');
const password = read('settings/Password.vue');
const proof = read('settings/partials/PasswordProofDialog.vue');

describe('hand-padded wrappers (7b-7)', () => {
    // ApiKeys.vue and AccessTokens.vue keep a `pb-[18px]` body wrapper around their table; it is not a row.
    const files = ['settings/TwoFactor.vue', 'settings/Passkeys.vue', 'settings/Profile.vue', 'settings/Password.vue', 'admin/storage/Index.vue'];

    it('leaves no px-[18px] in the settings pages that had a hand-padded row', () => {
        for (const file of files) {
            expect(read(file), file).not.toContain('px-[18px]');
        }
        expect(readdirSync('resources/js/pages/settings/partials').length).toBeGreaterThan(0);
    });
});

describe('TwoFactor.vue', () => {
    it('calls usePage() at the top level, not inside computed()', () => {
        expect(twoFactor).not.toMatch(/computed\([^)]*usePage\(/);
        expect(twoFactor).toMatch(/^const page = usePage\(\)/m);
    });

    it('stacks the setup rows as blocks, label and hint above the control', () => {
        const setup = twoFactor.slice(twoFactor.indexOf("state === 'setup' && setup"), twoFactor.indexOf('<template v-else>'));
        expect(setup).not.toContain('<SettingsRow');
        for (const key of ['qr', 'secret', 'codes']) {
            expect(setup).toContain(`COPY.${key}.label`);
            expect(setup).toContain(`COPY.${key}.hint`);
        }
        expect(setup.match(/<SettingsBlock/g)?.length).toBeGreaterThanOrEqual(4);
    });

    it('caps the copy field at 420px', () => {
        expect(twoFactor).toContain('max-w-[420px]');
    });

    it('wraps the setup key through CopyField', () => {
        const tag = twoFactor.match(/<CopyField[\s\S]*?\/>/)?.[0] ?? '';
        expect(tag).toMatch(/\swrap\s/);
        expect(tag).toContain(':value="setup.secret"');
        expect(tag).toContain(':display="groupSecret(setup.secret)"');
        expect(twoFactor).not.toContain('data-slot=copy-field');
    });

    it('posts the confirm form to two-factor.confirm', () => {
        expect(twoFactor).toContain("route('two-factor.confirm')");
    });

    it('ends both dialogs in two-factor.disable', () => {
        expect(twoFactor).toContain("route('two-factor.disable')");
        expect(twoFactor).toContain("disable('disable')");
        expect(twoFactor).toContain("disable('cancel')");
    });
});

describe('Profile.vue email note (8a-9a)', () => {
    it('gives the note the id and points the input at it', () => {
        expect(profile).toContain(':id="PROFILE_EMAIL_NOTE_ID"');
        expect(profile).toContain(":aria-describedby=\"[attrs['aria-describedby'], PROFILE_EMAIL_NOTE_ID].filter(Boolean).join(' ')\"");
    });
});

describe('Password.vue (8a-11, 8a-13)', () => {
    it('declares no props and does not inherit attrs', () => {
        expect(password).not.toContain('defineProps');
        expect(password).toContain('defineOptions({ inheritAttrs: false })');
    });

    it('hands the errors argument of onError to the plan', () => {
        expect(password).toContain('onError: (errors) =>');
        expect(password).toContain('passwordErrorPlan(errors)');
    });
});

describe('Passkeys.vue (8a-12 callouts, 8a-13)', () => {
    it('has no cast and reads the meta once per row', () => {
        expect(passkeys).not.toContain('as string');
        expect(passkeys.slice(passkeys.indexOf('<template>'))).not.toContain('passkeyMeta(');
        expect(passkeys).toContain('p.meta');
    });

    it('keeps the three branches', () => {
        expect(passkeys).toContain('<SettingsRow v-if="supported"');
        expect(passkeys).toMatch(/<SettingsBlock v-else>\s*<Callout tone="warning">/);
        expect(passkeys).toContain('<SettingsList v-if=');
        expect(passkeys).toContain('<EmptyState v-else');
    });
});

describe('PasswordProofDialog.vue (8a-10b)', () => {
    it('is persistent while busy', () => {
        expect(proof).toContain(':persistent="props.busy"');
    });

    it('submits through the form', () => {
        expect(proof).toContain('@submit.prevent="emit(\'submit\')"');
    });

    it('refocuses when a request finishes, whatever the message', () => {
        expect(proof).toMatch(/\(\) => \[props\.busy, props\.error, props\.refusal\]/);
        expect(proof).toContain('shouldRefocus(');
    });
});
