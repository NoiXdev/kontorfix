import { describe, expect, it } from 'vitest';
import {
    admitsForPreview,
    ASSIGNMENT_REMOVAL_CONSEQUENCE,
    assignmentActionLabels,
    assignmentDialogTitle,
    availableUntilLabel,
    boundsLabel,
    boundsModeOptions,
    boundsPreview,
    configuredLabel,
    detectMajorLine,
    effectiveBounds,
    excludesAllVersions,
    formatDay,
    FREIGABEN_COPY,
    groupByOrganization,
    highestAdmittedForPreview,
    LICENCE_REMOVAL_CONSEQUENCE,
    licenceActionLabels,
    licenceEditorTitle,
    majorLineBounds,
    majorLineLabel,
    REMOVAL_DIALOG_LABELS,
    revokeAssignmentConfirmation,
    revokeAssignmentDialog,
    revokeLicenceDialog,
    statusLabel,
    unplacedErrors,
    type AssignmentRow,
} from './freigaben';

function row(overrides: Partial<AssignmentRow> = {}): AssignmentRow {
    return {
        organization_id: 'org-1',
        organization_name: 'Kunde A',
        group_id: 'group-1',
        group_name: 'Registry A',
        version_min: null,
        version_max: null,
        effective_version_min: null,
        effective_version_max: null,
        narrowed_by_licence: false,
        emptied_by_licence: false,
        available_until: null,
        available_until_iso: null,
        in_force: true,
        can_edit: true,
        ...overrides,
    };
}

describe('formatDay', () => {
    it('renders the German day order', () => {
        expect(formatDay('2026-12-31')).toBe('31.12.2026');
    });

    it('does not shift the day across a timezone', () => {
        expect(formatDay('2026-01-01')).toBe('01.01.2026');
    });
});

describe('availableUntilLabel', () => {
    it('says unbegrenzt for an open-ended assignment', () => {
        expect(availableUntilLabel(null)).toBe('unbegrenzt');
    });

    it('names the day otherwise', () => {
        expect(availableUntilLabel('2026-12-31')).toBe('bis 31.12.2026');
    });
});

describe('statusLabel', () => {
    it('takes the answer from the server, not from a date comparison', () => {
        expect(statusLabel(true)).toBe('aktiv');
        expect(statusLabel(false)).toBe('abgelaufen');
    });
});

describe('boundsLabel', () => {
    it('names both sides of a two-sided window', () => {
        expect(boundsLabel('2.0', '3.0')).toBe('ab 2.0 < 3.0');
    });

    it('names one side alone', () => {
        expect(boundsLabel('2.0', null)).toBe('ab 2.0');
        expect(boundsLabel(null, '3.0')).toBe('< 3.0');
    });

    it('calls no bounds at all "alle"', () => {
        expect(boundsLabel(null, null)).toBe('alle');
    });
});

describe('groupByOrganization', () => {
    it('groups rows under their organization, preserving arrival order', () => {
        const rows = [
            row({ organization_id: 'a', organization_name: 'Kunde A', group_id: 'g1' }),
            row({ organization_id: 'b', organization_name: 'Kunde B', group_id: 'g2' }),
            row({ organization_id: 'a', organization_name: 'Kunde A', group_id: 'g3' }),
        ];

        const grouped = groupByOrganization(rows);

        expect(grouped).toHaveLength(2);
        expect(grouped[0].organization_id).toBe('a');
        expect(grouped[0].rows.map((r) => r.group_id)).toEqual(['g1', 'g3']);
        expect(grouped[1].organization_id).toBe('b');
        expect(grouped[1].rows.map((r) => r.group_id)).toEqual(['g2']);
    });

    it('returns nothing for an empty list', () => {
        expect(groupByOrganization([])).toEqual([]);
    });
});

describe('majorLineBounds', () => {
    it('writes min = X.0 and max = (X+1).0', () => {
        expect(majorLineBounds('2')).toEqual({ min: '2.0', max: '3.0' });
        expect(majorLineBounds('9')).toEqual({ min: '9.0', max: '10.0' });
    });
});

describe('effectiveBounds', () => {
    it('is unlimited for "Alle Versionen"', () => {
        expect(effectiveBounds('all', '', '', '')).toEqual({ min: null, max: null });
    });

    it('derives min/max from the selected major line', () => {
        expect(effectiveBounds('major', '2', '', '')).toEqual({ min: '2.0', max: '3.0' });
    });

    it('falls back to unlimited when no major line is selected yet', () => {
        expect(effectiveBounds('major', '', '', '')).toEqual({ min: null, max: null });
    });

    it('reads the two custom fields directly, trimmed', () => {
        expect(effectiveBounds('custom', '', ' 1.5.0 ', ' 2.0.0 ')).toEqual({ min: '1.5.0', max: '2.0.0' });
    });

    it('treats a blank custom field as no bound on that side', () => {
        expect(effectiveBounds('custom', '', '', '2.0.0')).toEqual({ min: null, max: '2.0.0' });
        expect(effectiveBounds('custom', '', '1.0.0', '')).toEqual({ min: '1.0.0', max: null });
    });
});

