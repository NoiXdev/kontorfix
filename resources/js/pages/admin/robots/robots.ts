/**
 * The words of the Robots page (V72, V74, V75, V84): the list, the create card, a robot's key
 * list, the key-issue dialog, the one-time key reveal and the revoke and delete questions, plus the
 * key dialog's draft in `sessionStorage`, which carries the typed name across the password check.
 * No brix import here: the page hands these to brix components, and the sentences stay testable.
 */
import { formatDay } from '@/lib/dates';
import { permissionLabel, roleLabel } from '@/lib/roles';

export type KeyPermission = 'read' | 'write';

/** One key of a robot, as the index sends it (Task 3). */
export interface RobotKey {
    id: string;
    name: string;
    permission: string;
    // `YYYY-MM-DD` days; the last use is a full timestamp.
    created_at: string | null;
    expires_at: string | null;
    last_used_at_iso: string | null;
    revoked_at: string | null;
    status: 'active' | 'expired' | 'revoked';
}

export interface RobotRow {
    id: string;
    name: string;
    role: string;
    is_super_admin: boolean;
    organization: string | null;
    organization_id: string | null;
    keys_count: number;
    active_keys_count: number;
    keys: RobotKey[];
}

export const INDEX_COPY = {
    title: 'Robots',
    lead: 'Maschinen-/Service-Accounts für die REST-API. Sie melden sich nur per API-Key an.',
    add: 'Robot anlegen',
    columns: { name: 'Name', role: 'Rolle', scope: 'Scope', organization: 'Organisation', keys: 'Keys' },
    roleFilter: 'Rolle',
    organizationFilter: 'Organisation',
    allRoles: 'Alle Rollen',
    allOrganizations: 'Alle Organisationen',
    filterLabel: 'Robots filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name suchen',
    reset: 'Zurücksetzen',
    global: 'Global',
    organization: 'Organisation',
    activeKeys: (n: number): string => `${n} aktiv`,
    noKeys: 'keine',
    issueKey: 'Key ausstellen',
    /** The issue button's sr-only suffix after the visible text, so each row's button names its robot. */
    issueKeyFor: (name: string): string => ` für ${name}`,
    empty: 'Noch keine Robots angelegt.',
    // Plan copy: the mockup shows no filtered-empty state; same sentence as the other lists.
    filteredEmpty: 'Keine Treffer für diese Filter.',
    keysToggleLabel: (name: string): string => `API-Keys von ${name}`,
    deleteLabel: (name: string): string => `Robot ${name} löschen`,
} as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function robotCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Robot' : `${total} Robots`;
}

export const CREATE_COPY = {
    name: 'Name',
    namePlaceholder: 'CI-Runner',
    organization: 'Organisation',
    organizationPlaceholder: 'Bitte wählen',
    role: 'Rolle',
    global: 'Global (Super-Admin)',
    globalHint: 'Statt auf die gewählte Organisation begrenzt, erhält der Robot vollen Zugriff auf alle Organisationen und die Instanz-Verwaltung.',
    submit: 'Robot anlegen',
} as const;

export const KEYS_COPY = {
    columns: { name: 'Key-Name', permission: 'Recht', created: 'Erstellt', expires: 'Läuft ab', lastUsed: 'Zuletzt genutzt' },
    revoke: 'Widerrufen',
    revokedOn: (day: string): string => `widerrufen am ${formatDay(day)}`,
    expired: 'abgelaufen',
    never: 'nie',
    revokeKeyLabel: (name: string): string => `Key ${name} widerrufen`,
} as const;

export const KEY_DIALOG = {
    title: (robot: string): string => `API-Key für ${robot} ausstellen`,
    name: 'Key-Name',
    namePlaceholder: 'deploy-key',
    permission: 'Recht',
    permissionOptions: [
        { value: 'read', label: 'Lesen' },
        { value: 'write', label: 'Schreiben' },
    ] as const satisfies readonly { value: KeyPermission; label: string }[],
    cancel: 'Abbrechen',
    submit: 'Key erstellen',
} as const;

/**
 * The dialog's expiry line: the key runs out `days` after the server's `today` (`YYYY-MM-DD`), the
 * instance's ceiling. No ceiling (`0`), no line. The day is counted in UTC like `expiresAtFor`, so
 * neither the browser's clock nor its time zone moves it.
 */
