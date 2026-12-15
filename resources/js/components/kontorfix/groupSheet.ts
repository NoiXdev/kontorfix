/**
 * Copy and the one pure rule of `GroupSheet.vue`, the "Neue Registry" side dialog on the
 * registry index (V34, V37).
 */

/**
 * The slug the sheet proposes for a name, until the operator edits the slug himself:
 * lowercase, every run of characters outside `[a-z0-9]` one `-`, no `-` at either end.
 * Umlauts and other non-ASCII letters are dropped like any other character.
 */
export function slugFromName(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export const SHEET_COPY = {
    title: 'Neue Registry',
    lead: 'Jede Registry hat einen eigenen Endpunkt.',
    nameLabel: 'Name',
    namePlaceholder: 'Kadenz GmbH',
    slugLabel: 'Slug',
    slugPlaceholder: 'kadenz',
    reachableAt: 'Erreichbar unter',
    organizationLabel: 'Kunde / Organisation',
    defaultOrganization: 'Standard (Betreiber)',
    publicLabel: 'Öffentlich zugänglich',
    portalLabel: 'Im Kundenportal als Registry anzeigen',
    portalHelp: 'Deaktivieren für eine reine Paketsammlung, die anderen Registries derselben Organisation zugewiesen wird.',
    packagesLabel: 'Pakete',
    cancel: 'Abbrechen',
    submit: 'Anlegen',
} as const;
