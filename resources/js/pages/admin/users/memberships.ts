import { roleLabel } from '@/lib/roles';

/**
 * The detach question both sides of a membership ask (V75): the customer page's „Mitglieder“ tab
 * and the user page's organizations. It names the person and says what happens to their personal
 * tokens: a removed membership revokes the ones left without an entitlement.
 */
export function revokeAccessDialog(target: { person: string; email: string | null; role: string; organization: string }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    return {
        title: 'Zugriff entziehen?',
        subject: target.person,
        description: `${target.email ?? '—'} · ${roleLabel(target.role)}. ${target.person} verliert den Zugriff auf die Registries von ${target.organization}. Persönliche Tokens, die danach keine Berechtigung mehr haben, werden sofort widerrufen.`,
        confirmLabel: 'Zugriff entziehen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a detach fails without a sentence from the server (plan copy). */
export const REVOKE_ACCESS_FAILED = 'Der Zugriff konnte nicht entzogen werden.';

/** The toast when an in-place role change fails without a sentence from the server (plan copy). */
export const ROLE_CHANGE_FAILED = 'Die Rolle konnte nicht geändert werden.';

/** A person in a picker: the name, with the e-mail in brackets when there is one. */
export function userOptionLabel(user: { name: string; email: string | null }): string {
    return user.email ? `${user.name} (${user.email})` : user.name;
}
