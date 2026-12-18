import { describe, expect, it } from 'vitest';
import {
    autoCreateHint,
    autoCreateToChoice,
    canDelete,
    choiceToAutoCreate,
    CREATE_COPY,
    customerCountLabel,
    deleteLockedReason,
    DELETE_ORGANIZATION_FAILED,
    deleteOrganizationDialog,
    editLicenceLabel,
    HOME_USERS_LEAD,
    INDEX_COPY,
    licenceDialogTitle,
    LICENCES_COPY,
    lockedActionLabel,
    MEMBERS_COPY,
    NOTHING_LICENSABLE,
    ORG_TABS,
    REGISTRIES_COPY,
    registryImpact,
    registryTypesState,
    REMOVE_LICENCE_FAILED,
    removeLicenceDialog,
    removeLicenceLabel,
    SETTINGS_INVALID,
    settingsPayload,
    shownTypesState,
    SLUG_DIALOG,
    SLUG_UNCHANGED_HINT,
    slugChange,
    splitPaths,
    substitute,
    TAB_LABELS,
    TOKENS_COPY,
    TYPE_LABELS,
    versionWindow,
} from './organizations';

describe('canDelete', () => {
    it('refuses an operator, however empty', () => {
        expect(canDelete({ is_operator: true, users_count: 0, robots_count: 0, groups_count: 0 })).toBe(false);
    });

    it('refuses a customer that still has users, robots or registries', () => {
        expect(canDelete({ is_operator: false, users_count: 1, robots_count: 0, groups_count: 0 })).toBe(false);
        expect(canDelete({ is_operator: false, users_count: 0, robots_count: 1, groups_count: 0 })).toBe(false);
        expect(canDelete({ is_operator: false, users_count: 0, robots_count: 0, groups_count: 2 })).toBe(false);
    });

    it('allows an empty customer', () => {
        expect(canDelete({ is_operator: false, users_count: 0, robots_count: 0, groups_count: 0 })).toBe(true);
    });
});

