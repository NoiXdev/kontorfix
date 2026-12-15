/**
 * The words and the small decisions of `LizenzEditor.vue`, the one licence editor both hosts
 * embed (the package page's „Freigaben“ tab and `admin/organizations/Show`). Kept out of the
 * `.vue` file for the reason `freigaben.ts` gives: there is no component runner here.
 */

/**
 * What the currently entered window would do to the registries that already carry the package,
 * as `licences.preview` answers. Computed by the server only: an ecosystem-aware rule stated
 * twice diverges, and the last client-side comparator rated `2.0.0-beta1` equal to `2.0.0`.
 */
export type LicencePreview = {
    registries: Array<{ id: string; name: string; narrowed: boolean; emptied: boolean }>;
    narrowed_count: number;
    emptied_count: number;
};

export type LicenceEditorMode = 'create' | 'edit';

/** The field labels (V30): the upper bound is exclusive server-side, so the label says so. */
export const LICENCE_FIELDS = {
    availableUntil: 'Verfügbar bis (leer = unbegrenzt)',
    versionMin: 'Version ab (inkl.)',
    versionMax: 'Version bis (exkl.)',
} as const;

/** An exclusive bound reads as the next line: „2.0.0“, not the last patch below it. */
export const LICENCE_PLACEHOLDERS = { versionMin: 'z. B. 1.0.0', versionMax: 'z. B. 2.0.0' } as const;

/** The picker's placeholder, create mode only. */
export const PICKER_PLACEHOLDER = 'Auswählen…';

/** The date field's open end: no expiry, in the word the tables use for it. */
export const OPEN_END_LABEL = 'unbegrenzt';

/** The footer's two buttons. */
export const LICENCE_ACTIONS = { cancel: 'Abbrechen', save: 'Speichern' } as const;

export const LICENCE_EXPLANATION =
    'Die Lizenz wird über die organisationsweite Quelle ausgeliefert und ist zugleich die Obergrenze für ' +
    'jede Registry dieser Organisation. Eine Lizenz zu entfernen ist nicht dasselbe, wie sie ablaufen zu ' +
    'lassen: Entfernen hebt nur die Obergrenze auf, Ablaufen entzieht das Paket überall.';

/** The preview box: one summary line, its tone, and one line per affected registry. */
export function licencePreviewLines(preview: LicencePreview): { summary: string; danger: boolean; rows: string[] } {
    if (preview.registries.length === 0) {
        return {
            summary: 'Keine Registry dieser Organisation führt dieses Paket — diese Lizenz ändert an bestehenden Zuordnungen nichts.',
            danger: false,
            rows: [],
        };
    }

    return {
        summary: `Wirkung auf bestehende Zuordnungen: ${preview.narrowed_count} eingegrenzt, ${preview.emptied_count} ohne verbleibende Version.`,
        danger: preview.emptied_count > 0,
        rows: preview.registries.map((registry) => {
            if (registry.emptied) {
                return `${registry.name} — liefert dann nichts mehr`;
            }

            return registry.narrowed ? `${registry.name} — wird eingegrenzt` : `${registry.name} — unverändert`;
        }),
    };
}

/**
 * Whether „Speichern“ is on. Creating needs a picked target: without one, the package page's host
 * built `licences.store` with an empty route parameter.
 */
export function canSaveLicence(mode: LicenceEditorMode, pickedId: string | null, saving: boolean): boolean {
    if (saving) {
        return false;
    }

    return mode === 'edit' || (pickedId !== null && pickedId !== '');
}

/**
 * Where a picker error (`package_id`, `organization_id`) shows. Editing hides the picker, and a
 * refusal such as „Docker-Pakete können nicht organisationsweit lizenziert werden.“ had nowhere
 * to go, so it goes into a danger callout instead.
 */
export function pickerErrorPlacement(mode: LicenceEditorMode): 'field' | 'callout' {
    return mode === 'create' ? 'field' : 'callout';
}
