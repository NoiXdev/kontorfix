import { describe, expect, it } from 'vitest';
import { MAIL_COPY, mailPayload, NO_ENCRYPTION, recipientReady, toMailForm, type MailSettings } from './mail';

const fresh: MailSettings = {
    mailer: 'log',
    from_address: null,
    from_name: null,
    smtp_host: null,
    smtp_port: null,
    smtp_username: null,
    smtp_encryption: null,
    postal_domain: null,
    has_smtp_password: false,
    has_postal_key: false,
};

const smtp: MailSettings = {
    ...fresh,
    mailer: 'smtp',
    from_address: 'noreply@kontor.example',
    from_name: 'Kontorfix',
    smtp_host: 'smtp.kontor.example',
    smtp_port: 25,
    smtp_username: 'mailer',
    smtp_encryption: null,
    has_smtp_password: true,
};

describe('toMailForm', () => {
    it('reads a stored smtp setting without encryption as „Automatisch“, not required STARTTLS', () => {
        expect(toMailForm(smtp).smtp_encryption).toBe(NO_ENCRYPTION);
    });

    it('keeps a stored encryption', () => {
        expect(toMailForm({ ...smtp, smtp_encryption: 'ssl' }).smtp_encryption).toBe('ssl');
        expect(toMailForm({ ...smtp, smtp_encryption: 'tls' }).smtp_encryption).toBe('tls');
    });

    it('gives a never-configured setting port 587 and STARTTLS', () => {
        const form = toMailForm(fresh);
        expect(form.smtp_port).toBe(587);
        expect(form.smtp_encryption).toBe('tls');
    });

    it('turns nulls into empty strings and starts the secrets empty', () => {
        expect(toMailForm(fresh)).toEqual({
            mailer: 'log',
            from_address: '',
            from_name: '',
            smtp_host: '',
            smtp_port: 587,
            smtp_username: '',
            smtp_password: '',
            smtp_encryption: 'tls',
            postal_domain: '',
            postal_key: '',
        });
        expect(toMailForm(smtp).smtp_password).toBe('');
    });
});

describe('mailPayload', () => {
    it('sends „Automatisch“ as an empty string and keeps an empty secret', () => {
        const payload = mailPayload(toMailForm(smtp));
        expect(payload.smtp_encryption).toBe('');
        expect(payload.smtp_password).toBe('');
        expect(payload.postal_key).toBe('');
    });

    it('sends every field unchanged otherwise', () => {
        const form = { ...toMailForm(smtp), smtp_encryption: 'ssl' as const, smtp_port: 465, smtp_password: 'geheim' };
        expect(mailPayload(form)).toEqual({
            mailer: 'smtp',
            from_address: 'noreply@kontor.example',
            from_name: 'Kontorfix',
            smtp_host: 'smtp.kontor.example',
            smtp_port: 465,
            smtp_username: 'mailer',
            smtp_password: 'geheim',
            smtp_encryption: 'ssl',
            postal_domain: '',
            postal_key: '',
        });
    });
});

describe('MAIL_COPY', () => {
    it('offers „Automatisch“ under the sentinel, since the select drops an empty value', () => {
        expect(MAIL_COPY.encryptions.map((option) => option.value)).toEqual(['tls', 'ssl', NO_ENCRYPTION]);
        expect(MAIL_COPY.encryptions.map((option) => option.value as string)).not.toContain('');
    });

    it('offers the three drivers in order', () => {
        expect(MAIL_COPY.drivers.map((option) => option.value)).toEqual(['log', 'smtp', 'postal']);
    });
});

describe('recipientReady', () => {
    it('is false for blanks and true for an address with blanks around it', () => {
        expect(recipientReady('')).toBe(false);
        expect(recipientReady('  ')).toBe(false);
        expect(recipientReady(' a@b.de ')).toBe(true);
    });
});
