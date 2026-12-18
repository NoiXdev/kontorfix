import { describe, expect, it } from 'vitest';
import {
    DELETE_PROVIDER_FAILED,
    deleteLabel,
    deleteProviderDialog,
    editLabel,
    INDEX_COPY,
    providerCountLabel,
    ROTATE_COPY,
    rotateLabel,
    rotateTitle,
    copyRedirectLabel,
    shortRedirectUri,
    TRUST_FAILED,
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
