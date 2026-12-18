/**
 * Zwei-Faktor: the words and the small decisions the page makes.
 *
 * No `route()` call here, so the node test environment can reach this module.
 */

export type TwoFactorSetup = { otpauthUrl: string; secret: string; recoveryCodes: string[] };

export type TwoFactorState = 'off' | 'setup' | 'active';

/** Which of the three panels the page draws. Enabled without a setup to show falls back to off. */
export function twoFactorState(p: { enabled: boolean; confirmed: boolean; setup: TwoFactorSetup | null }): TwoFactorState {
    if (p.confirmed) return 'active';
    if (p.enabled && p.setup) return 'setup';
    return 'off';
}

/** The key in groups of four for reading it off the screen: `K5QWIZLO` becomes `K5QW IZLO`. */
export function groupSecret(secret: string): string {
    return (secret.match(/.{1,4}/g) ?? []).join(' ');
}

/** The recovery codes as a text file: one per line, a trailing newline. */
export function recoveryCodesText(codes: string[]): string {
    return codes.map((code) => `${code}\n`).join('');
}

/** Plan copy. */
export const RECOVERY_FILE_NAME = 'kontorfix-wiederherstellungscodes.txt';

export const TWO_FACTOR_COPY = {
    title: 'Zwei-Faktor',
    card: 'Zwei-Faktor-Authentifizierung',
    lead: 'Sichern Sie Ihr Konto mit einem zusätzlichen Bestätigungscode.',
    badge: { off: 'Aus', setup: 'Einrichtung offen', active: 'Aktiv' },
    off: {
        title: 'Derzeit deaktiviert',
        body: 'Aktivieren Sie sie, um bei jeder Anmeldung mit Passwort zusätzlich einen zeitbasierten Code aus Ihrer Authenticator-App eingeben zu müssen. Mit einem Passkey entfällt der Code.',
    },
    enable: 'Zwei-Faktor aktivieren',
    enabling: 'Wird aktiviert …',
    scan: 'Scannen Sie den QR-Code mit Ihrer Authenticator-App und geben Sie anschließend den generierten Code ein, um die Einrichtung abzuschließen.',
    qr: {
        label: 'QR-Code',
        hint: 'Enthält den Schlüssel. Nur Sie sehen ihn.',
        aria: 'QR-Code für die Authenticator-App',
        failed: 'Der Code konnte nicht gezeichnet werden. Bitte den Einrichtungsschlüssel von Hand eingeben.',
    },
    secret: {
        label: 'Einrichtungsschlüssel (manuelle Eingabe)',
        hint: 'Falls Ihre App nicht scannen kann.',
    },
    codes: {
        label: 'Wiederherstellungscodes',
        hint: 'Für die Anmeldung ohne Authenticator-App. Jeder Code gilt einmal. Sie sehen diese Codes, bis die Einrichtung bestätigt ist.',
        copyAll: 'Alle kopieren',
        save: 'Als Textdatei speichern',
    },
    code: { label: 'Bestätigungscode', hint: 'Die sechs Ziffern aus Ihrer App.' },
    confirm: 'Bestätigen',
    active: 'Die Zwei-Faktor-Authentifizierung ist aktiv. Bei jeder Anmeldung mit Passwort fragen wir den Code ab.',
    disable: 'Zwei-Faktor deaktivieren',
    disableDialog: {
        title: 'Zwei-Faktor deaktivieren?',
        description: 'Geben Sie Ihr Passwort ein, um die Zwei-Faktor-Authentifizierung zu deaktivieren. Danach reicht zur Anmeldung wieder das Passwort.',
        confirm: 'Zwei-Faktor deaktivieren',
    },
    cancelDialog: {
        open: 'Einrichtung abbrechen',
        title: 'Einrichtung abbrechen?',
        description: 'Schlüssel und Wiederherstellungscodes werden verworfen. Die Zwei-Faktor-Authentifizierung bleibt aus.',
        confirm: 'Einrichtung abbrechen',
        back: 'Zurück',
    },
};
