import { describe, expect, it } from 'vitest';
import {
    copyRedirectLabel,
    DELETE_PROVIDER_FAILED,
    deleteLabel,
    deleteProviderDialog,
    discoveredHost,
    DISCOVERY_COPY,
    discoveryConflicts,
    discoveryOutcome,
    editLabel,
    ENDPOINT_FIELDS,
    FORM_COPY,
    INDEX_COPY,
    mergeDiscovery,
    NO_ISSUER,
    providerCountLabel,
    redirectUriFor,
    ROTATE_COPY,
    rotateLabel,
    rotateTitle,
    SECRET_KEEP_HINT,
    SECRET_KEEP_PLACEHOLDER,
    secretHint,
    SECRET_ROTATE_HINT,
    shortRedirectUri,
    TRUST_FAILED,
    TRUST_WARNING,
    trustDialog,
    trustSwitchLabel,
} from './oidc';

describe('shortRedirectUri', () => {
    it('keeps the path and drops the origin', () => {
        expect(shortRedirectUri('https://registry.kontorfix.example/auth/oidc/entra/callback')).toBe('…/auth/oidc/entra/callback');
    });

    it('ignores a port', () => {
        expect(shortRedirectUri('http://localhost:8080/auth/oidc/x/callback')).toBe('…/auth/oidc/x/callback');
    });

    it('leaves a value that is not an address as it is', () => {
        expect(shortRedirectUri('nonsense')).toBe('nonsense');
    });
});

describe('providerCountLabel', () => {
    it('counts all of them', () => {
        expect(providerCountLabel(3, 3)).toBe('3 Provider');
        expect(providerCountLabel(1, 1)).toBe('1 Provider');
    });

    it('says how many of them match', () => {
        expect(providerCountLabel(1, 3)).toBe('1 von 3');
    });
});

describe('names', () => {
    it('names each control with the provider', () => {
        expect(editLabel('Entra')).toBe('Entra bearbeiten');
        expect(deleteLabel('Entra')).toBe('Provider Entra löschen');
        expect(trustSwitchLabel('Entra')).toBe('E-Mail-Vertrauen für Entra');
        expect(rotateLabel('Entra')).toBe('Client-Secret von Entra rotieren');
        expect(rotateTitle('Entra')).toBe('Client-Secret von Entra rotieren — bestehende SSO-Verknüpfungen bleiben erhalten');
        expect(copyRedirectLabel('Entra')).toBe('Redirect-URI von Entra kopieren');
        expect(INDEX_COPY.title).toBe('OIDC-Provider');
    });
});

describe('trustDialog', () => {
    const base = { name: 'Keycloak Kadenz', issuer: 'https://sso.kadenz.example/realms/main' };

    it('warns when the trust is switched on', () => {
        expect(trustDialog({ ...base, next: true })).toEqual({
            title: 'E-Mail-Zusicherung vertrauen?',
            subject: 'Keycloak Kadenz',
            description:
                'https://sso.kadenz.example/realms/main. Der Provider darf dann ein bestehendes Konto allein anhand einer als verifiziert zugesicherten E-Mail-Adresse beanspruchen und automatisch verknüpfen. Ein weniger vertrauenswürdiger Provider könnte so eine fremde Adresse behaupten und sich als dieses Konto anmelden.',
            confirmLabel: 'Vertrauen',
            cancelLabel: 'Abbrechen',
            tone: 'danger',
        });
    });

    it('asks plainly when the trust is withdrawn', () => {
        expect(trustDialog({ ...base, next: false })).toEqual({
            title: 'Vertrauen entziehen?',
            subject: 'Keycloak Kadenz',
            description:
                'https://sso.kadenz.example/realms/main. Bestehende Konten werden dann nicht mehr automatisch über die E-Mail-Adresse verknüpft. Schon verknüpfte Konten bleiben verknüpft.',
            confirmLabel: 'Vertrauen entziehen',
            cancelLabel: 'Abbrechen',
            tone: 'default',
        });
    });

    it('has a failure sentence', () => {
        expect(TRUST_FAILED).toBe('Das E-Mail-Vertrauen konnte nicht geändert werden.');
    });
});

describe('rotation copy', () => {
    it('has the dialog words', () => {
        expect(ROTATE_COPY.failed).toBe('Das Client-Secret konnte nicht rotiert werden.');
        expect(ROTATE_COPY.title).toBe('Client-Secret rotieren');
        expect(ROTATE_COPY.empty).toBe('Bitte geben Sie das neue Client-Secret ein.');
        expect(ROTATE_COPY.note).toBe('Bestehende SSO-Verknüpfungen bleiben erhalten. Tragen Sie das Secret zuerst beim Provider ein.');
    });
});

