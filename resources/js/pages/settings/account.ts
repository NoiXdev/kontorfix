/**
 * Profil and the password-proof dialog: the words and the two small decisions the page makes.
 *
 * No `route()` call here, so the node test environment can reach this module.
 */

/** Whether the address moved. Trimmed and lower-cased, as `ConfirmPasswordOnEmailChange` compares. */
export function emailChanged(initial: string, current: string): boolean {
    return initial.trim().toLowerCase() !== current.trim().toLowerCase();
}

/**
 * The body of a password-proof request. The field is sent as typed, `''` included: the server
 * routes an empty password to the confirmation screen, so it must never be `undefined` or trimmed.
 */
export function proofPayload(password: string): { password: string } {
    return { password };
}

/** The words of `PasswordProofDialog`, shared by every dialog that asks for the password. */
export const PROOF_COPY = {
    label: 'Passwort',
    placeholder: 'Passwort',
    hint: 'Kein Passwort für dieses Konto? Feld leer lassen und abschicken — die Bestätigung läuft dann über einen Passkey oder einen zugeschickten Link zum Setzen eines Passworts.',
    cancel: 'Abbrechen',
};

export const PROFILE_COPY = {
    title: 'Profil',
    card: 'Profil',
    lead: 'Name und E-Mail-Adresse Ihres Kontos.',
    changed: 'Geändert',
    name: 'Name',
    email: 'E-Mail-Adresse',
    emailHint: 'Dient zur Anmeldung und für Benachrichtigungen.',
    emailNote: 'Für eine neue Adresse fragen wir nach Ihrem Passwort.',
    gate: {
        title: 'Passwort wird abgefragt',
        body: 'Haben Sie es in den letzten 5 Minuten nicht eingegeben, öffnet sich die Passwortabfrage. Danach die neue Adresse bitte noch einmal eintragen. An die neue Adresse geht ein Bestätigungslink.',
    },
    unverified: 'Ihre E-Mail-Adresse ist nicht bestätigt.',
    resend: 'Bestätigungslink erneut senden',
    sent: {
        title: 'Bestätigungslink gesendet',
        body: 'Ein neuer Bestätigungslink wurde an Ihre E-Mail-Adresse gesendet.',
    },
    invalid: 'Bitte prüfen Sie die markierten Felder.',
};

export const DELETE_COPY = {
    card: 'Konto löschen',
    lead: 'Löscht Ihr Konto und alle zugehörigen Daten. Das kann nicht rückgängig gemacht werden.',
    row: 'Konto endgültig löschen',
    rowHint: 'Sie werden danach abgemeldet.',
    open: 'Konto löschen',
    title: 'Konto wirklich löschen?',
    description: 'Ihr Konto und alle zugehörigen Daten werden endgültig gelöscht. Geben Sie zur Bestätigung Ihr Passwort ein.',
    confirm: 'Konto löschen',
    refused: 'Nicht gelöscht',
};