describe('detectMajorLine', () => {
    it('recognises exactly what majorLineBounds writes', () => {
        expect(detectMajorLine('2.0', '3.0')).toBe('2');
        expect(detectMajorLine('9.0', '10.0')).toBe('9');
    });

    it('does not guess at a hand-typed pair that merely admits the same versions', () => {
        expect(detectMajorLine('2.0.0', '3.0.0')).toBeNull();
    });

    it('returns null for unlimited or one-sided bounds', () => {
        expect(detectMajorLine(null, null)).toBeNull();
        expect(detectMajorLine('2.0', null)).toBeNull();
        expect(detectMajorLine(null, '3.0')).toBeNull();
    });

    it('refuses a mismatched pair', () => {
        expect(detectMajorLine('2.0', '5.0')).toBeNull();
    });
});

describe('admitsForPreview', () => {
    it('admits everything under unlimited bounds', () => {
        expect(admitsForPreview('5.0.0', null, null)).toBe(true);
    });

    it('is inclusive at the lower bound and exclusive at the upper one', () => {
        expect(admitsForPreview('2.0.0', '2.0.0', '3.0.0')).toBe(true);
        expect(admitsForPreview('3.0.0', '2.0.0', '3.0.0')).toBe(false);
    });

    it('refuses a version below the lower bound', () => {
        expect(admitsForPreview('1.9.0', '2.0.0', null)).toBe(false);
    });

    it('refuses a version at or above the upper bound', () => {
        expect(admitsForPreview('3.5.0', null, '3.0.0')).toBe(false);
    });
});

describe('highestAdmittedForPreview', () => {
    it('picks the highest admitted version off a newest-first list', () => {
        expect(highestAdmittedForPreview(['3.0.0', '2.5.0', '2.0.0', '1.0.0'], '2.0.0', '3.0.0')).toBe('2.5.0');
    });

    it('is correct regardless of input order — Python dists arrive sorted by upload time, not version', () => {
        expect(highestAdmittedForPreview(['1.0.0', '2.0.0', '2.5.0', '3.0.0'], '2.0.0', '3.0.0')).toBe('2.5.0');
        expect(highestAdmittedForPreview(['2.0.0', '3.0.0', '1.0.0', '2.5.0'], '2.0.0', '3.0.0')).toBe('2.5.0');
    });

    it('returns null when the bounds admit none of the versions', () => {
        expect(highestAdmittedForPreview(['1.0.0', '1.5.0'], '2.0.0', '3.0.0')).toBeNull();
    });
});

describe('excludesAllVersions', () => {
    it('is true when the saved bounds admit none of the packages versions — the row badge case', () => {
        expect(excludesAllVersions(['1.0.0', '1.5.0'], '5.0.0', null)).toBe(true);
    });

    it('is false when at least one version is admitted', () => {
        expect(excludesAllVersions(['1.0.0', '2.5.0', '3.0.0'], '2.0.0', '3.0.0')).toBe(false);
    });

    it('is false for unlimited bounds', () => {
        expect(excludesAllVersions(['1.0.0'], null, null)).toBe(false);
    });

    it('is false when the package has no versions to judge the bounds against at all', () => {
        expect(excludesAllVersions([], '5.0.0', null)).toBe(false);
    });
});

describe('revokeAssignmentConfirmation', () => {
    it('names the registry and states that detaching releases the name to the public index', () => {
        const text = revokeAssignmentConfirmation('Registry A');

        expect(text).toContain('Registry A');
        expect(text).toContain('öffentlichen Index');
    });
});

describe('revokeAssignmentConfirmation, unchanged', () => {
    it('composes the question and the consequence into the same text as before', () => {
        expect(revokeAssignmentConfirmation('Kunden-Releases')).toBe(
            'Freigabe für „Kunden-Releases" wirklich entfernen?\n\n' +
                'Anders als ein Ablaufdatum beendet das Entfernen die Sperrung dieses Paketnamens für diese Registry ' +
                'sofort: der Name wird wieder an den öffentlichen Index freigegeben, und künftige Installationen ' +
                'dieser Registry können ihn von dort beziehen.',
        );
        expect(revokeAssignmentConfirmation('Kunden-Releases').endsWith(ASSIGNMENT_REMOVAL_CONSEQUENCE)).toBe(true);
    });
});

describe('boundsLabel for licences', () => {
    it('writes a licence in the same notation as a registry row', () => {
        expect(boundsLabel('1.0', '2.0')).toBe('ab 1.0 < 2.0');
    });
});

