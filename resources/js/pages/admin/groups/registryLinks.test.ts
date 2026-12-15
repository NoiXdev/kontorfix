import { INSTANCE_OPERATOR_DOMAIN_SENTENCE } from '@/components/kontorfix/dockerSetup';
import { describe, expect, it } from 'vitest';
import {
    DOMAIN_COPY,
    REMOVE_DOMAIN_FAILED,
    REMOVE_UPSTREAM_FAILED,
    removeDomainDialog,
    removeUpstreamDialog,
    UPSTREAM_COPY,
    UPSTREAM_POLICY_OPTIONS,
    UPSTREAM_TYPES,
    upstreamPolicyLabel,
    upstreamTypeOptions,
} from './registryLinks';

describe('DOMAIN_COPY', () => {
    it('keeps the Domains tab’s strings as they stood', () => {
        expect(DOMAIN_COPY).toEqual({
            hostname: 'Hostname',
            hostnamePlaceholder: 'packages.example.test',
            add: 'Hinzufügen',
            empty: 'Keine Domains hinterlegt.',
            remove: 'Domain entfernen',
            operatorOnly: 'Neue Hostnamen werden vom Betreiber der Instanz eingetragen — ein Hostname gilt instanzweit.',
        });
    });

    it('takes the operator sentence from the Docker note’s module, so the two never drift', () => {
        expect(DOMAIN_COPY.operatorOnly).toBe(INSTANCE_OPERATOR_DOMAIN_SENTENCE);
    });
});

describe('removeDomainDialog', () => {
    it('asks before a domain goes and says the registry stops answering under it', () => {
        expect(removeDomainDialog('packages.acme.test')).toEqual({
            title: 'Domain entfernen?',
            subject: 'packages.acme.test',
            description: 'Die Registry antwortet danach nicht mehr unter diesem Hostnamen.',
            confirmLabel: 'Entfernen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('has a sentence for a refused removal', () => {
        expect(REMOVE_DOMAIN_FAILED).toBe('Die Domain konnte nicht entfernt werden.');
    });
});

describe('UPSTREAM_COPY', () => {
    it('keeps the Upstreams tab’s strings as they stood', () => {
        expect(UPSTREAM_COPY).toEqual({
            type: 'Typ',
            url: 'URL',
            urlPlaceholder: 'https://repo.packagist.org',
            policy: 'Policy',
            priority: 'Priorität',
            authToken: 'Auth-Token',
            authTokenPlaceholder: 'für private Upstreams',
            add: 'Hinzufügen',
            empty: 'Keine Upstreams konfiguriert.',
            remove: 'Upstream entfernen',
        });
    });
});

describe('upstreamPolicyLabel', () => {
    it('names the policy as the upstream pages do (V43)', () => {
        expect(upstreamPolicyLabel('proxy')).toBe('Proxy');
        expect(upstreamPolicyLabel('strict')).toBe('Strict');
    });

    it('offers the two policies as words, proxy first', () => {
        expect(UPSTREAM_POLICY_OPTIONS).toEqual([
            { value: 'proxy', label: 'Proxy' },
            { value: 'strict', label: 'Strict' },
        ]);
    });
});

describe('upstreamTypeOptions', () => {
    it('offers the three types the tab offered, in that order', () => {
        expect(UPSTREAM_TYPES).toEqual(['composer', 'npm', 'python']);
    });

    it('labels each with the registry type label it is given', () => {
        const labels: Record<string, string> = { composer: 'Composer', npm: 'npm', python: 'Python', docker: 'Docker' };
        expect(upstreamTypeOptions((type) => labels[type])).toEqual([
            { value: 'composer', label: 'Composer' },
            { value: 'npm', label: 'npm' },
            { value: 'python', label: 'Python' },
        ]);
    });
});

describe('removeUpstreamDialog', () => {
    it('asks before an upstream goes and names it by its URL', () => {
        expect(removeUpstreamDialog('https://repo.packagist.org')).toEqual({
            title: 'Upstream entfernen?',
            subject: 'https://repo.packagist.org',
            description: 'Die Registry fragt diesen Upstream danach nicht mehr an.',
            confirmLabel: 'Entfernen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('has a sentence for a refused removal', () => {
        expect(REMOVE_UPSTREAM_FAILED).toBe('Der Upstream konnte nicht entfernt werden.');
    });
});
