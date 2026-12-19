/**
 * The „E-Mail“ page (`admin/mail/Index.vue`, V108–V110): its copy, the form it edits and what a
 * save or a test sends.
 *
 * The labels, placeholders and the Postal note moved here unchanged from the page; the page name,
 * the log banner, the driver hint, the card titles and the test card's words are new.
 */

import { ADMIN_SETTINGS_COPY } from '@/lib/adminSettingsCopy';

/**
 * The select's value for „Automatisch (STARTTLS, wenn angeboten)“. The column is nullable, but the
 * select drops an option whose value is `''`, so the form holds this and the payload sends `''`
 * (which the request folds to `null`).
 */
export const NO_ENCRYPTION = 'none';

export type Mailer = 'log' | 'smtp' | 'postal';
export type Encryption = 'tls' | 'ssl' | typeof NO_ENCRYPTION;

/** The `settings` prop of `admin/mail/Index`, from `MailController@show`. Secrets are never sent. */
export interface MailSettings {
    mailer: Mailer;
    from_address: string | null;
    from_name: string | null;
    smtp_host: string | null;
    smtp_port: number | null;
    smtp_username: string | null;
    smtp_encryption: string | null;
    postal_domain: string | null;
    has_smtp_password: boolean;
    has_postal_key: boolean;
}

export type MailForm = {
    mailer: Mailer;
    from_address: string;
    from_name: string;
    smtp_host: string;
    // A number; `''` while the field is empty (`v-model.number`), which the server's `integer`
    // rule refuses.
    smtp_port: number | '';
    smtp_username: string;
    // Empty means "keep the stored one".
    smtp_password: string;
    smtp_encryption: Encryption;
    postal_domain: string;
    postal_key: string;
};

function toEncryption(settings: MailSettings): Encryption {
    if (settings.smtp_encryption === 'tls' || settings.smtp_encryption === 'ssl') {
        return settings.smtp_encryption;
    }

    // A stored `null` is „Automatisch“ once SMTP was configured; a fresh form starts on STARTTLS.
    // Reading every `null` as STARTTLS turned a saved „Automatisch“ into required TLS at the next save.
    return settings.smtp_host ? NO_ENCRYPTION : 'tls';
}

export function toMailForm(settings: MailSettings): MailForm {
    return {
        mailer: settings.mailer,
        from_address: settings.from_address ?? '',
        from_name: settings.from_name ?? '',
        smtp_host: settings.smtp_host ?? '',
        smtp_port: settings.smtp_port ?? 587,
        smtp_username: settings.smtp_username ?? '',
        smtp_password: '',
        smtp_encryption: toEncryption(settings),
        postal_domain: settings.postal_domain ?? '',
        postal_key: '',
    };
}

/**
 * Every field of the form, as `PUT admin.mail.update` and `POST admin.mail.test` take it. Empty
 * secrets are sent as they are: the server keeps the stored ones.
 */
export function mailPayload(form: MailForm) {
    return {
        mailer: form.mailer,
        from_address: form.from_address,
        from_name: form.from_name,
        smtp_host: form.smtp_host,
        smtp_port: form.smtp_port,
        smtp_username: form.smtp_username,
        smtp_password: form.smtp_password,
        smtp_encryption: form.smtp_encryption === NO_ENCRYPTION ? '' : form.smtp_encryption,
        postal_domain: form.postal_domain,
        postal_key: form.postal_key,
    };
}

/** Whether the test recipient holds an address and not just blanks. The payload sends it trimmed. */
export function recipientReady(value: string): boolean {
    return value.trim() !== '';
}

export const MAIL_COPY = {
    title: 'E-Mail',
    invalid: ADMIN_SETTINGS_COPY.invalid,

    banner: {
        title: 'Es werden keine E-Mails versendet',
        body: 'Der Treiber „Log“ schreibt Mails nur ins Logfile. Einladungen, Passwort-Links und Benachrichtigungen kommen nicht an.',
    },

    sections: { sending: 'Versand', smtp: 'SMTP', postal: 'Postal', test: 'Testmail' },

    driver: 'Treiber',
    drivers: [
        { value: 'log', label: 'Log' },
        { value: 'smtp', label: 'SMTP' },
        { value: 'postal', label: 'Postal' },
    ] as { value: Mailer; label: string }[],
    logHint: 'Log: kein Versand, nur Logfile.',

    fromAddress: 'Absender-Adresse',
    fromAddressPlaceholder: 'noreply@example.com',
    fromName: 'Absender-Name',
    fromNamePlaceholder: 'Kontorfix',

    host: 'Host',
    hostPlaceholder: 'smtp.example.com',
    port: 'Port',
    encryption: 'Verschlüsselung',
    encryptions: [
        { value: 'tls', label: 'STARTTLS (Port 587)' },
        { value: 'ssl', label: 'Implizites TLS (Port 465)' },
        { value: NO_ENCRYPTION, label: 'Automatisch (STARTTLS, wenn angeboten)' },
    ] as { value: Encryption; label: string }[],
    username: 'Benutzername',
    password: 'Passwort',

    postalDomain: 'Postal-Server-URL',
    postalDomainPlaceholder: 'https://postal.example.com',
    postalKey: 'API-Credential',
    postalNote: 'Die Absender-Domain muss im Postal-Server für dieses API-Credential freigegeben sein.',

    secretSet: ADMIN_SETTINGS_COPY.secretSet,
    secretPlaceholder: ADMIN_SETTINGS_COPY.secretPlaceholder,

    testLead: 'Geht mit den eingegebenen Werten raus, auch wenn sie noch nicht gespeichert sind.',
    recipient: 'Testmail an',
    recipientPlaceholder: 'admin@example.com',
    send: 'Testmail senden',
    sending: 'Sendet …',
    failed: 'Testmail fehlgeschlagen.',
} as const;
