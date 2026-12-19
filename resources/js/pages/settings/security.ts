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

type DownloadEnv = {
    url: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
    document: Pick<Document, 'createElement' | 'body'>;
    defer: (run: () => void) => void;
};

/**
 * Hands `text` to the browser as a file download.
 *
 * Safari starts reading the blob after `click()` returns, so the URL is revoked on the next task,
 * not in the same one.
 */
export function downloadTextFile(
    text: string,
    fileName: string,
    env: DownloadEnv = { url: URL, document, defer: (run) => void setTimeout(run, 0) },
): void {
    const href = env.url.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = env.document.createElement('a');
    link.href = href;
    link.download = fileName;
    env.document.body.appendChild(link);
    link.click();
    link.remove();
    env.defer(() => env.url.revokeObjectURL(href));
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

export type PasskeyRow = {
    id: string;
    name: string;
    authenticator: string | null;
    last_used_at: string | null;
    created_at: string | null;
    last_used_at_iso: string | null;
    created_at_iso: string | null;
};

export const PASSKEY_COPY = {
    title: 'Passkeys',
    card: 'Passkeys',
    lead: 'Melden Sie sich passwortlos und phishing-sicher mit einem Passkey an (Touch ID, Windows Hello, Sicherheitsschlüssel).',
    add: {
        label: 'Neuer Passkey',
        hint: 'Ihr Gerät fragt danach nach Fingerabdruck, Gesicht oder PIN.',
        placeholder: 'z. B. MacBook Touch ID',
        button: 'Passkey hinzufügen',
    },
    added: (name: string) => `Passkey „${name}“ hinzugefügt.`,
    nameMissing: 'Bitte geben Sie dem Passkey einen Namen.',
    cancelled: 'Registrierung abgebrochen.',
    failed: 'Passkey konnte nicht registriert werden.',
    unsupported: 'Dieser Browser unterstützt keine Passkeys. Vorhandene Passkeys können Sie trotzdem entfernen.',
    empty: 'Noch keine Passkeys hinterlegt.',
    remove: 'Entfernen',
    removeDialog: {
        title: 'Passkey entfernen?',
        description: 'Mit diesem Passkey können Sie sich danach nicht mehr anmelden.',
        confirm: 'Entfernen',
        cancel: 'Abbrechen',
        failed: 'Der Passkey konnte nicht entfernt werden.',
    },
};

/** A blank name is refused before the browser is asked. */
export function passkeyNameError(name: string): string | null {
    return name.trim() === '' ? PASSKEY_COPY.nameMissing : null;
}

/** The user cancelling the browser prompt is `NotAllowedError`; anything else is a failure. */
export function passkeyErrorMessage(e: unknown): string {
    return e instanceof Error && e.name === 'NotAllowedError' ? PASSKEY_COPY.cancelled : PASSKEY_COPY.failed;
}

/** What the meta line of a list item says: the last use if there is one, else when it was added. */
export function passkeyMeta(p: PasskeyRow): { prefix: string | null; word: 'zuletzt' | 'hinzugefügt'; iso: string | null } {
    return p.last_used_at_iso
        ? { prefix: p.authenticator, word: 'zuletzt', iso: p.last_used_at_iso }
        : { prefix: p.authenticator, word: 'hinzugefügt', iso: p.created_at_iso };
}

/** A passkey row with its meta line worked out once. */
export type PasskeyView = PasskeyRow & { meta: ReturnType<typeof passkeyMeta> };
