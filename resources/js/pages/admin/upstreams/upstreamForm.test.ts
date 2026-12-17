import { describe, expect, it } from 'vitest';
import { allowlistErrors, allowlistLines, buildUpstreamPayload, type UpstreamFormData } from './upstreamForm';
import { URL_HELP } from './upstreams';

const base: UpstreamFormData = {
    group_id: 'g1',
    type: 'npm',
    url: 'https://npm.example.test',
    policy: 'proxy',
    auth_token: '',
    remove_auth_token: false,
    priority: 3,
    enabled: false,
    allowed_packages_text: 'foo\nbar',
};

describe('buildUpstreamPayload', () => {
    it('sends no allowlist and no enabled flag for a proxy on create', () => {
        expect(buildUpstreamPayload(base, 'create')).toEqual({
            group_id: 'g1',
            type: 'npm',
            url: 'https://npm.example.test',
            policy: 'proxy',
            auth_token: null,
            remove_auth_token: false,
            priority: 3,
            allowed_packages: [],
        });
    });

    it('sends the trimmed, non-blank allowlist for a strict upstream on create', () => {
        const payload = buildUpstreamPayload({ ...base, policy: 'strict', allowed_packages_text: '\n foo \n\nbar\n' }, 'create');

        expect(payload.allowed_packages).toEqual(['foo', 'bar']);
        expect(payload).not.toHaveProperty('enabled');
    });

    it('adds enabled on edit, for proxy and strict', () => {
        expect(buildUpstreamPayload(base, 'edit')).toMatchObject({ enabled: false, allowed_packages: [] });
        expect(buildUpstreamPayload({ ...base, policy: 'strict', enabled: true }, 'edit')).toMatchObject({
            enabled: true,
            allowed_packages: ['foo', 'bar'],
        });
    });

    it('sends a typed token, and null for a blank one', () => {
        expect(buildUpstreamPayload({ ...base, auth_token: 'secret' }, 'edit').auth_token).toBe('secret');
        expect(buildUpstreamPayload(base, 'edit').auth_token).toBeNull();
    });
});

describe('allowlistLines', () => {
    it('gives the textarea line of every kept entry', () => {
        expect(allowlistLines('\nfoo\n\nbar')).toEqual([2, 4]);
    });

    it('is empty for blank text', () => {
        expect(allowlistLines('')).toEqual([]);
        expect(allowlistLines('  \n ')).toEqual([]);
    });
});

describe('allowlistErrors', () => {
    const text = '\nfoo\n\nbar';

    it('names the textarea line of the entry, not the entry number', () => {
        expect(allowlistErrors({ 'allowed_packages.1': 'Das Feld Paketname darf höchstens 190 Zeichen haben.' }, text)).toEqual([
            'Zeile 4: Das Feld Paketname darf höchstens 190 Zeichen haben.',
        ]);
    });

    it('puts the plain error first, unprefixed, and keeps entry order', () => {
        expect(allowlistErrors({ 'allowed_packages.1': 'b', url: 'x', 'allowed_packages.0': 'a', allowed_packages: 'Plain' }, text)).toEqual([
            'Plain',
            'Zeile 2: a',
            'Zeile 4: b',
        ]);
    });

    it('returns nothing without allowlist errors', () => {
        expect(allowlistErrors({ url: 'x' }, text)).toEqual([]);
    });
});

describe('URL_HELP', () => {
    it('reads as the paragraph it was split from', () => {
        expect(`${URL_HELP.first} ${URL_HELP.rest}`).toBe(
            'Zugangsdaten gehören in das Token-Feld, nicht in die URL. Eine URL der Form https://user:passwort@host/… funktioniert zwar, wird aber niemandem mehr angezeigt — auch nicht hier im Formular, nicht einmal für den Admin, der sie eingetragen hat. Unverändert lassen behält die gespeicherten Zugangsdaten; wer die URL bearbeitet, muss sie vollständig neu eingeben, inklusive Zugangsdaten. Da niemand sie im Nachhinein auslesen kann: Ist das Passwort nicht anderweitig bekannt, lässt sich nur Pfad oder Host ändern, indem der Upstream gelöscht und neu angelegt wird.',
        );
    });

    it('shows only the first sentence by default', () => {
        expect(URL_HELP.first).toBe('Zugangsdaten gehören in das Token-Feld, nicht in die URL.');
    });
});
