/**
 * The words of the domains page (V47): the lead, the columns, the add dialog, the operator hint
 * and the removal question. No brix import here: the page hands these to brix components, and the
 * sentences stay testable on their own. Every visible word says "Registry", never "Gruppe" (V34);
 * routes and props keep their group names.
 */

import { INSTANCE_OPERATOR_DOMAIN_SENTENCE } from '@/components/kontorfix/dockerSetup';

export const DOMAINS_COPY = {
    title: 'Domains',
    add: 'Domain hinzufügen',
    columns: {
        hostname: 'Hostname',
        group: 'Registry',
    },
    filterLabel: 'Domains filtern',
    searchPlaceholder: 'Suchen…',
    searchLabel: 'Nach Hostname suchen',
    registryFilter: 'Registry',
    reset: 'Zurücksetzen',
    empty: 'Noch keine Domains angelegt.',
    filteredEmpty: 'Keine Treffer für diese Filter.',
    removeLabel: 'Domain entfernen',
    // Attaching a hostname is operator-only (a hostname is an instance-wide claim), so anyone
    // else reads this sentence as a hint. The first half is shared with the Docker note.
    operatorOnly: `${INSTANCE_OPERATOR_DOMAIN_SENTENCE} Bitte wenden Sie sich an den Betreiber.`,
    dialog: {
        registry: 'Registry',
        hostname: 'Hostname',
        hostnamePlaceholder: 'packages.kunde.de',
        registryPlaceholder: 'Bitte wählen',
        cancel: 'Abbrechen',
        create: 'Anlegen',
    },
} as const;

/** The lead, split around the address so the page can draw the address as code. */
export function domainsLead(): { before: string; code: string; after: string } {
    return {
        before: 'Eine Registry ist unter ',
        code: 'https://<Hostname>/',
        after: ' erreichbar, sobald DNS und Reverse-Proxy auf diesen Host zeigen.',
    };
}

/** The count in the filter bar: "2 Domains" with nothing filtered out, "1 von 2" otherwise. */
export function domainCountLabel(shown: number, total: number): string {
    if (shown !== total) {
        return `${shown} von ${total}`;
    }
    return total === 1 ? '1 Domain' : `${total} Domains`;
}

/** The question before a domain goes (V47): the hostname is the subject, the address that falls away is named. */
export function removeDomainPageDialog(
    hostname: string,
    registry: string | null,
): { title: string; subject: string; description: string; confirmLabel: string; cancelLabel: string } {
    return {
        title: 'Domain wirklich entfernen?',
        subject: hostname,
        description:
            registry === null
                ? `Danach ist unter https://${hostname}/ keine Registry mehr erreichbar.`
                : `Die Registry „${registry}“ ist danach unter https://${hostname}/ nicht mehr erreichbar. Unter ihrer Standard-Adresse bleibt sie erreichbar.`,
        confirmLabel: 'Entfernen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails a domain's removal. */
export const REMOVE_DOMAIN_PAGE_FAILED = 'Die Domain konnte nicht entfernt werden.';
