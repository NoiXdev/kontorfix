/**
 * The „Allgemein“ page (`admin/system/Index.vue`, W2, W3, V103–V107): its copy, the form it edits,
 * what a save sends, which cards changed and which changes ask before they are sent.
 *
 * The copy of the five cards moved here unchanged from the page; the page names (V103), the change
 * marker, the registry-type words, the further-settings links and the dialog are new. A sentence left
 * inside a `.vue` file is one nothing verifies, which is why it lives here.
 *
 * `SystemController@update` quotes the row labels (`registration`, `typesLabel`, and those of
 * `ociAutoCreate.ts`) in its validation attributes. Change a label here, change it there.
 */

import { ADMIN_SETTINGS_COPY } from '@/lib/adminSettingsCopy';

/**
 * The select's value for „Keine Vorgabe — alles behalten“. The column is nullable, but the select
 * drops an option whose value is `''`, so the form holds this and the payload sends `null`.
 */
export const NO_POLICY = 'none';

/** The `settings` prop of `admin/system/Index`, from `SystemController@show`. */
export interface SystemSettings {
    registration_enabled: boolean;
    enabled_registry_types: string[];
    shared_package_role: string;
    oci_auto_create_repositories: boolean;
    retention_policy_id: string | null;
    oci_blob_grace_hours: number;
}

export type SystemForm = {
    registration_enabled: boolean;
    enabled_registry_types: string[];
    oci_auto_create_repositories: boolean;
    retention_policy_id: string;
    oci_blob_grace_hours: number | string;
    shared_package_role: string;
};

/** The five cards, in page order. */
export type SystemSection = 'access' | 'types' | 'oci' | 'retention' | 'sharing';

export function toSystemForm(settings: SystemSettings): SystemForm {
    return {
        registration_enabled: settings.registration_enabled,
        enabled_registry_types: [...settings.enabled_registry_types],
        oci_auto_create_repositories: settings.oci_auto_create_repositories,
        retention_policy_id: settings.retention_policy_id ?? NO_POLICY,
        oci_blob_grace_hours: settings.oci_blob_grace_hours,
        shared_package_role: settings.shared_package_role,
    };
}

/**
 * Every field of the form, as `PUT admin.system.update` takes it. A cleared grace field becomes `0`,
 * which the server refuses with its own message (min 1), as before.
 */
export function systemPayload(form: SystemForm) {
    return {
        registration_enabled: form.registration_enabled,
        enabled_registry_types: [...new Set(form.enabled_registry_types)],
        shared_package_role: form.shared_package_role,
        oci_auto_create_repositories: form.oci_auto_create_repositories,
        retention_policy_id: form.retention_policy_id === NO_POLICY ? null : form.retention_policy_id,
        oci_blob_grace_hours: Number(form.oci_blob_grace_hours),
    };
}

function sameSet(a: string[], b: string[]): boolean {
    const left = new Set(a);
    const right = new Set(b);

    return left.size === right.size && [...left].every((entry) => right.has(entry));
}

/**
 * The cards whose values differ from `initial`, in page order. The types compare as sets (ticking
 * changes their order) and the grace hours as numbers (the field may hold `'24'`).
 */
export function changedSections(initial: SystemForm, current: SystemForm): SystemSection[] {
    const changed: Record<SystemSection, boolean> = {
        access: initial.registration_enabled !== current.registration_enabled,
        types: !sameSet(initial.enabled_registry_types, current.enabled_registry_types),
        oci: initial.oci_auto_create_repositories !== current.oci_auto_create_repositories,
        retention:
            initial.retention_policy_id !== current.retention_policy_id ||
            Number(initial.oci_blob_grace_hours) !== Number(current.oci_blob_grace_hours),
        sharing: initial.shared_package_role !== current.shared_package_role,
    };

    return (Object.keys(changed) as SystemSection[]).filter((section) => changed[section]);
}

/** The types ticked in `initial` that `current` no longer ticks, in their initial order. */
export function turnedOffTypes(initial: string[], current: string[]): string[] {
    return initial.filter((type) => !current.includes(type));
}

/** Whether the share role leaves `super_admin`, so people besides the super admins may share. */
export function roleWidened(initial: string, current: string): boolean {
    return initial === 'super_admin' && current !== 'super_admin';
}

/**
 * The sentences the risk check asks about before a save (W2): one per turned-off type, then the
 * widened role. Every other change is sent without asking, so an empty list means "just save".
 */
export function riskyChanges(initial: SystemForm, current: SystemForm, typeLabel: (type: string) => string): string[] {
    const sentences = turnedOffTypes(initial.enabled_registry_types, current.enabled_registry_types).map((type) =>
        SYSTEM_COPY.dialog.typeOff(typeLabel(type)),
    );
    if (roleWidened(initial.shared_package_role, current.shared_package_role)) {
        sentences.push(SYSTEM_COPY.dialog.roleWidened);
    }

    return sentences;
}

/**
 * Whether the save carries changes the risky sentences do not speak of: a changed card that is not
 * covered by one. The types card is covered by a turned-off type, the sharing card by a widened role.
 * Only then does the dialog add „Die übrigen Änderungen werden mitgespeichert.“
 */
