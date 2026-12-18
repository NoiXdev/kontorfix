import { describe, expect, it } from 'vitest';
import {
    changedSections,
    hasUncoveredChanges,
    NO_POLICY,
    riskyChanges,
    roleWidened,
    SYSTEM_COPY,
    systemPayload,
    toSystemForm,
    turnedOffTypes,
    typeErrorText,
    type SystemSettings,
} from './system';

const settings: SystemSettings = {
    registration_enabled: true,
    enabled_registry_types: ['composer', 'npm', 'python', 'docker'],
    shared_package_role: 'super_admin',
    oci_auto_create_repositories: false,
    retention_policy_id: null,
    oci_blob_grace_hours: 24,
};

const labels: Record<string, string> = { composer: 'Composer', npm: 'npm', python: 'Python', docker: 'Docker' };
const label = (type: string) => labels[type] ?? type;

describe('toSystemForm / systemPayload', () => {
    it('turns a null policy into the sentinel and back into null', () => {
        const form = toSystemForm(settings);
        expect(form.retention_policy_id).toBe(NO_POLICY);
        expect(systemPayload(form).retention_policy_id).toBeNull();
    });

    it('keeps a chosen policy', () => {
        const form = toSystemForm({ ...settings, retention_policy_id: 'a1b2' });
        expect(form.retention_policy_id).toBe('a1b2');
        expect(systemPayload(form).retention_policy_id).toBe('a1b2');
    });

    it('sends the grace hours as a number', () => {
        expect(systemPayload({ ...toSystemForm(settings), oci_blob_grace_hours: '12' }).oci_blob_grace_hours).toBe(12);
    });

    it('sends every field, the types deduplicated in their tick order', () => {
        const payload = systemPayload({ ...toSystemForm(settings), enabled_registry_types: ['npm', 'composer', 'npm'] });
        expect(payload).toEqual({
            registration_enabled: true,
            enabled_registry_types: ['npm', 'composer'],
            shared_package_role: 'super_admin',
            oci_auto_create_repositories: false,
            retention_policy_id: null,
            oci_blob_grace_hours: 24,
        });
    });

    it('copies the types, so ticking does not touch the props', () => {
        const form = toSystemForm(settings);
        form.enabled_registry_types.pop();
        expect(settings.enabled_registry_types).toHaveLength(4);
    });
});

describe('changedSections', () => {
    it('is empty for an untouched form', () => {
        expect(changedSections(toSystemForm(settings), toSystemForm(settings))).toEqual([]);
    });

    it('compares the types as sets', () => {
        const current = { ...toSystemForm(settings), enabled_registry_types: ['docker', 'python', 'npm', 'composer'] };
        expect(changedSections(toSystemForm(settings), current)).toEqual([]);
    });

    it('compares the grace hours as numbers', () => {
        const current = { ...toSystemForm(settings), oci_blob_grace_hours: '24' };
        expect(changedSections(toSystemForm(settings), current)).toEqual([]);
    });

    it('names the types when one is unticked', () => {
        const current = { ...toSystemForm(settings), enabled_registry_types: ['composer', 'npm', 'docker'] };
        expect(changedSections(toSystemForm(settings), current)).toEqual(['types']);
    });

    it('names each section in page order', () => {
        const current = {
            registration_enabled: false,
            enabled_registry_types: ['composer'],
            oci_auto_create_repositories: true,
            retention_policy_id: 'a1b2',
            oci_blob_grace_hours: 48,
            shared_package_role: 'operator_maintainer',
        };
        expect(changedSections(toSystemForm(settings), current)).toEqual(['access', 'types', 'oci', 'retention', 'sharing']);
    });

    it('names the retention section for the grace hours alone', () => {
        expect(changedSections(toSystemForm(settings), { ...toSystemForm(settings), oci_blob_grace_hours: 12 })).toEqual(['retention']);
    });
});

describe('turnedOffTypes', () => {
    it('lists a type that was ticked and is not any more', () => {
        expect(turnedOffTypes(['composer', 'python'], ['composer'])).toEqual(['python']);
    });

    it('does not list a type that was off and is ticked now', () => {
        expect(turnedOffTypes(['composer'], ['composer', 'python'])).toEqual([]);
    });
});

