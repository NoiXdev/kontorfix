import { describe, expect, it } from 'vitest';
import {
    activeLabel,
    deleteLabel,
    deleteRecipientDialog,
    DELETE_RECIPIENT_FAILED,
    eventLabel,
    FORM_COPY,
    INDEX_COPY,
    recipientCountLabel,
    RECIPIENTS_LEAD,
    recipientTargetNote,
    TOGGLE_RECIPIENT_FAILED,
} from './recipients';

describe('deleteRecipientDialog', () => {
    it('names the address, then the name and organization', () => {
        expect(deleteRecipientDialog({ email: 'ops@acme.example', name: 'Betriebsteam', organization: 'Acme GmbH' })).toEqual({
            title: 'Empfänger wirklich löschen?',
            subject: 'ops@acme.example',
            description: 'Betriebsteam · Acme GmbH. Diese Adresse erhält danach keinen Ausfall-Digest mehr.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('leaves the name out when there is none', () => {
        expect(deleteRecipientDialog({ email: 'a@acme.example', name: null, organization: 'Acme GmbH' }).description).toBe(
            'Acme GmbH. Diese Adresse erhält danach keinen Ausfall-Digest mehr.',
        );
    });

    it('says only the sentence when neither is set', () => {
        expect(deleteRecipientDialog({ email: 'a@acme.example', name: null, organization: null }).description).toBe(
            'Diese Adresse erhält danach keinen Ausfall-Digest mehr.',
        );
    });
});

describe('recipientTargetNote', () => {
    it('names the chosen organization', () => {
        expect(recipientTargetNote({ name: 'Acme GmbH', from_scope: true })).toBe('Wird in Acme GmbH angelegt, der oben gewählten Organisation.');
    });

    it('names the own organization when "Alle Organisationen" is chosen', () => {
        expect(recipientTargetNote({ name: 'Acme GmbH', from_scope: false })).toBe(
            'Wird in Acme GmbH angelegt, Ihrer eigenen Organisation, weil oben „Alle Organisationen“ gewählt ist.',
        );
    });
});

describe('recipientCountLabel', () => {
    it('counts all of them', () => {
        expect(recipientCountLabel(3, 3)).toBe('3 Empfänger');
        expect(recipientCountLabel(1, 1)).toBe('1 Empfänger');
    });

    it('counts the matches of a filter', () => {
        expect(recipientCountLabel(2, 5)).toBe('2 von 5');
    });
});

describe('eventLabel', () => {
    const meta = [{ value: 'sync_failed', label: 'Sync fehlgeschlagen' }];

    it('uses the shared label', () => {
        expect(eventLabel(meta, 'sync_failed')).toBe('Sync fehlgeschlagen');
    });

    it('falls back to the raw value for an unknown event', () => {
        expect(eventLabel(meta, 'brand_new')).toBe('brand_new');
    });
});

describe('copy', () => {
    it('words the labels and sentences', () => {
        expect(INDEX_COPY.title).toBe('Benachrichtigungsempfänger');
        expect(INDEX_COPY.noEvents).toBe('Keine Events');
        expect(INDEX_COPY.noMail).toBe('Erhält keine Mail.');
        expect(INDEX_COPY.empty).toBe('Noch keine Empfänger angelegt.');
        expect(deleteLabel('a@b.example')).toBe('Empfänger a@b.example löschen');
        expect(activeLabel('a@b.example')).toBe('a@b.example aktiv');
        expect(DELETE_RECIPIENT_FAILED).toBe('Der Empfänger konnte nicht gelöscht werden.');
        expect(TOGGLE_RECIPIENT_FAILED).toBe('Der Empfänger konnte nicht aktualisiert werden.');
        expect(FORM_COPY.createTitle).toBe('Empfänger hinzufügen');
        expect(RECIPIENTS_LEAD.link).toBe('Ausfall-Digest');
    });
});