export function hasUncoveredChanges(initial: SystemForm, current: SystemForm): boolean {
    const covered: SystemSection[] = [];
    if (turnedOffTypes(initial.enabled_registry_types, current.enabled_registry_types).length > 0) {
        covered.push('types');
    }
    if (roleWidened(initial.shared_package_role, current.shared_package_role)) {
        covered.push('sharing');
    }

    return changedSections(initial, current).some((section) => !covered.includes(section));
}

/**
 * The errors of the types row: the array's own and each entry's (`enabled_registry_types.2`), once
 * each, as one line. `undefined` while there is none.
 */
export function typeErrorText(errors: Record<string, string>): string | undefined {
    const messages = Object.entries(errors)
        .filter(([key]) => key === 'enabled_registry_types' || key.startsWith('enabled_registry_types.'))
        .map(([, message]) => message);

    return messages.length > 0 ? [...new Set(messages)].join(' ') : undefined;
}

/** A hint with inline code: the parts are drawn in order, a `code` part in mono. */
export type HintPart = { text: string; code?: boolean };

export const SYSTEM_COPY = {
    title: 'Allgemein',
    heading: 'Allgemeine Einstellungen',
    lead: 'Gelten für die ganze Instanz und jede Organisation.',
    changed: ADMIN_SETTINGS_COPY.changed,
    invalid: ADMIN_SETTINGS_COPY.invalid,

    access: {
        title: 'Zugang',
        registration: 'Selbst-Registrierung erlauben',
        registrationHint: [
            { text: 'Aus: Konten werden ausschließlich von Administratoren angelegt. Die öffentliche ' },
            { text: '/register', code: true },
            { text: '-Seite ist dann gesperrt.' },
        ] as HintPart[],
    },

    types: {
        title: 'Registry-Typen',
        lead:
            'Instanzweite Obergrenze: deaktivierte Typen liefern kein Protokoll aus (pull/push aus) und verschwinden aus Anlage-Dialogen. ' +
            'Organisationen können nur innerhalb der hier erlaubten Typen weiter einschränken.',
    },
    typesLabel: 'Erlaubte Typen',
    typesCount: (n: number, total: number) => `${n} von ${total} aktiv`,
    typeOff: 'wird abgeschaltet',
    noTypes: { title: 'Kein Typ aktiv', body: 'Dann liefert die Instanz kein einziges Paket mehr aus.' },

    oci: {
        title: 'Container-Registry',
        lead: 'Instanzweite Obergrenze: Organisationen können das für sich abschalten, aber nicht aktivieren, solange es hier aus ist.',
        hint: [
            { text: 'Aus (Standard): Ein ' },
            { text: 'docker push', code: true },
            { text: ' auf einen unbekannten Namen wird mit ' },
            { text: 'NAME_UNKNOWN', code: true },
            {
                text:
                    ' abgelehnt — das Repository muss vorher in der Verwaltung angelegt werden. ' +
                    'An: Der Push legt das Repository in der adressierten Organisation an. ' +
                    'Namen, die bereits einer anderen Organisation gehören, werden weiterhin abgelehnt.',
            },
        ] as HintPart[],
    },

    retention: {
        title: 'Aufbewahrung & Speicherbereinigung',
        lead: 'Die Vorgabe gilt für jedes Image-Repository ohne eigene Richtlinie. Ohne Vorgabe wird nichts entfernt.',
        policy: 'Instanz-Vorgabe',
        noPolicy: 'Keine Vorgabe — alles behalten',
        grace: 'Schonfrist (Stunden)',
        graceHint:
            'Die Speicherbereinigung entfernt unreferenzierte Daten erst, wenn sie älter als diese Frist sind. ' +
            'Ein Push lädt erst alle Schichten hoch und schreibt das Manifest zuletzt — die Frist muss deshalb den längsten ' +
            'realistischen Push überdauern, sonst räumt die Bereinigung einem laufenden Push die Schichten weg.',
    },

    sharing: {
        title: 'Pakete freigeben',
        lead:
            'Wer ein Paket der Betreiber-Organisation für andere Organisationen freigeben darf. Ein freigegebenes („geteiltes“) Paket ' +
            'lässt sich jeder Registry der Instanz zuweisen, nicht nur denen der besitzenden Organisation. Diese Einstellung ändern ' +
            'kann ausschließlich ein Super-Admin — sonst könnte sich jemand die Berechtigung selbst erteilen.',
        role: 'Berechtigung zum Freigeben',
    },

    more: 'Weitere Einstellungen',
    moreLinks: {
        mail: { title: 'E-Mail', description: 'Versand über Log, SMTP oder Postal, mit Testmail.' },
        storage: { title: 'Speicher', description: 'Ablage der Paket-Artefakte, lokal oder S3-kompatibel.' },
        sweeper: { title: 'Speicherbereinigung', description: 'Unreferenzierte Daten entfernen, nach Schonfrist.' },
    },

    dialog: {
        title: 'Diese Änderungen betreffen jede Organisation',
        typeOff: (label: string) => `${label} wird abgeschaltet: pull und push antworten nicht mehr, auch für vorhandene Pakete.`,
        roleWidened: 'Freigeben dürfen künftig zusätzlich die Maintainer der Betreiber-Organisation, nicht nur Super-Admins.',
        rest: 'Die übrigen Änderungen werden mitgespeichert.',
        confirm: 'Trotzdem speichern',
        cancel: 'Abbrechen',
    },
} as const;