describe('roleWidened', () => {
    it('is true when the role leaves super_admin', () => {
        expect(roleWidened('super_admin', 'operator_maintainer')).toBe(true);
    });

    it('is false when the role narrows to super_admin', () => {
        expect(roleWidened('operator_maintainer', 'super_admin')).toBe(false);
    });

    it('is false when the role stays', () => {
        expect(roleWidened('super_admin', 'super_admin')).toBe(false);
        expect(roleWidened('operator_maintainer', 'operator_maintainer')).toBe(false);
    });
});

describe('riskyChanges', () => {
    it('says a turned-off type and a widened role, in that order', () => {
        const current = {
            ...toSystemForm(settings),
            enabled_registry_types: ['composer', 'npm', 'docker'],
            shared_package_role: 'operator_maintainer',
        };
        expect(riskyChanges(toSystemForm(settings), current, label)).toEqual([
            'Python wird abgeschaltet: pull und push antworten nicht mehr, auch für vorhandene Pakete.',
            'Freigeben dürfen künftig zusätzlich die Maintainer der Betreiber-Organisation, nicht nur Super-Admins.',
        ]);
    });

    it('asks nothing for registration off and a lower grace', () => {
        const current = { ...toSystemForm(settings), registration_enabled: false, oci_blob_grace_hours: 1 };
        expect(riskyChanges(toSystemForm(settings), current, label)).toEqual([]);
    });

    it('asks nothing for an added type or a narrowed role', () => {
        const initial = { ...toSystemForm(settings), enabled_registry_types: ['composer'], shared_package_role: 'operator_maintainer' };
        const current = { ...initial, enabled_registry_types: ['composer', 'npm'], shared_package_role: 'super_admin' };
        expect(riskyChanges(initial, current, label)).toEqual([]);
    });
});

describe('hasUncoveredChanges', () => {
    const initial = toSystemForm(settings);

    it('is false when only the risky sections changed', () => {
        const current = { ...initial, enabled_registry_types: ['composer', 'npm', 'docker'], shared_package_role: 'operator_maintainer' };
        expect(hasUncoveredChanges(initial, current)).toBe(false);
        expect(hasUncoveredChanges(initial, { ...initial, enabled_registry_types: ['composer'] })).toBe(false);
    });

    it('is true when another card changed besides the risky one', () => {
        expect(hasUncoveredChanges(initial, { ...initial, enabled_registry_types: ['composer'], registration_enabled: false })).toBe(true);
        expect(hasUncoveredChanges(initial, { ...initial, shared_package_role: 'operator_maintainer', oci_blob_grace_hours: 1 })).toBe(true);
    });

    it('is true for an added type or a narrowed role, which no sentence names', () => {
        const from = { ...initial, enabled_registry_types: ['composer'], shared_package_role: 'operator_maintainer' };
        expect(hasUncoveredChanges(from, { ...from, enabled_registry_types: ['composer', 'npm'] })).toBe(true);
        expect(hasUncoveredChanges(from, { ...from, shared_package_role: 'super_admin' })).toBe(true);
    });
});

describe('typeErrorText', () => {
    it('joins the messages of the array and of its entries once each', () => {
        expect(
            typeErrorText({
                name: 'ignored',
                enabled_registry_types: 'Die Auswahl ist ungültig.',
                'enabled_registry_types.0': 'Der Typ ist ungültig.',
                'enabled_registry_types.2': 'Der Typ ist ungültig.',
            }),
        ).toBe('Die Auswahl ist ungültig. Der Typ ist ungültig.');
    });

    it('is undefined without a type error', () => {
        expect(typeErrorText({ oci_blob_grace_hours: 'Zu klein.' })).toBeUndefined();
    });
});

describe('SYSTEM_COPY', () => {
    it('names the page', () => {
        expect(SYSTEM_COPY.title).toBe('Allgemein');
        expect(SYSTEM_COPY.heading).toBe('Allgemeine Einstellungen');
        expect(SYSTEM_COPY.lead).toBe('Gelten für die ganze Instanz und jede Organisation.');
    });

    it('counts the active types', () => {
        expect(SYSTEM_COPY.typesCount(3, 4)).toBe('3 von 4 aktiv');
    });

    it('offers no policy first in its words', () => {
        expect(SYSTEM_COPY.retention.noPolicy).toBe('Keine Vorgabe — alles behalten');
    });
});
