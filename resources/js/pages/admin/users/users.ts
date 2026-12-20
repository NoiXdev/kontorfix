/**
 * The words and the row menu of the Nutzer list (V71, V74, V75, V81, V83, V89). No brix value
 * import here: the page hands these to brix components, and the sentences stay testable on their own.
 */
import { roleLabel } from '@/lib/roles';
import type { RowMenuAction } from '@noix-dev/brix-vue';

export const INDEX_COPY = {
    title: 'Nutzer',
    add: 'Nutzer anlegen',
    columns: { name: 'Name', email: 'E-Mail', organization: 'Organisation', memberships: 'Weitere Organisationen', role: 'Rolle' },
    organizationFilter: 'Organisation',
    roleFilter: 'Rolle',
    allOrganizations: 'Alle Organisationen',
    allRoles: 'Alle Rollen',
    filterLabel: 'Nutzer filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name oder E-Mail suchen',
    reset: 'Zurücksetzen',
    empty: 'Noch keine Nutzer angelegt.',
    // Plan copy: the mockup shows no filtered-empty state; same sentence as the Kunden list.
    filteredEmpty: 'Keine Treffer für diese Filter.',
    superAdmin: 'Super-Admin',
    invitationPending: 'Einladung offen',
    menu: { edit: 'Bearbeiten', resendInvitation: 'Einladung erneut senden', activity: 'Aktivität ansehen', delete: 'Löschen' },
    rowRoleLabel: (name: string): string => `Rolle von ${name}`,
    chipText: (organization: string, role: string): string => `${organization} · ${roleLabel(role)}`,
    removeChipLabel: (organization: string, person: string): string => `${organization} bei ${person} entfernen`,
} as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function userCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Nutzer' : `${total} Nutzer`;
}

/** The refusal under a row's role select: the server's sentence, then the role that stayed. */
export function roleRefusal(message: string, keptRole: string): string {
    return `${message} Die Rolle bleibt „${roleLabel(keptRole)}“.`;
}

function joinList(items: string[]): string {
    if (items.length <= 1) {
        return items.join('');
    }
    return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
}

/** The delete question (V75): the name is the subject, the description names what goes with the account. */
export function deleteUserDialog(target: { name: string; email: string | null; organization: string | null; memberships: string[] }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    const organizations = [...(target.organization === null ? [] : [target.organization]), ...target.memberships];
    const lead = `${target.email ?? '—'} · ${target.organization ?? '—'}. `;
    const consequence =
        organizations.length > 0
            ? `Das Konto und sein Zugang zu ${joinList(organizations)} entfallen. Das lässt sich nicht rückgängig machen.`
            : 'Das Konto entfällt. Das lässt sich nicht rückgängig machen.';

    return {
        title: 'Nutzer wirklich löschen?',
        subject: target.name,
        description: lead + consequence,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a delete fails without a sentence from the server (plan copy). */
export const DELETE_USER_FAILED = 'Der Nutzer konnte nicht gelöscht werden.';

/** The row menu. „Einladung erneut senden“ is there only while the invitation is open (V83). */
export function rowActions(
    row: { invitation_pending: boolean },
    handlers: { editHref: string; activityHref: string; resendInvitation: () => void; remove: () => void },
): RowMenuAction[] {
    const menu = INDEX_COPY.menu;

    return [
        { label: menu.edit, href: handlers.editHref },
        ...(row.invitation_pending ? [{ label: menu.resendInvitation, handler: handlers.resendInvitation }] : []),
        { label: menu.activity, href: handlers.activityHref },
        { label: menu.delete, danger: true, handler: handlers.remove },
    ];
}

/** The words of the create and edit form (V74, V82). */
export const EMAIL_CONFIRM_HINT = 'Vor einer Änderung fragt die Konsole Ihr Passwort ab.';

export const FORM_COPY = {
    createTitle: 'Nutzer anlegen',
    editTitle: 'Nutzer bearbeiten',
    crumbs: { users: 'Nutzer', create: 'Anlegen' },
    name: 'Name',
    namePlaceholder: 'Vor- und Nachname',
    email: 'E-Mail',
    emailPlaceholder: 'name@kunde.de',
    emailHint: EMAIL_CONFIRM_HINT,
    organizationCreate: 'Organisation',
    organizationEdit: 'Heim-Organisation',
    organizationPlaceholder: 'Bitte wählen',
    role: 'Rolle',
    roleHint: 'Rolle innerhalb der Heim-Organisation.',
    superAdmin: 'Super-Admin',
    superAdminHint: 'Voller Zugriff auf alle Organisationen und die Instanz-Verwaltung.',
    access: 'Zugang',
    invite: 'Einladung per E-Mail senden',
    // Moved unchanged from the old form.
    inviteHint: 'Der Nutzer bekommt eine E-Mail mit einem Link, um sein Passwort selbst zu setzen.',
    // The edit page's always-available action; the list's row menu still shows it only while the invitation is open (V83).
    resendInvitation: 'Einladung erneut senden',
    resendInvitationHint: 'Schickt einen neuen Link, mit dem die Person ihr Passwort setzt.',
    setPassword: 'Passwort direkt setzen',
    password: 'Passwort',
    cancel: 'Abbrechen',
    create: 'Anlegen',
    save: 'Speichern',
} as const;

/** The memberships card under the edit form (V80, V81, V82): its changes apply at once. */
export const MEMBERSHIPS_COPY = {
    title: 'Weitere Organisationen',
    lead: 'Zusätzlicher Zugriff mit eigener Rolle je Organisation. Änderungen hier gelten sofort, ohne „Speichern“.',
    columns: { organization: 'Organisation', role: 'Rolle' },
    organization: 'Organisation',
    role: 'Rolle',
    organizationPlaceholder: 'Organisation hinzufügen …',
    add: 'Hinzufügen',
    empty: 'Keine weiteren.',
    membershipRoleLabel: (organization: string): string => `Rolle bei ${organization}`,
    removeMembershipLabel: (organization: string): string => `${organization} entfernen`,
} as const;

/** The organizations a user can still be added to: not the saved home organization, not one already held. */
export function assignableOrgs<T extends { id: string }>(orgs: T[], homeOrgId: string | null, memberships: { id: string }[]): T[] {
    const taken = new Set<string | null>([homeOrgId, ...memberships.map((m) => m.id)]);

    return orgs.filter((org) => !taken.has(org.id));
}

/**
 * The create form's access radio: switching to „Einladen“ empties a typed password, so it cannot
 * travel unseen once the field is gone. Returns the mode the radio now holds.
 */
export function accessModeChange(next: string, form: { password?: string }): 'invite' | 'password' {
    if (next === 'invite') {
        form.password = '';
    }

    return next === 'invite' ? 'invite' : 'password';
}

/** What „Anlegen“ posts: an invited user has no password. */
export function createPayload<T extends { password?: string }>(data: T, accessMode: 'invite' | 'password'): T | Omit<T, 'password'> {
    if (accessMode === 'invite') {
        const rest = { ...data };
        delete rest.password;

        return rest;
    }

    return data;
}