describe('deleteOrganizationDialog', () => {
    it('names the customer and says what deleting takes', () => {
        expect(deleteOrganizationDialog({ name: 'Lemke, Corkery and Graham', slug: 'lemke-corkery' })).toEqual({
            title: 'Kunde wirklich löschen?',
            subject: 'Lemke, Corkery and Graham',
            description:
                'lemke-corkery. Löschen geht nur, solange der Kunde keine Registries, Nutzer, Robots und Pakete hat. Es lässt sich nicht rückgängig machen.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('lockedActionLabel', () => {
    it('names the action and the reason it is off', () => {
        const reason = deleteLockedReason({ groups_count: 1, users_count: 0, robots_count: 0, is_operator: false });
        expect(lockedActionLabel(INDEX_COPY.deleteLabel('Kadenz GmbH'), reason)).toBe('Kunde Kadenz GmbH löschen: Erst 1 Registry entfernen.');
    });
});

describe('deleteLockedReason', () => {
    const row = (groups_count: number, users_count: number, robots_count: number, is_operator = false) => ({
        groups_count,
        users_count,
        robots_count,
        is_operator,
    });

    it('names only what the row still has', () => {
        expect(deleteLockedReason(row(1, 0, 0))).toBe('Erst 1 Registry entfernen.');
        expect(deleteLockedReason(row(2, 0, 0))).toBe('Erst 2 Registries entfernen.');
        expect(deleteLockedReason(row(0, 1, 0))).toBe('Erst 1 Nutzer entfernen.');
        expect(deleteLockedReason(row(0, 4, 0))).toBe('Erst 4 Nutzer entfernen.');
        expect(deleteLockedReason(row(0, 0, 1))).toBe('Erst 1 Robot entfernen.');
        expect(deleteLockedReason(row(0, 0, 3))).toBe('Erst 3 Robots entfernen.');
    });

    it('joins two with „und“ and three with commas and „und“', () => {
        expect(deleteLockedReason(row(2, 3, 0))).toBe('Erst 2 Registries und 3 Nutzer entfernen.');
        expect(deleteLockedReason(row(2, 0, 1))).toBe('Erst 2 Registries und 1 Robot entfernen.');
        expect(deleteLockedReason(row(0, 1, 2))).toBe('Erst 1 Nutzer und 2 Robots entfernen.');
        expect(deleteLockedReason(row(1, 2, 1))).toBe('Erst 1 Registry, 2 Nutzer und 1 Robot entfernen.');
    });

    it('points at packages when no count is left', () => {
        expect(deleteLockedReason(row(0, 0, 0))).toBe('Erst die Pakete des Kunden entfernen.');
    });

    it('says why the operator cannot go', () => {
        expect(deleteLockedReason(row(5, 5, 5, true))).toBe('Der Betreiber lässt sich nicht löschen.');
    });
});

describe('customerCountLabel', () => {
    it('counts the customers, or says how many of them match', () => {
        expect(customerCountLabel(5, 5)).toBe('5 Kunden');
        expect(customerCountLabel(1, 1)).toBe('1 Kunde');
        expect(customerCountLabel(0, 0)).toBe('0 Kunden');
        expect(customerCountLabel(2, 5)).toBe('2 von 5');
    });
});

describe('copy', () => {
    it('words the index', () => {
        expect(INDEX_COPY.title).toBe('Kunden');
        expect(INDEX_COPY.add).toBe('Kunde anlegen');
        expect(INDEX_COPY.columns).toEqual({ name: 'Name', slug: 'Slug', type: 'Typ', groups: 'Registries', users: 'Nutzer' });
        expect(INDEX_COPY.deleteLabel('Kadenz GmbH')).toBe('Kunde Kadenz GmbH löschen');
        expect(INDEX_COPY.empty).toBe('Noch keine Kunden angelegt.');
        expect(INDEX_COPY.filteredEmpty).toBe('Keine Treffer für diese Filter.');
        expect(TYPE_LABELS).toEqual({ operator: 'Betreiber', customer: 'Kunde' });
        expect(DELETE_ORGANIZATION_FAILED).toBe('Der Kunde konnte nicht gelöscht werden.');
    });

    it('words the create dialog', () => {
        expect(CREATE_COPY).toMatchObject({
            title: 'Kunde anlegen',
            name: 'Name',
            namePlaceholder: 'Kadenz GmbH',
            slug: 'Slug',
            slugPlaceholder: 'kadenz',
            cancel: 'Abbrechen',
            create: 'Anlegen',
        });
    });
});

describe('Kunde page copy and rules (task 7)', () => {
    const REGISTRY_TEMPLATE = '/r/{organization}/{registry}';
    const PORTAL_TEMPLATE = '/c/{organization}';

    describe('substitute', () => {
        it('fills the organization and leaves the registry open as an ellipsis', () => {
            expect(substitute(REGISTRY_TEMPLATE, 'kadenz')).toBe('/r/kadenz/…');
            expect(substitute(PORTAL_TEMPLATE, 'kadenz')).toBe('/c/kadenz');
        });

        it('shows an ellipsis for an emptied slug', () => {
            expect(substitute(REGISTRY_TEMPLATE, '')).toBe('/r/…/…');
            expect(substitute(PORTAL_TEMPLATE, '')).toBe('/c/…');
        });
    });

    describe('registryImpact', () => {
        it('names none, one and n registries', () => {
            expect(registryImpact(0)).toBe('Dieser Kunde besitzt aktuell keine Registries.');
            expect(registryImpact(1)).toBe('Die 1 Registry ändert dadurch ihre Adresse.');
            expect(registryImpact(2)).toBe('Alle 2 Registries ändern dadurch ihre Adresse.');
        });
    });

    describe('slugChange', () => {
        const base = {
            before: 'kadenz',
            after: 'kadenz-medien',
            registryUrlTemplate: REGISTRY_TEMPLATE,
            portalPathTemplate: PORTAL_TEMPLATE,
            registriesCount: 2,
        };

        it('states the addresses and the consequences, with a custom domain', () => {
            const change = slugChange({ ...base, hasCustomDomain: true });

            expect(change.registryBefore).toBe('/r/kadenz/…');
            expect(change.registryAfter).toBe('/r/kadenz-medien/…');
            expect(change.portalBefore).toBe('/c/kadenz');
            expect(change.portalAfter).toBe('/c/kadenz-medien');
            expect(change.inline).toEqual([
                '/r/kadenz/… wird zu /r/kadenz-medien/…. Alle 2 Registries ändern dadurch ihre Adresse.',
                'Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar, nur ihre /r/-Adresse ändert sich mit.',
                'Bestehende Client-Konfigurationen, die auf die alten Adressen zeigen, funktionieren erst wieder, wenn sie umgestellt sind.',
                'Auch die Portal-Adresse ändert sich, von /c/kadenz auf /c/kadenz-medien. Gespeicherte Links müssen ebenfalls ersetzt werden.',
                'Weiterleitungen gibt es in keinem der beiden Fälle. Nur die alten einsegmentigen /r/-Adressen ohne Organisation folgen der Umbenennung weiterhin.',
            ]);
            expect(change.dialog).toEqual([
                'Alle 2 Registries ändern dadurch ihre Adresse. Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar.',
                'Client-Konfigurationen (composer.json, .npmrc, pip.conf, CI-Variablen) und gespeicherte Portal-Links funktionieren erst wieder, wenn sie umgestellt sind. Weiterleitungen gibt es nicht. Nur die alten einsegmentigen /r/-Adressen folgen weiterhin.',
            ]);
        });

        it('leaves the custom-domain sentences out without one', () => {
            const change = slugChange({ ...base, hasCustomDomain: false, registriesCount: 0 });

            expect(change.inline).toHaveLength(4);
            expect(change.inline[0]).toBe('/r/kadenz/… wird zu /r/kadenz-medien/…. Dieser Kunde besitzt aktuell keine Registries.');
            expect(change.inline.join(' ')).not.toContain('eigenen Domain');
            expect(change.dialog[0]).toBe('Dieser Kunde besitzt aktuell keine Registries.');
        });

        it('shows an ellipsis for an emptied new slug', () => {
            expect(slugChange({ ...base, after: '', hasCustomDomain: false }).registryAfter).toBe('/r/…/…');
        });
    });

    describe('splitPaths', () => {
        it('marks the given paths as code, longest first', () => {
            expect(splitPaths('von /c/kadenz auf /c/kadenz-medien. Ende', ['/c/kadenz', '/c/kadenz-medien'])).toEqual([
                { text: 'von ', code: false },
                { text: '/c/kadenz', code: true },
                { text: ' auf ', code: false },
                { text: '/c/kadenz-medien', code: true },
                { text: '. Ende', code: false },
            ]);
        });

        it('returns plain text when no path occurs', () => {
            expect(splitPaths('nichts', ['/c/x'])).toEqual([{ text: 'nichts', code: false }]);
        });
    });

    describe('registryTypesState', () => {
        const global = ['composer', 'npm', 'pypi', 'docker'];

        it('inherits when every allowed type is checked', () => {
            expect(registryTypesState([...global], global)).toBe('inherits');
        });

        it('is restricted when some are checked', () => {
            expect(registryTypesState(['composer', 'npm'], global)).toBe('restricted');
        });

        it('is none when nothing is checked', () => {
            expect(registryTypesState([], global)).toBe('none');
        });

        it('reports an empty ceiling before anything else', () => {
            expect(registryTypesState([], [])).toBe('empty-ceiling');
        });

        it('ignores checked types outside the ceiling', () => {
            expect(registryTypesState(['npm', 'gone'], ['npm'])).toBe('inherits');
            expect(registryTypesState(['gone'], ['npm'])).toBe('none');
        });
    });

    describe('autoCreateHint', () => {
        const joined = (globalOn: boolean, effectiveOn: boolean) => {
            const hint = autoCreateHint(globalOn, effectiveOn);
            return `${hint.before}${hint.code}${hint.after}`;
        };

        it('says on for both', () => {
            expect(joined(true, true)).toBe(
                'Ob ein docker push auf einen unbekannten Namen das Repository anlegt. „Erben“ übernimmt die Systemeinstellung (aktuell: an). Ein Kunde kann nur einschränken: Ist es instanzweit aus, bleibt „An“ hier wirkungslos. Aktuell gilt hier: an.',
            );
        });

        it('says off for both', () => {
            const text = joined(false, false);
            expect(text).toContain('(aktuell: aus)');
            expect(text.endsWith('Aktuell gilt hier: aus.')).toBe(true);
        });

        it('tells the ceiling and the effective value apart', () => {
            const text = joined(true, false);
            expect(text).toContain('(aktuell: an)');
            expect(text.endsWith('Aktuell gilt hier: aus.')).toBe(true);
        });
    });

    describe('auto-create choice', () => {
        it('maps null, true and false to inherit, on and off and back', () => {
            expect(autoCreateToChoice(null)).toBe('inherit');
            expect(autoCreateToChoice(true)).toBe('on');
            expect(autoCreateToChoice(false)).toBe('off');
            expect(choiceToAutoCreate('inherit')).toBeNull();
            expect(choiceToAutoCreate('on')).toBe(true);
            expect(choiceToAutoCreate('off')).toBe(false);
        });
    });

    describe('settingsPayload', () => {
        const form = {
            name: 'Kadenz GmbH',
            slug: 'kadenz',
            notification_cadence: 'daily',
            portal_enabled: true,
            oci_auto_create_repositories: null as boolean | null,
            enabled_registry_types: ['composer', 'npm'],
        };

        it('carries every field and keeps null', () => {
            const payload = settingsPayload(form, ['composer', 'npm']);

            expect(payload).toMatchObject({
                name: 'Kadenz GmbH',
                slug: 'kadenz',
                notification_cadence: 'daily',
                portal_enabled: true,
                oci_auto_create_repositories: null,
            });
            expect(payload.oci_auto_create_repositories).toBeNull();
        });

        it('keeps an explicit false', () => {
            expect(settingsPayload({ ...form, oci_auto_create_repositories: false }, ['composer', 'npm']).oci_auto_create_repositories).toBe(false);
        });

        it('leaves untouched types out, whatever the order', () => {
            expect('enabled_registry_types' in settingsPayload(form, ['composer', 'npm'])).toBe(false);
            expect('enabled_registry_types' in settingsPayload({ ...form, enabled_registry_types: ['npm', 'composer'] }, ['composer', 'npm'])).toBe(
                false,
            );
        });

        it('carries changed types, including none', () => {
            expect(settingsPayload({ ...form, enabled_registry_types: ['npm'] }, ['composer', 'npm']).enabled_registry_types).toEqual(['npm']);
            expect(settingsPayload({ ...form, enabled_registry_types: [] }, ['composer', 'npm']).enabled_registry_types).toEqual([]);
        });

        it('leaves the types out again once toggled back to the start', () => {
            const changed = settingsPayload({ ...form, enabled_registry_types: ['npm'] }, ['composer', 'npm']);
            const back = settingsPayload({ ...form, enabled_registry_types: ['npm', 'composer'] }, ['composer', 'npm']);

            expect('enabled_registry_types' in changed).toBe(true);
            expect('enabled_registry_types' in back).toBe(false);
        });
    });

    describe('shownTypesState', () => {
        it('trusts the server while untouched', () => {
            expect(shownTypesState('inherits', false, true)).toBe('restricted');
            expect(shownTypesState('inherits', false, false)).toBe('inherits');
            expect(shownTypesState('none', false, true)).toBe('none');
        });

        it('reads the boxes once touched', () => {
            expect(shownTypesState('inherits', true, true)).toBe('inherits');
        });
    });

    describe('tabs', () => {
        it('lists the five tabs with their labels', () => {
            expect([...ORG_TABS]).toEqual(['einstellungen', 'lizenzen', 'registries', 'mitglieder', 'tokens']);
            expect(TAB_LABELS).toEqual({
                einstellungen: 'Einstellungen',
                lizenzen: 'Lizenzen',
                registries: 'Registries',
                mitglieder: 'Mitglieder',
                tokens: 'Tokens',
            });
        });
    });

    it('keeps the plan copy of the unchanged slug hint and the settings error', () => {
        expect(SLUG_UNCHANGED_HINT).toBe(
            'Der Slug ist der oberste Namensraum aller Registries dieses Kunden. Eine Änderung wird vor dem Speichern noch einmal bestätigt.',
        );
        expect(SETTINGS_INVALID).toBe('Bitte prüfen Sie die markierten Felder.');
        expect(SLUG_DIALOG.title).toBe('Slug ändern?');
    });
});

describe('versionWindow', () => {
    it('names both ends, one end or neither', () => {
        expect(versionWindow('2.0.0', '2.9.99')).toBe('2.0.0 bis 2.9.99');
        expect(versionWindow('1.4.0', null)).toBe('1.4.0 bis –');
        expect(versionWindow(null, '3.0.0')).toBe('– bis 3.0.0');
        expect(versionWindow(null, null)).toBe('– bis –');
    });
});

describe('licenceDialogTitle', () => {
    it('names the package only when editing', () => {
        expect(licenceDialogTitle('create', '')).toBe('Paket lizenzieren');
        expect(licenceDialogTitle('edit', 'acme/ui-kit')).toBe('Lizenz bearbeiten: acme/ui-kit');
    });
});

describe('removeLicenceDialog', () => {
    it('names the package, the customer, the window and the date', () => {
        expect(removeLicenceDialog({ pkg: 'acme/ui-kit', organization: 'Kadenz GmbH', min: '2.0.0', max: '2.9.99', until: '2027-03-31' })).toEqual({
            title: 'Lizenz wirklich entfernen?',
            subject: 'acme/ui-kit',
            description:
                'Kadenz GmbH · 2.0.0 bis 2.9.99 · bis 31.03.2027. Anders als ein Ablaufdatum entfernt dies nur die kundenweite Obergrenze. Bestehende Registry-Freigaben dieses Kunden bleiben unverändert bestehen.',
            confirmLabel: 'Entfernen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('says unbegrenzt for an open-ended licence', () => {
        const words = removeLicenceDialog({ pkg: 'acme/pdf-tools', organization: 'Kadenz GmbH', min: null, max: null, until: null });

        expect(words.description.startsWith('Kadenz GmbH · – bis – · unbegrenzt. Anders als')).toBe(true);
    });
});

describe('licence, registry and token copy', () => {
    it('keeps the named buttons, empty states and columns', () => {
        expect(editLicenceLabel('acme/ui-kit')).toBe('Lizenz für acme/ui-kit bearbeiten');
        expect(removeLicenceLabel('acme/ui-kit')).toBe('Lizenz für acme/ui-kit entfernen');
        expect(NOTHING_LICENSABLE).toBe('Keine weiteren teilbaren Pakete.');
        expect(REMOVE_LICENCE_FAILED).toBe('Die Lizenz konnte nicht entfernt werden.');
        expect(LICENCES_COPY.empty).toBe('Keine lizenzierten Pakete.');
        expect(LICENCES_COPY.columns).toEqual({ package: 'Paket', window: 'Versionsfenster', until: 'Verfügbar bis' });
        expect(REGISTRIES_COPY.columns).toEqual({ name: 'Name', url: 'URL', packages: 'Pakete', domains: 'Domains' });
        expect(REGISTRIES_COPY.copyLabel('Kadenz Intern')).toBe('Adresse von Kadenz Intern kopieren');
        expect(REGISTRIES_COPY.empty).toBe('Keine Registries.');
        expect(TOKENS_COPY.columns).toEqual({ name: 'Name', ability: 'Berechtigung', registry: 'Registry' });
        expect(TOKENS_COPY.empty).toBe('Keine Tokens.');
        expect(TOKENS_COPY.openList).toBe('In der Token-Liste öffnen');
    });
});

describe('members copy', () => {
    it('keeps the mockup words', () => {
        expect(HOME_USERS_LEAD).toEqual({
            before: 'Menschen, deren Heim-Organisation dieser Kunde ist. Neue legen Sie unter ',
            link: 'Nutzer',
            after: ' an.',
        });
        expect(MEMBERS_COPY.homeTitle).toBe('Nutzer');
        expect(MEMBERS_COPY.columns).toEqual({ name: 'Name', email: 'E-Mail', role: 'Rolle' });
        expect(MEMBERS_COPY.superAdmin).toBe('Super-Admin');
        expect(MEMBERS_COPY.homeEmpty).toBe('Keine Nutzer.');
        expect(MEMBERS_COPY.title).toBe('Weitere Mitglieder');
        expect(MEMBERS_COPY.lead).toBe('Nutzer anderer Organisationen, die zusätzlich Zugriff auf die Registries dieses Kunden haben.');
        expect(MEMBERS_COPY.user).toBe('Nutzer');
        expect(MEMBERS_COPY.role).toBe('Rolle');
        expect(MEMBERS_COPY.userPlaceholder).toBe('Nutzer suchen…');
        expect(MEMBERS_COPY.add).toBe('Hinzufügen');
        expect(MEMBERS_COPY.empty).toBe('Keine weiteren Mitglieder.');
        expect(MEMBERS_COPY.memberRoleLabel('Lena Vogt')).toBe('Rolle von Lena Vogt');
        expect(MEMBERS_COPY.detachLabel('Lena Vogt')).toBe('Zugriff von Lena Vogt entziehen');
    });
});
