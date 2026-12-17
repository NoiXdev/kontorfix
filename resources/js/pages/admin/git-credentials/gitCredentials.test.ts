import type { JsonPostResult } from '@/composables/previewTransport';
import { describe, expect, it } from 'vitest';
import {
    credentialCountLabel,
    DELETE_CREDENTIAL_FAILED,
    deleteCredentialDialog,
    deleteLabel,
    editLabel,
    providerLabel,
    readOnlyNote,
    testLabel,
    testOutcome,
} from './gitCredentials';

const providers = [
    { value: 'github', label: 'GitHub' },
    { value: 'generic', label: 'Generisch (HTTPS)' },
];

describe('testOutcome', () => {
    it('reports a reachable repository as success', () => {
        const result: JsonPostResult = { kind: 'ok', data: { ok: true } };
        expect(testOutcome(result)).toEqual({ tone: 'success', text: 'Erreichbar — der Token funktioniert.' });
    });

    it('says the server reason when access failed', () => {
        const result: JsonPostResult = { kind: 'ok', data: { ok: false, error: 'Zugriff verweigert.' } };
        expect(testOutcome(result)).toEqual({ tone: 'danger', text: 'Zugriff verweigert.' });
    });

    it('falls back to a plain sentence when access failed without a reason', () => {
        expect(testOutcome({ kind: 'ok', data: { ok: false } })).toEqual({ tone: 'danger', text: 'Zugriff fehlgeschlagen.' });
        expect(testOutcome({ kind: 'ok', data: { ok: false, error: null } })).toEqual({ tone: 'danger', text: 'Zugriff fehlgeschlagen.' });
    });

    it('shows the first repository_url error of a 422', () => {
        const result: JsonPostResult = {
            kind: 'invalid',
            errors: { repository_url: ['Das Feld Repository-URL muss eine gültige URL sein.'] },
            message: 'Allgemein',
        };
        expect(testOutcome(result)).toEqual({ tone: 'danger', text: 'Das Feld Repository-URL muss eine gültige URL sein.' });
    });

    it('falls back to the message, then to a plain sentence, on a 422', () => {
        expect(testOutcome({ kind: 'invalid', errors: {}, message: 'Die Anfrage ist ungültig.' })).toEqual({
            tone: 'danger',
            text: 'Die Anfrage ist ungültig.',
        });
        expect(testOutcome({ kind: 'invalid', errors: {}, message: null })).toEqual({ tone: 'danger', text: 'Test fehlgeschlagen.' });
    });

    it('warns when the test is throttled', () => {
        expect(testOutcome({ kind: 'throttled' })).toEqual({
            tone: 'warning',
            text: 'Zu viele Tests in kurzer Zeit. Bitte warten Sie eine Minute.',
        });
    });

    it('says a failed request failed', () => {
        expect(testOutcome({ kind: 'failed' })).toEqual({ tone: 'danger', text: 'Test fehlgeschlagen.' });
    });
});

describe('deleteCredentialDialog', () => {
    it('names the packages that lose their login', () => {
        const words = deleteCredentialDialog({ name: 'Acme GitHub CI', providerLabel: 'GitHub', host: 'github.com', packagesCount: 3 });
        expect(words).toEqual({
            title: 'Git-Token wirklich löschen?',
            subject: 'Acme GitHub CI',
            description:
                'GitHub · github.com. 3 Pakete verlieren ihre Anmeldung und schlagen bei der nächsten Synchronisierung fehl, bis sie einen neuen Token erhalten.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says it in the singular for one package', () => {
        const words = deleteCredentialDialog({ name: 'x', providerLabel: 'GitHub', host: 'github.com', packagesCount: 1 });
        expect(words.description).toBe(
            'GitHub · github.com. 1 Paket verliert seine Anmeldung und schlägt bei der nächsten Synchronisierung fehl, bis es einen neuen Token erhält.',
        );
    });

    it('says no package uses the token, and leaves out a missing host', () => {
        const words = deleteCredentialDialog({ name: 'x', providerLabel: 'GitLab', host: null, packagesCount: 0 });
        expect(words.description).toBe('GitLab. Kein Paket nutzt diesen Token.');
    });

    it('has a failure sentence', () => {
        expect(DELETE_CREDENTIAL_FAILED).toBe('Der Git-Token konnte nicht gelöscht werden.');
    });
});

describe('labels', () => {
    it('counts credentials', () => {
        expect(credentialCountLabel(3, 3)).toBe('3 Git-Tokens');
        expect(credentialCountLabel(1, 1)).toBe('1 Git-Token');
        expect(credentialCountLabel(2, 5)).toBe('2 von 5');
    });

    it('names the read-only owner', () => {
        expect(readOnlyNote('kontorfix Betrieb')).toBe('Nur lesend — verwaltet von kontorfix Betrieb');
    });

    it('names the token on its icon buttons', () => {
        expect(editLabel('Acme')).toBe('Acme bearbeiten');
        expect(deleteLabel('Acme')).toBe('Acme löschen');
        expect(testLabel('Acme')).toBe('Acme testen');
    });

    it('prints the provider label, else the raw value', () => {
        expect(providerLabel(providers, 'github')).toBe('GitHub');
        expect(providerLabel(providers, 'other')).toBe('other');
    });
});
