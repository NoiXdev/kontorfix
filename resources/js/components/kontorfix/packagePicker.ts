/**
 * Copy and pure rules of `PackagePicker.vue`: the package search with its picks, and the quick
 * create a registry offers next to it.
 *
 * Every sentence is the picker's own from before the brix rebuild, unchanged. The one new
 * sentence is the hint for a cut-off result list (V41), and `searchLabel`, the search field's
 * accessible name, which the hosts' visible label never reached.
 */

/** The most hits `PackageSearchController` returns for one query. */
export const SEARCH_LIMIT = 8;

const MAX_VERSIONS_SHOWN = 8;

type PublishType = 'npm' | 'python' | 'docker' | string;

export const PICKER_COPY = {
    searchLabel: 'Paket suchen',
    searchPlaceholder: 'Paket suchen…',
    createButton: 'Neu anlegen',
    searchFailed: 'Suche fehlgeschlagen — bitte erneut versuchen.',
    noHits: 'Keine Treffer im Pool.',
    createLink: 'Neues Paket anlegen',
    nothingPicked: 'Noch keine Pakete zugewiesen.',
    picksLabel: 'Ausgewählte Pakete',
    remove: (name: string): string => `${name} entfernen`,

    gitHelp: 'Typ und Repository-URL angeben, prüfen lassen — dann bestätigen. HTTPS und SSH werden unterstützt (SSH erfordert einen Deploy-Key).',
    publishHelp: 'Typ wählen und den reservierten Paketnamen angeben — Versionen kommen später per Upload.',
    typeLabel: 'Typ',
    nameLabel: 'Name',
    publishNamePlaceholder: (type: PublishType): string => (type === 'npm' ? '@scope/name' : type === 'docker' ? 'meinapp' : 'projektname'),
    // „Publish-basiert: Der Name ist der <strong>reservierte Paketname</strong>. Versionen/Daten
    // entstehen beim Upload (<code>{command}</code>) — kein Repository." in its parts, so the
    // template keeps the emphasis and the code.
    publishNoteBefore: 'Publish-basiert: Der Name ist der ',
    publishNoteEmphasis: 'reservierte Paketname',
    publishNoteMiddle: '. Versionen/Daten entstehen beim Upload (',
    publishNoteAfter: ') — kein Repository.',
    publishCommand: (type: PublishType): string => (type === 'npm' ? 'npm publish' : type === 'docker' ? 'docker push' : 'twine upload'),

    repositoryUrlLabel: 'Repository-URL',
    repositoryUrlPlaceholder: 'https://git.example.com/vendor/paket.git',
    probe: 'Prüfen',
    probeBusy: 'Prüfe…',
    tokenLabel: 'Zugriffs-Token (privates Repo, optional)',
    tokenPlaceholder: 'z. B. GitHub PAT (ghp_…)',
    tokenHelp: 'Nur für HTTPS. Wird verschlüsselt gespeichert und für Prüfen/Sync verwendet.',

    probeUnreadable: 'Repository konnte nicht gelesen werden.',
    probeReachable: 'Repository erreichbar',
    probedNameLabel: (found: boolean): string => `Name${found ? ' (gefunden)' : ' (nicht gefunden — bitte angeben)'}`,
    probedNamePlaceholder: 'vendor/paket',
    versions: (versions: readonly string[]): string =>
        `${versions.length} Version(en): ${versions.slice(0, MAX_VERSIONS_SHOWN).join(', ')}${versions.length > MAX_VERSIONS_SHOWN ? ' …' : ''}`,
    noTags: 'Keine Tags gefunden — nach dem Anlegen wird trotzdem synchronisiert.',

    createFailed: 'Anlegen fehlgeschlagen — bitte erneut versuchen.',
    cancel: 'Abbrechen',
    confirmCreate: 'Anlegen bestätigen',
} as const;

/** The hint under a result list the server may have cut off, or `null` when it is whole. */
export function searchLimitHint(count: number): string | null {
    return count >= SEARCH_LIMIT ? `Die ersten ${SEARCH_LIMIT} Treffer. Suche genauer eingeben für weitere.` : null;
}

/** The search results without the packages already picked, in the server's order. */
export function withoutPicked<T extends { id: string }>(results: T[], picked: T[]): T[] {
    const pickedIds = new Set(picked.map((p) => p.id));
    return results.filter((r) => !pickedIds.has(r.id));
}
