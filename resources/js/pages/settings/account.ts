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

/**
 * Whether the dialog puts the focus back in the password field: a request just finished while the
 * dialog is open and shows an error or a refusal. Keyed on the request ending, not on the message
 * changing, so the same wrong password twice refocuses twice.
 */
export function shouldRefocus(
    was: { busy: boolean },
    now: { busy: boolean; open: boolean; error?: string; refusal?: string | null },
): boolean {
    return was.busy && !now.busy && now.open && Boolean(now.error || now.refusal);
}

/** The id of the note under the email field; the input's `aria-describedby` names it. */
export const PROFILE_EMAIL_NOTE_ID = 'profile-email-note';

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
    // The server's own refusal text (ProfileController::destroy), shown before the user tries.
    lastSuperAdmin: 'Der letzte Super-Admin kann nicht gelöscht werden.',
};

/** The delete row: disabled, with the refusal as its hint, for the last super-admin. */
export function deleteRow(isLastSuperAdmin: boolean): { disabled: boolean; hint: string } {
    return isLastSuperAdmin
        ? { disabled: true, hint: DELETE_COPY.lastSuperAdmin }
        : { disabled: false, hint: DELETE_COPY.rowHint };
}

export type PasswordField = 'current_password' | 'password' | 'password_confirmation';

/**
 * Which password fields to empty after a failed save, and which to focus. A wrong current
 * password and a rejected new password each empty their own fields; with both, the current
 * password is the first to fix.
 */
export function passwordErrorPlan(errors: Partial<Record<string, string>>): { reset: PasswordField[]; focus: PasswordField | null } {
    const current = Boolean(errors.current_password);
    const next = Boolean(errors.password || errors.password_confirmation);
    const reset: PasswordField[] = [];

    if (current) {
        reset.push('current_password');
    }
    if (next) {
        reset.push('password', 'password_confirmation');
    }

    return { reset, focus: current ? 'current_password' : next ? 'password' : null };
}

export const PASSWORD_COPY = {
    title: 'Passwort',
    card: 'Passwort ändern',
    lead: 'Verwenden Sie ein langes, zufälliges Passwort.',
    current: 'Aktuelles Passwort',
    next: 'Neues Passwort',
    nextHint: 'Mindestens 8 Zeichen.',
    confirm: 'Passwort bestätigen',
    sessions: 'Andere Sitzungen werden abgemeldet. Zugriffstokens, API-Keys und Passkeys bleiben gültig.',
    save: 'Passwort speichern',
};

export const APPEARANCE_COPY = {
    title: 'Erscheinungsbild',
    card: 'Erscheinungsbild',
    lead: 'Gilt für diesen Browser. Wirkt sofort, ohne Speichern.',
};
