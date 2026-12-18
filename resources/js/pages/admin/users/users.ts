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
    menuLabel: (name: string): string => `Aktionen für ${name}`,
    rowRoleLabel: (name: string): string => `Rolle von ${name}`,
    chipText: (organization: string, role: string): string => `${organization} · ${roleLabel(role)}`,
    removeChipLabel: (organization: string, person: string): string => `${organization} bei ${person} entfernen`,
} as const;

export function chipText(organization: string, role: string): string {
    return INDEX_COPY.chipText(organization, role);
}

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
