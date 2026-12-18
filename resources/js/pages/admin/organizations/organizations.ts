/**
 * The words of the Kunden list, its create dialog and its delete dialog (V74, V75, V89), and of the
 * customer page's header, tabs, Einstellungen, Lizenzen, Registries and Tokens tabs (V73, V75-V79). No brix import here: the
 * page hands these to brix components, and the sentences stay testable on their own.
 */
import { formatDay } from '@/lib/dates';
import { OCI_AUTO_CREATE_LABEL } from '@/pages/admin/ociAutoCreate';

export const INDEX_COPY = {
    title: 'Kunden',
    add: 'Kunde anlegen',
    columns: { name: 'Name', slug: 'Slug', type: 'Typ', groups: 'Registries', users: 'Nutzer' },
    filterLabel: 'Kunden filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Name oder Slug suchen',
    typeFilter: 'Typ',
    allTypes: 'Alle Typen',
    reset: 'Zurücksetzen',
    empty: 'Noch keine Kunden angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    deleteLabel: (name: string): string => `Kunde ${name} löschen`,
} as const;

/**
 * Why the delete button is off: what the row still has, from its own counts ("Erst 2 Registries und
 * 3 Nutzer entfernen."). The operator is never deletable, whatever it holds.
 */
export function deleteLockedReason(row: { groups_count: number; users_count: number; robots_count: number; is_operator: boolean }): string {
    if (row.is_operator) {
        return 'Der Betreiber lässt sich nicht löschen.';
    }

    const parts: string[] = [];
    if (row.groups_count > 0) {
        parts.push(`${row.groups_count} ${row.groups_count === 1 ? 'Registry' : 'Registries'}`);
    }
    if (row.users_count > 0) {
        parts.push(`${row.users_count} Nutzer`);
    }
    if (row.robots_count > 0) {
        parts.push(`${row.robots_count} ${row.robots_count === 1 ? 'Robot' : 'Robots'}`);
    }

    const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}` : parts.join('');

    // Nothing counted: the server still refuses for packages, which the list does not count.
    return list === '' ? 'Erst die Pakete des Kunden entfernen.' : `Erst ${list} entfernen.`;
}

/**
 * The name of the focusable wrapper around a disabled action: it is the tooltip's trigger, so a
 * keyboard user who lands on it hears the action and why it is off.
 */
export function lockedActionLabel(action: string, reason: string): string {
    return `${action}: ${reason}`;
}

export const TYPE_LABELS = { operator: 'Betreiber', customer: 'Kunde' } as const;

/** The count above the table: all of them, or how many of them match the filters. */
export function customerCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Kunde' : `${total} Kunden`;
}

/**
 * Whether the delete button is on. The server decides in the end (it also counts packages, which
 * the list does not); this only spares the operator the obvious refusals.
 */
export function canDelete(row: { is_operator: boolean; users_count: number; robots_count: number; groups_count: number }): boolean {
    return !row.is_operator && row.users_count === 0 && row.robots_count === 0 && row.groups_count === 0;
}

/**
 * The delete question (V75): the name is the subject, the slug opens the description, which does
 * not break lines.
 */
export function deleteOrganizationDialog(target: { name: string; slug: string }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    return {
        title: 'Kunde wirklich löschen?',
        subject: target.name,
        description: `${target.slug}. Löschen geht nur, solange der Kunde keine Registries, Nutzer, Robots und Pakete hat. Es lässt sich nicht rückgängig machen.`,
        confirmLabel: 'Löschen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a delete fails without a sentence from the server (plan copy). */
export const DELETE_ORGANIZATION_FAILED = 'Der Kunde konnte nicht gelöscht werden.';

export const CREATE_COPY = {
    title: 'Kunde anlegen',
    name: 'Name',
    namePlaceholder: 'Kadenz GmbH',
    slug: 'Slug',
    slugPlaceholder: 'kadenz',
    cancel: 'Abbrechen',
    create: 'Anlegen',
} as const;

// --- The customer page: header and tabs (V73, V78) ---

/** The customer page's tabs, in the URL as `?tab=`. The first is the fallback and writes no query. */
export const ORG_TABS = ['einstellungen', 'lizenzen', 'registries', 'mitglieder', 'tokens'] as const;
export type OrgTab = (typeof ORG_TABS)[number];

export const TAB_LABELS = {
    einstellungen: 'Einstellungen',
    lizenzen: 'Lizenzen',
    registries: 'Registries',
    mitglieder: 'Mitglieder',
    tokens: 'Tokens',
} satisfies Record<OrgTab, string>;

export const HEADER_COPY = {
    openPortal: 'Kundenportal öffnen',
    activity: 'Aktivität ansehen',
    tabsLabel: 'Kundenbereiche',
} as const;

// --- Slug consequences (V76) ---

/** The template with the organization slug filled in; the registry segment stays open as „…“. */
export function substitute(template: string, slug: string): string {
    return template.replace('{organization}', slug === '' ? '…' : slug).replace('{registry}', '…');
}

/** What a slug change does to the registries (0 and 1 are plan copy). */
export function registryImpact(count: number): string {
    if (count === 0) {
        return 'Dieser Kunde besitzt aktuell keine Registries.';
    }
    if (count === 1) {
        return 'Die 1 Registry ändert dadurch ihre Adresse.';
    }
    return `Alle ${count} Registries ändern dadurch ihre Adresse.`;
}

export interface SlugChange {
    registryBefore: string;
    registryAfter: string;
    portalBefore: string;
    portalAfter: string;
    impact: string;
    /** The sentences under the slug field. */
    inline: string[];
    /** The sentences of the „Slug ändern?“ dialog. */
    dialog: string[];
}

/** The live consequence of a slug change: the same sentence blocks feed the field and the dialog. */
export function slugChange(input: {
    before: string;
    after: string;
    registryUrlTemplate: string;
    portalPathTemplate: string;
    registriesCount: number;
    hasCustomDomain: boolean;
}): SlugChange {
    const registryBefore = substitute(input.registryUrlTemplate, input.before);
    const registryAfter = substitute(input.registryUrlTemplate, input.after);
    const portalBefore = substitute(input.portalPathTemplate, input.before);
    const portalAfter = substitute(input.portalPathTemplate, input.after);
    const impact = registryImpact(input.registriesCount);

    const inline = [`${registryBefore} wird zu ${registryAfter}. ${impact}`];
    if (input.hasCustomDomain) {
        inline.push('Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar, nur ihre /r/-Adresse ändert sich mit.');
    }
    inline.push(
        'Bestehende Client-Konfigurationen, die auf die alten Adressen zeigen, funktionieren erst wieder, wenn sie umgestellt sind.',
        `Auch die Portal-Adresse ändert sich, von ${portalBefore} auf ${portalAfter}. Gespeicherte Links müssen ebenfalls ersetzt werden.`,
        'Weiterleitungen gibt es in keinem der beiden Fälle. Nur die alten einsegmentigen /r/-Adressen ohne Organisation folgen der Umbenennung weiterhin.',
    );

    return {
        registryBefore,
        registryAfter,
        portalBefore,
        portalAfter,
        impact,
        inline,
        dialog: [
            impact + (input.hasCustomDomain ? ' Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar.' : ''),
            'Client-Konfigurationen (composer.json, .npmrc, pip.conf, CI-Variablen) und gespeicherte Portal-Links funktionieren erst wieder, wenn sie umgestellt sind. Weiterleitungen gibt es nicht. Nur die alten einsegmentigen /r/-Adressen folgen weiterhin.',
        ],
    };
}

/** Cuts a sentence at the given paths so the page can draw them in `<code>`. Longer paths win. */
export function splitPaths(text: string, paths: readonly string[]): { text: string; code: boolean }[] {
    const sorted = [...new Set(paths)].filter((path) => path !== '').sort((a, b) => b.length - a.length);
    if (sorted.length === 0) {
        return [{ text, code: false }];
    }

    const escaped = sorted.map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const parts = text.split(new RegExp(`(${escaped.join('|')})`)).filter((part) => part !== '');

    return parts.map((part) => ({ text: part, code: sorted.includes(part) }));
}

export const SLUG_DIALOG = {
    title: 'Slug ändern?',
    registryAddress: 'Registry-Adresse',
    portalAddress: 'Portal-Adresse',
    before: 'Bisher',
    after: 'Neu',
    cancel: 'Abbrechen',
    confirm: 'Slug ändern',
} as const;

/** Under the slug field while it is unchanged (plan copy, V89). */
export const SLUG_UNCHANGED_HINT =
    'Der Slug ist der oberste Namensraum aller Registries dieses Kunden. Eine Änderung wird vor dem Speichern noch einmal bestätigt.';

// --- Einstellungen tab (V73, V77) ---

export const CADENCE_HINT = {
    before: 'Wie oft eine Sammel-Mail über neue Hintergrund-Fehlschläge rausgeht. „Aus“ stoppt jede Mail, unabhängig davon, wie viele ',
    link: 'Empfänger',
    after: ' eingetragen sind.',
} as const;

export const SETTINGS_COPY = {
    sections: {
        address: 'Name und Adresse',
        notification: 'Benachrichtigung und Portal',
        autoCreate: OCI_AUTO_CREATE_LABEL,
        registryTypes: 'Registry-Typen',
    },
    name: 'Name',
    slug: 'Slug',
    cadence: 'Ausfall-Digest',
    cadenceOptions: [
        { value: 'hourly', label: 'Stündlich' },
        { value: 'daily', label: 'Täglich' },
        { value: 'off', label: 'Aus' },
    ],
    portal: 'Kundenportal',
    autoCreateOptions: [
        { value: 'inherit', label: 'Erben' },
        { value: 'on', label: 'An' },
        { value: 'off', label: 'Aus' },
    ],
} as const;

/** The three-state auto-create setting as the radio group's string value. */
export type AutoCreateChoice = 'inherit' | 'on' | 'off';

export function autoCreateToChoice(value: boolean | null): AutoCreateChoice {
    return value === null ? 'inherit' : value ? 'on' : 'off';
}

/** Back to the wire value: „Erben“ stays a real `null`. */
export function choiceToAutoCreate(choice: string): boolean | null {
    return choice === 'on' ? true : choice === 'off' ? false : null;
}

export function portalHint(path: string): string {
    return `Aus: ${path} antwortet mit 404. Die Registries liefern weiter aus, Builds sind nicht betroffen.`;
}

/** The auto-create sentence, cut around the mono `docker push`. */
export function autoCreateHint(globalOn: boolean, effectiveOn: boolean): { before: string; code: string; after: string } {
    const state = (on: boolean) => (on ? 'an' : 'aus');

    return {
        before: 'Ob ein ',
        code: 'docker push',
        after: ` auf einen unbekannten Namen das Repository anlegt. „Erben“ übernimmt die Systemeinstellung (aktuell: ${state(globalOn)}). Ein Kunde kann nur einschränken: Ist es instanzweit aus, bleibt „An“ hier wirkungslos. Aktuell gilt hier: ${state(effectiveOn)}.`,
    };
}

/** The SaveBar's error when the server refused fields (plan copy). */
export const SETTINGS_INVALID = 'Bitte prüfen Sie die markierten Felder.';

export interface SettingsFormData {
    name: string;
    slug: string;
    notification_cadence: string;
    portal_enabled: boolean;
    oci_auto_create_repositories: boolean | null;
    enabled_registry_types: string[];
}

/** The checked set equals another, whatever the order. */
function sameTypes(a: readonly string[], b: readonly string[]): boolean {
    return a.length === b.length && a.every((type) => b.includes(type));
}

/**
 * Every field travels on each save; `null` stays `null` (inherit). `enabled_registry_types` goes only
 * when the boxes differ from where they started: absent means untouched on the server, so a save of
 * the name cannot rewrite a stored restriction the instance ceiling has since narrowed.
 */
export function settingsPayload(
    form: SettingsFormData,
    initialTypes: readonly string[],
): Omit<SettingsFormData, 'enabled_registry_types'> & { enabled_registry_types?: string[] } {
    const payload = {
        name: form.name,
        slug: form.slug,
        notification_cadence: form.notification_cadence,
        portal_enabled: form.portal_enabled,
        oci_auto_create_repositories: form.oci_auto_create_repositories,
    };

    return sameTypes(form.enabled_registry_types, initialTypes) ? payload : { ...payload, enabled_registry_types: [...form.enabled_registry_types] };
}

/**
 * The state the badge names. While the boxes are untouched the server's `overridden` decides what
 * „all checked“ means (a stored list that the ceiling has outgrown looks like everything is on);
 * once touched, the live reading applies.
 */
export function shownTypesState(live: RegistryTypesState, touched: boolean, overridden: boolean): RegistryTypesState {
    return !touched && overridden && live === 'inherits' ? 'restricted' : live;
}

export type RegistryTypesState = 'inherits' | 'restricted' | 'none' | 'empty-ceiling';

/**
 * Live from the checkboxes, as the server's rule reads them: every allowed type checked stores
 * `null` (inherits, also later types), none checked serves nothing, anything between restricts.
 */
export function registryTypesState(checked: readonly string[], global: readonly string[]): RegistryTypesState {
    if (global.length === 0) {
        return 'empty-ceiling';
    }
    const inside = global.filter((type) => checked.includes(type)).length;
    if (inside === 0) {
        return 'none';
    }
    return inside === global.length ? 'inherits' : 'restricted';
}

export const REGISTRY_TYPES_COPY = {
    groupLabel: 'Erlaubte Registry-Typen',
    inherits: 'erbt die Instanz-Vorgabe',
    inheritsHint: 'Alle instanzweit erlaubten Typen sind an, auch Typen, die später dazukommen.',
    restricted: 'eingeschränkt',
    restrictedHint: (checked: number, allowed: number): string =>
        `${checked} von ${allowed} erlaubten Typen. Neue Typen der Instanz kommen hier nicht automatisch dazu.`,
    none: 'Kein Typ gewählt. Die Registries dieses Kunden liefern dann gar nichts mehr aus.',
    emptyCeiling: 'Instanzweit sind aktuell keine Registry-Typen aktiviert.',
    hint: 'Nur innerhalb der instanzweit erlaubten Typen. Abgewählte Typen liefern für die Registries dieses Kunden kein Protokoll aus.',
} as const;

// --- Lizenzen tab (V75, V79) ---

export const LICENCES_COPY = {
    title: 'Lizenzierte Pakete',
    add: 'Paket lizenzieren',
    lead: 'Eine Lizenz wird über die kundenweite Quelle ausgeliefert und ist zugleich die Obergrenze für jede Registry dieses Kunden. Läuft sie ab, liefert auch keine Registry dieses Paket mehr. Eine Lizenz zu entfernen hebt dagegen nur die Obergrenze auf.',
    columns: { package: 'Paket', window: 'Versionsfenster', until: 'Verfügbar bis' },
    expired: 'abgelaufen',
    unlimited: 'unbegrenzt',
    empty: 'Keine lizenzierten Pakete.',
    picker: 'Paket',
} as const;

/** Why „Paket lizenzieren“ is off. */
export const NOTHING_LICENSABLE = 'Keine weiteren teilbaren Pakete.';

export const editLicenceLabel = (pkg: string): string => `Lizenz für ${pkg} bearbeiten`;
export const removeLicenceLabel = (pkg: string): string => `Lizenz für ${pkg} entfernen`;

/** `min bis max`, an open end as an en dash. */
export function versionWindow(min: string | null, max: string | null): string {
    return `${min ?? '–'} bis ${max ?? '–'}`;
}

/** The licence editor's title (V79): the edit title names its package. */
export function licenceDialogTitle(mode: 'create' | 'edit', pkg: string): string {
    return mode === 'create' ? 'Paket lizenzieren' : `Lizenz bearbeiten: ${pkg}`;
}

/** The remove question (V75): the package is the subject, the licence's facts open the description. */
export function removeLicenceDialog(target: { pkg: string; organization: string; min: string | null; max: string | null; until: string | null }): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    const until = target.until ? `bis ${formatDay(target.until)}` : 'unbegrenzt';

    return {
        title: 'Lizenz wirklich entfernen?',
        subject: target.pkg,
        description: `${target.organization} · ${versionWindow(target.min, target.max)} · ${until}. Anders als ein Ablaufdatum entfernt dies nur die kundenweite Obergrenze. Bestehende Registry-Freigaben dieses Kunden bleiben unverändert bestehen.`,
        confirmLabel: 'Entfernen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when a removal fails without a sentence from the server (plan copy). */
export const REMOVE_LICENCE_FAILED = 'Die Lizenz konnte nicht entfernt werden.';

// --- Registries and Tokens tabs (V78) ---

export const REGISTRIES_COPY = {
    columns: { name: 'Name', url: 'URL', packages: 'Pakete', domains: 'Domains' },
    empty: 'Keine Registries.',
    copyLabel: (name: string): string => `Adresse von ${name} kopieren`,
} as const;

export const TOKENS_COPY = {
    columns: { name: 'Name', ability: 'Berechtigung', registry: 'Registry' },
    empty: 'Keine Tokens.',
    openList: 'In der Token-Liste öffnen',
} as const;

// --- The Mitglieder tab (V74, V78, V80, V81) ---

/** The lead under „Nutzer“: `link` is drawn as a link to the users list. */
export const HOME_USERS_LEAD = {
    before: 'Menschen, deren Heim-Organisation dieser Kunde ist. Neue legen Sie unter ',
    link: 'Nutzer',
    after: ' an.',
} as const;

export const MEMBERS_COPY = {
    homeTitle: 'Nutzer',
    columns: { name: 'Name', email: 'E-Mail', role: 'Rolle' },
    superAdmin: 'Super-Admin',
    homeEmpty: 'Keine Nutzer.',
    title: 'Weitere Mitglieder',
    lead: 'Nutzer anderer Organisationen, die zusätzlich Zugriff auf die Registries dieses Kunden haben.',
    user: 'Nutzer',
    role: 'Rolle',
    userPlaceholder: 'Nutzer suchen…',
    add: 'Hinzufügen',
    empty: 'Keine weiteren Mitglieder.',
    memberRoleLabel: (name: string): string => `Rolle von ${name}`,
    detachLabel: (name: string): string => `Zugriff von ${name} entziehen`,
} as const;

// --- Rows the customer page's Lizenzen, Registries and Tokens tabs draw ---

/**
 * One org-wide licence this customer holds, as `OrganizationController::show()` sends it. `expired`
 * is computed server-side, the same way the package page computes it, so the two never compare
 * `available_until` against „now“ differently.
 */
export interface LicenceRow {
    package_id: string;
    package_name: string;
    package_type: string;
    version_min: string | null;
    version_max: string | null;
    available_until: string | null;
    expired: boolean;
}

/** A package the „Paket lizenzieren“ picker may offer: shared, non-Docker, not yet licensed. */
export interface LicensablePackage {
    id: string;
    name: string;
    type: string;
}

export interface RegistryRow {
    id: string;
    name: string;
    slug: string;
    // Supplied by App\Services\Registry\RegistryUrl: the /r/{org}/{registry} address.
    url_path: string;
    packages_count: number;
    domains: string[];
}

export interface TokenRow {
    id: string;
    name: string;
    ability: string;
    group: string | null;
}