describe('the removal dialogs', () => {
    it('asks about an assignment with the registry as the subject and the consequence below', () => {
        expect(revokeAssignmentDialog('Kunden-Releases')).toEqual({
            title: 'Freigabe wirklich entfernen?',
            subject: 'Kunden-Releases',
            description: ASSIGNMENT_REMOVAL_CONSEQUENCE,
        });
    });

    it('asks about a licence with the organisation as the subject', () => {
        expect(revokeLicenceDialog('Beta AG')).toEqual({
            title: 'Lizenz wirklich entfernen?',
            subject: 'Beta AG',
            description:
                'Anders als ein Ablaufdatum entfernt dies nur die organisationsweite Obergrenze: bestehende ' +
                'Registry-Freigaben dieser Organisation bleiben unverändert bestehen.',
        });
        expect(revokeLicenceDialog('Beta AG').description).toBe(LICENCE_REMOVAL_CONSEQUENCE);
    });

    it('answers both with Entfernen or Abbrechen', () => {
        expect(REMOVAL_DIALOG_LABELS).toEqual({ confirm: 'Entfernen', cancel: 'Abbrechen' });
    });
});

describe('licenceActionLabels', () => {
    it('names the organisation in both icon buttons', () => {
        expect(licenceActionLabels('Beta AG')).toEqual({
            edit: 'Lizenz für „Beta AG“ bearbeiten',
            remove: 'Lizenz für „Beta AG“ entfernen',
        });
    });
});

describe('unplacedErrors', () => {
    it('keeps only the errors no field shows, so a package_ids refusal is not swallowed', () => {
        expect(unplacedErrors({ package_ids: 'x', version_min: 'y' }, ['version_min'])).toEqual(['x']);
    });

    it('is empty when every error has its field', () => {
        expect(unplacedErrors({ group_id: 'a' }, ['group_id', 'available_until'])).toEqual([]);
    });
});

describe('boundsPreview', () => {
    it('names the highest admitted version', () => {
        expect(boundsPreview(['3.0.0', '2.5.0', '2.0.0'], '2.0.0', '3.0.0')).toBe('Höchste zulässige Version: 2.5.0');
    });

    it('warns when the bounds admit nothing — the case that must never save silently', () => {
        expect(boundsPreview(['1.0.0'], '5.0.0', null)).toBe('Diese Eingrenzung schließt alle Versionen aus.');
    });

    it('says so when the package has no versions to preview against at all', () => {
        expect(boundsPreview([], null, null)).toBe('Für dieses Paket liegen keine Versionen vor.');
    });
});

describe('the tab copy', () => {
    it('heads the registry list „Registries“, per V30', () => {
        expect(FREIGABEN_COPY.registriesHeading).toBe('Registries');
        expect(FREIGABEN_COPY.assign).toBe('Registry freigeben');
    });

    it('keeps the template sentences as they were', () => {
        expect(FREIGABEN_COPY.noAssignments).toBe('Noch keiner Registry freigegeben.');
        expect(FREIGABEN_COPY.emptiedByLicence).toBe('Durch die Lizenz dieser Organisation liefert diese Registry aktuell nichts.');
        expect(FREIGABEN_COPY.notShared).toBe('Dieses Paket ist nicht freigegeben. Aktivieren Sie zuerst „Für andere Organisationen freigeben".');
    });

    it('writes the configured line in the bounds notation', () => {
        expect(configuredLabel(null, null)).toBe('konfiguriert: alle');
        expect(configuredLabel('2.0', '3.0')).toBe('konfiguriert: ab 2.0 < 3.0');
    });

    it('keeps the registry rows’ accessible names', () => {
        expect(assignmentActionLabels('Registry A')).toEqual({
            edit: 'Freigabe für Registry A bearbeiten',
            remove: 'Freigabe für Registry A entfernen',
        });
    });

    it('titles both dialogs', () => {
        expect(assignmentDialogTitle('create', '')).toBe('Registry freigeben');
        expect(assignmentDialogTitle('edit', 'Kunde A – Produktion')).toBe('Freigabe bearbeiten: Kunde A – Produktion');
        expect(licenceEditorTitle('create', '')).toBe('Organisation freigeben');
        expect(licenceEditorTitle('edit', 'Beta AG')).toBe('Lizenz bearbeiten: Beta AG');
    });

    it('offers the major line only when the package has one', () => {
        expect(boundsModeOptions(false)[1]).toEqual({ value: 'major', label: 'Nur eine Hauptversion', disabled: true });
        expect(boundsModeOptions(true).map((o) => o.label)).toEqual(['Alle Versionen', 'Nur eine Hauptversion', 'Eigener Bereich']);
        expect(majorLineLabel('2')).toBe('2.x');
    });
});