describe('deleteProviderDialog', () => {
    const base = { name: 'Entra ID Betrieb', slug: 'entra', issuer: 'https://login.microsoftonline.com/0b5e7c1a/v2.0' };
    const pause = ' Soll der Provider nur pausieren, schalten Sie unter Bearbeiten „Aktiv“ aus. Die Verknüpfungen bleiben dann erhalten.';

    it('says no account is linked', () => {
        expect(deleteProviderDialog({ ...base, identities: 0 })).toEqual({
            title: 'OIDC-Provider wirklich löschen?',
            subject: 'Entra ID Betrieb',
            description: `entra · login.microsoftonline.com. Kein Konto ist mit diesem Provider verknüpft.`,
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says the one link goes', () => {
        expect(deleteProviderDialog({ ...base, identities: 1 }).description).toBe(
            `entra · login.microsoftonline.com. Die 1 SSO-Verknüpfung dieses Providers wird mit gelöscht. Das Konto bleibt bestehen, meldet sich aber nicht mehr über diesen Provider an.${pause}`,
        );
    });

    it('counts the links that go', () => {
        expect(deleteProviderDialog({ ...base, identities: 14 }).description).toBe(
            `entra · login.microsoftonline.com. Die 14 SSO-Verknüpfungen dieses Providers werden mit gelöscht. Die Konten bleiben bestehen, melden sich aber nicht mehr über diesen Provider an.${pause}`,
        );
    });

    it('keeps an issuer that is not an address', () => {
        expect(deleteProviderDialog({ ...base, issuer: 'nonsense', identities: 0 }).description.startsWith('entra · nonsense. ')).toBe(true);
    });

    it('has a failure sentence', () => {
        expect(DELETE_PROVIDER_FAILED).toBe('Der OIDC-Provider konnte nicht gelöscht werden.');
    });
});

describe('secretHint', () => {
    it('says how to keep and how to rotate a stored secret, and nothing without one', () => {
        expect(secretHint(true)).toBe(
            'Leer lassen, um das gespeicherte Secret zu behalten. Für einen Wechsel gibt es auch „Client-Secret rotieren“ in der Liste.',
        );
        expect(secretHint(false)).toBeUndefined();
    });
});

describe('form copy', () => {
    it('keeps the secret hints, the full trust warning and the section titles', () => {
        expect(SECRET_KEEP_HINT).toBe('Leer lassen, um das gespeicherte Secret zu behalten.');
        expect(SECRET_KEEP_PLACEHOLDER).toBe('unverändert');
        expect(SECRET_ROTATE_HINT).toBe('Für einen Wechsel gibt es auch „Client-Secret rotieren“ in der Liste.');
        expect(TRUST_WARNING).toBe(
            'Erlaubt diesem Provider, ein bestehendes Konto allein anhand einer als verifiziert zugesicherten E-Mail-Adresse zu beanspruchen und automatisch damit zu verknüpfen. Nur für Provider aktivieren, denen bei der E-Mail-Verifizierung vertraut wird — ein weniger vertrauenswürdiger Provider könnte sonst eine fremde Adresse behaupten und sich so als dieses Konto anmelden.',
        );
        expect(FORM_COPY.sections).toEqual({
            connection: 'Verbindung',
            endpoints: 'Endpunkte',
            accounts: 'Kontoanlage',
            security: 'Sicherheit',
        });
        expect(FORM_COPY.createTitle).toBe('OIDC-Provider hinzufügen');
        expect(FORM_COPY.editTitle).toBe('OIDC-Provider bearbeiten');
        expect(NO_ISSUER).toBe('Bitte zuerst eine Issuer-URL eingeben.');
        expect(discoveredHost('https://sso.kadenz.example/realms/main')).toBe('sso.kadenz.example');
        expect(DISCOVERY_COPY.discovered('sso.kadenz.example')).toBe(
            'Endpunkte übernommen von sso.kadenz.example. Prüfen Sie sie vor dem Speichern.',
        );
    });
});

describe('redirectUriFor', () => {
    const template = 'https://registry.kontorfix.example/auth/oidc/{slug}/callback';

    it('puts the slug into the template', () => {
        expect(redirectUriFor(template, 'keycloak-kadenz')).toBe('https://registry.kontorfix.example/auth/oidc/keycloak-kadenz/callback');
    });

    it('draws an empty slug as an ellipsis', () => {
        expect(redirectUriFor(template, '')).toBe('https://registry.kontorfix.example/auth/oidc/…/callback');
    });
});

const found = {
    issuer: 'https://sso.kadenz.example/realms/main',
    authorization_endpoint: 'https://sso.kadenz.example/realms/main/auth',
    token_endpoint: 'https://sso.kadenz.example/realms/main/token',
    userinfo_endpoint: 'https://sso.kadenz.example/realms/main/userinfo',
    jwks_uri: 'https://sso.kadenz.example/realms/main/certs',
};

describe('discoveryOutcome', () => {
    it('takes the endpoints of an ok answer', () => {
        expect(discoveryOutcome({ kind: 'ok', data: { ...found } })).toEqual({ kind: 'ok', endpoints: found });
    });

    it('reads a missing userinfo endpoint as null', () => {
        const rest: Record<string, unknown> = { ...found };
        delete rest.userinfo_endpoint;
        expect(discoveryOutcome({ kind: 'ok', data: rest })).toEqual({ kind: 'ok', endpoints: { ...rest, userinfo_endpoint: null } });
    });

    it('treats an ok body without jwks_uri as a failure', () => {
        const rest: Record<string, unknown> = { ...found };
        delete rest.jwks_uri;
        expect(discoveryOutcome({ kind: 'ok', data: rest })).toEqual({ kind: 'error', tone: 'danger', text: DISCOVERY_COPY.failed });
    });

    it('shows the server message of a refusal', () => {
        expect(discoveryOutcome({ kind: 'invalid', errors: {}, message: 'Discovery fehlgeschlagen (HTTP 404).' })).toEqual({
            kind: 'error',
            tone: 'danger',
            text: 'Discovery fehlgeschlagen (HTTP 404).',
        });
    });

    it('falls back when a refusal has no message', () => {
        expect(discoveryOutcome({ kind: 'invalid', errors: {}, message: null })).toEqual({
            kind: 'error',
            tone: 'danger',
            text: 'Discovery ist fehlgeschlagen.',
        });
    });

    it('warns when throttled', () => {
        expect(discoveryOutcome({ kind: 'throttled' })).toEqual({
            kind: 'error',
            tone: 'warning',
            text: 'Zu viele Abrufe in kurzer Zeit. Bitte warten Sie eine Minute.',
        });
    });

    it('falls back when the request failed', () => {
        expect(discoveryOutcome({ kind: 'failed' })).toEqual({ kind: 'error', tone: 'danger', text: 'Discovery ist fehlgeschlagen.' });
    });
});

const empty = { authorization_endpoint: '', token_endpoint: '', userinfo_endpoint: '', jwks_uri: '' };

describe('discoveryConflicts', () => {
    it('lists the endpoint fields in form order', () => {
        expect(ENDPOINT_FIELDS).toEqual(['authorization_endpoint', 'token_endpoint', 'userinfo_endpoint', 'jwks_uri']);
    });

    it('finds nothing for empty fields', () => {
        expect(discoveryConflicts(empty, found)).toEqual([]);
    });

    it('finds nothing for equal fields', () => {
        expect(discoveryConflicts({ ...empty, token_endpoint: found.token_endpoint }, found)).toEqual([]);
    });

    it('names a filled field with another value', () => {
        expect(discoveryConflicts({ ...empty, token_endpoint: 'https://sso.kadenz.example/token' }, found)).toEqual([
            { field: 'token_endpoint', before: 'https://sso.kadenz.example/token', after: found.token_endpoint },
        ]);
    });

    it('counts a typed userinfo endpoint against a missing one as a difference', () => {
        expect(discoveryConflicts({ ...empty, userinfo_endpoint: 'https://idp.example.com/me' }, { ...found, userinfo_endpoint: null })).toEqual([
            { field: 'userinfo_endpoint', before: 'https://idp.example.com/me', after: '' },
        ]);
    });
});

describe('mergeDiscovery', () => {
    const typed = {
        issuer: 'https://sso.kadenz.example/realms/main/',
        authorization_endpoint: '',
        token_endpoint: 'https://sso.kadenz.example/token',
        userinfo_endpoint: found.userinfo_endpoint,
        jwks_uri: 'https://sso.kadenz.example/keys',
    };

    it('keeps the typed conflicting values and fills the rest', () => {
        expect(mergeDiscovery(typed, found, false)).toEqual({
            issuer: found.issuer,
            authorization_endpoint: found.authorization_endpoint,
            token_endpoint: 'https://sso.kadenz.example/token',
            userinfo_endpoint: found.userinfo_endpoint,
            jwks_uri: 'https://sso.kadenz.example/keys',
        });
    });

    it('replaces the conflicting values when asked', () => {
        expect(mergeDiscovery(typed, found, true)).toEqual(found);
    });

    it('keeps a typed userinfo endpoint when discovery has none and the user keeps it', () => {
        expect(
            mergeDiscovery({ ...typed, userinfo_endpoint: 'https://idp.example.com/me' }, { ...found, userinfo_endpoint: null }, false)
                .userinfo_endpoint,
        ).toBe('https://idp.example.com/me');
        expect(
            mergeDiscovery({ ...typed, userinfo_endpoint: 'https://idp.example.com/me' }, { ...found, userinfo_endpoint: null }, true)
                .userinfo_endpoint,
        ).toBe('');
    });

    it('keeps the typed issuer when discovery returns an empty one', () => {
        expect(mergeDiscovery(typed, { ...found, issuer: '' }, true).issuer).toBe(typed.issuer);
    });
});
