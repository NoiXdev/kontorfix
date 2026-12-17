import { INSTANCE_OPERATOR_DOMAIN_SENTENCE } from '@/components/kontorfix/dockerSetup';
import { describe, expect, it } from 'vitest';
import { DOMAINS_COPY, REMOVE_DOMAIN_PAGE_FAILED, domainCountLabel, domainsLead, removeDomainPageDialog } from './domains';

describe('removeDomainPageDialog', () => {
    it('names the hostname and says which address falls away and which stays', () => {
        expect(removeDomainPageDialog('packages.acme-intern.test', 'Interne Pakete')).toEqual({
            title: 'Domain wirklich entfernen?',
            subject: 'packages.acme-intern.test',
            description:
                'Die Registry „Interne Pakete“ ist danach unter https://packages.acme-intern.test/ nicht mehr erreichbar. Unter ihrer Standard-Adresse bleibt sie erreichbar.',
            confirmLabel: 'Entfernen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('leaves the registry out when the domain has none', () => {
        expect(removeDomainPageDialog('packages.acme-intern.test', null).description).toBe(
            'Danach ist unter https://packages.acme-intern.test/ keine Registry mehr erreichbar.',
        );
    });
});

describe('REMOVE_DOMAIN_PAGE_FAILED', () => {
    it('has a sentence for a refused or failed removal', () => {
        expect(REMOVE_DOMAIN_PAGE_FAILED).toBe('Die Domain konnte nicht entfernt werden.');
    });
});

describe('domainsLead', () => {
    it('splits the lead around the address, which is drawn as code', () => {
        expect(domainsLead()).toEqual({
            before: 'Eine Registry ist unter ',
            code: 'https://<Hostname>/',
            after: ' erreichbar, sobald DNS und Reverse-Proxy auf diesen Host zeigen.',
        });
    });
});

describe('DOMAINS_COPY', () => {
    it('words the page', () => {
        expect(DOMAINS_COPY).toMatchObject({
            title: 'Domains',
            add: 'Domain hinzufügen',
            empty: 'Noch keine Domains angelegt.',
            columns: { hostname: 'Hostname', group: 'Registry' },
            registryFilter: 'Registry',
        });
    });

    it('words the add dialog', () => {
        expect(DOMAINS_COPY.dialog).toEqual({
            registry: 'Registry',
            hostname: 'Hostname',
            hostnamePlaceholder: 'packages.kunde.de',
            registryPlaceholder: 'Bitte wählen',
            cancel: 'Abbrechen',
            create: 'Anlegen',
        });
    });

    it('reads the operator hint exactly as the page did, from the Docker note’s module', () => {
        expect(DOMAINS_COPY.operatorOnly).toBe(`${INSTANCE_OPERATOR_DOMAIN_SENTENCE} Bitte wenden Sie sich an den Betreiber.`);
        expect(DOMAINS_COPY.operatorOnly).toBe(
            'Neue Hostnamen werden vom Betreiber der Instanz eingetragen — ein Hostname gilt instanzweit. Bitte wenden Sie sich an den Betreiber.',
        );
    });

    it('says Registry, never Gruppe (V34)', () => {
        expect(JSON.stringify(DOMAINS_COPY)).not.toContain('Gruppe');
        expect(JSON.stringify(domainsLead())).not.toContain('Gruppe');
    });
});

describe('domainCountLabel', () => {
    it('counts the domains, or says how many of them match', () => {
        expect(domainCountLabel(2, 2)).toBe('2 Domains');
        expect(domainCountLabel(1, 1)).toBe('1 Domain');
        expect(domainCountLabel(1, 2)).toBe('1 von 2');
    });
});
