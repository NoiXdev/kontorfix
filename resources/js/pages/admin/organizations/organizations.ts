/**
 * The words of the Kunden list, its create dialog and its delete dialog (V74, V75, V89), and of the
 * customer page's header, tabs and Einstellungen tab (V73, V76, V77, V78). No brix import here: the
 * page hands these to brix components, and the sentences stay testable on their own.
 */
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

/** Why the delete button is off while a customer still has registries or users. */
export const DELETE_LOCKED = 'Erst Registries und Nutzer entfernen.';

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
export function canDelete(row: { is_operator: boolean; users_count: number; groups_count: number }): boolean {
    return !row.is_operator && row.users_count === 0 && row.groups_count === 0;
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
        description: `${target.slug}. Löschen geht nur, solange der Kunde keine Registries, Nutzer und Pakete hat. Es lässt sich nicht rückgängig machen.`,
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