export function keyExpiryNote(days: number, today: string): string | null {
    if (days <= 0) {
        return null;
    }
    const [year, month, date] = today.split('-').map(Number);
    const end = new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);

    return `Der Key läuft nach ${days} Tagen ab, am ${formatDay(end)}. Das ist die Höchstdauer dieser Instanz.`;
}

export const REVEAL_COPY = {
    title: (owner: string): string => `Neuer API-Key für ${owner} erstellt`,
    note: 'Dieser Key wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.',
    copy: 'Key kopieren',
    /** The reveal's expiry line; a key without an expiry gets none. */
    expiryDetail: (day: string | null, days: number): string | null =>
        day === null ? null : `Läuft am ${formatDay(day)} ab. Diese Instanz erlaubt Keys höchstens ${days} Tage.`,
    dismiss: 'Ich habe den Key gespeichert',
} as const;

interface DialogWords {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
}

/** The revoke question (V72): the key is the subject; robot, right and last use open the description. */
export function revokeKeyDialog(target: { key: string; robot: string; permission: string; lastUsed: string | null }): DialogWords {
    const used = target.lastUsed !== null ? `zuletzt ${target.lastUsed}` : 'nie genutzt';

    return {
        title: 'API-Key wirklich widerrufen?',
        subject: target.key,
        description: `${target.robot} · ${permissionLabel(target.permission)} · ${used}. Er funktioniert danach sofort nicht mehr. Der Key bleibt als „widerrufen“ in der Liste.`,
        confirmLabel: 'Widerrufen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a revoke fails (plan copy). */
export const REVOKE_KEY_FAILED = 'Der API-Key konnte nicht widerrufen werden.';

function activeKeysSentence(n: number): string {
    if (n === 0) {
        // Plan copy: the mockup shows only the plural.
        return 'Er hat keine aktiven API-Keys.';
    }
    if (n === 1) {
        // Plan copy: the mockup shows only the plural.
        return 'Sein aktiver API-Key funktioniert danach nicht mehr. Abläufe, die ihn nutzen, schlagen fehl.';
    }
    return `Seine ${n} aktiven API-Keys funktionieren danach nicht mehr. Abläufe, die sie nutzen, schlagen fehl.`;
}

/** The delete question (V75): the robot is the subject; role, organization and its live keys follow. */
export function deleteRobotDialog(target: { name: string; role: string; organization: string | null; activeKeys: number }): DialogWords {
    return {
        title: 'Robot wirklich löschen?',
        subject: target.name,
        description: `${roleLabel(target.role)} · ${target.organization ?? '—'}. ${activeKeysSentence(target.activeKeys)}`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a delete fails (plan copy). */
export const DELETE_ROBOT_FAILED = 'Der Robot konnte nicht gelöscht werden.';

// --- The key dialog's draft: survives the password check, which leaves the page (V84) ---

export interface KeyDraft {
    name: string;
    permission: KeyPermission;
}

export function keyDraftKey(robotId: string): string {
    return `kontorfix.robot-key-draft.${robotId}`;
}

/**
 * The typed name and right for this robot, or `null` when there is none, it does not parse or the
 * storage cannot be read.
 */
export function readKeyDraft(storage: Storage, robotId: string): KeyDraft | null {
    try {
        const raw = storage.getItem(keyDraftKey(robotId));
        if (raw === null) {
            return null;
        }
        const draft: unknown = JSON.parse(raw);
        if (
            typeof draft === 'object' &&
            draft !== null &&
            typeof (draft as KeyDraft).name === 'string' &&
            ((draft as KeyDraft).permission === 'read' || (draft as KeyDraft).permission === 'write')
        ) {
            return { name: (draft as KeyDraft).name, permission: (draft as KeyDraft).permission };
        }
        return null;
    } catch {
        return null;
    }
}

/** Blocked storage or a full quota only loses the draft; typing goes on. */
export function writeKeyDraft(storage: Storage, robotId: string, draft: KeyDraft): void {
    try {
        storage.setItem(keyDraftKey(robotId), JSON.stringify({ name: draft.name, permission: draft.permission }));
    } catch {
        // No draft, then.
    }
}

export function clearKeyDraft(storage: Storage, robotId: string): void {
    try {
        storage.removeItem(keyDraftKey(robotId));
    } catch {
        // Nothing could have been stored either.
    }
}
