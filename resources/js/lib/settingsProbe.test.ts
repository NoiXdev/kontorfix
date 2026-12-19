import { describe, expect, it } from 'vitest';
import type { JsonPostResult } from '../composables/previewTransport';
import { PROBE_THROTTLED, probeOutcome } from './settingsProbe';

describe('probeOutcome', () => {
    it('turns a successful answer into a success whose title is the server message', () => {
        const result: JsonPostResult = { kind: 'ok', data: { ok: true, message: 'Testmail an a@b.de versendet.' } };

        expect(probeOutcome(result, 'Versand fehlgeschlagen')).toEqual({
            tone: 'success',
            title: 'Testmail an a@b.de versendet.',
            message: null,
            fieldErrors: {},
        });
    });

    it('uses an empty title when a successful answer carries no message string', () => {
        expect(probeOutcome({ kind: 'ok', data: { ok: true } }, 'x').title).toBe('');
    });

    it('turns an ok answer that reports failure into a danger with the server message', () => {
        const result: JsonPostResult = { kind: 'ok', data: { ok: false, message: 'Verbindung abgelehnt.' } };

        expect(probeOutcome(result, 'Versand fehlgeschlagen')).toEqual({
            tone: 'danger',
            title: 'Versand fehlgeschlagen',
            message: 'Verbindung abgelehnt.',
            fieldErrors: {},
        });
    });

    it('has no message when a failed answer carries none', () => {
        expect(probeOutcome({ kind: 'ok', data: { ok: false } }, 'Fehler').message).toBeNull();
    });

    it('turns an invalid answer into a danger with the first error per field', () => {
        const result: JsonPostResult = {
            kind: 'invalid',
            errors: { host: ['Pflichtfeld.', 'Zu kurz.'], port: ['Ungültig.'] },
            message: 'Die Angaben sind ungültig.',
        };

        expect(probeOutcome(result, 'Versand fehlgeschlagen')).toEqual({
            tone: 'danger',
            title: 'Versand fehlgeschlagen',
            message: 'Bitte prüfen Sie die markierten Felder.',
            fieldErrors: { host: 'Pflichtfeld.', port: 'Ungültig.' },
        });
    });

    it('does not show the server text of an invalid answer, which counts the errors', () => {
        const result: JsonPostResult = {
            kind: 'invalid',
            errors: { host: ['Pflichtfeld.'] },
            message: 'X (und 1 weiterer Fehler)',
        };

        const outcome = probeOutcome(result, 'Versand fehlgeschlagen');

        expect(outcome.message).toBe('Bitte prüfen Sie die markierten Felder.');
        expect(outcome.fieldErrors).toEqual({ host: 'Pflichtfeld.' });
    });

    it('turns a throttled answer into the fixed throttle text', () => {
        expect(probeOutcome({ kind: 'throttled' }, 'Versand fehlgeschlagen')).toEqual({
            tone: 'danger',
            title: 'Zu viele Versuche',
            message: 'Bitte in einer Minute erneut versuchen.',
            fieldErrors: {},
        });
        expect(PROBE_THROTTLED.title).toBe('Zu viele Versuche');
    });

    it('turns a failed request into a danger with no message', () => {
        expect(probeOutcome({ kind: 'failed' }, 'Versand fehlgeschlagen')).toEqual({
            tone: 'danger',
            title: 'Versand fehlgeschlagen',
            message: null,
            fieldErrors: {},
        });
    });
});
