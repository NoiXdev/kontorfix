/**
 * The words of the registry page's Domains and Upstreams tabs (V42, V43): the strings the tabs
 * carried, the removal questions, and the upstream type and policy as words.
 *
 * No brix import and no `route()`: this module is plain data, tested by vitest.
 */

import { INSTANCE_OPERATOR_DOMAIN_SENTENCE } from '@/components/kontorfix/dockerSetup';

/** The Domains tab's strings, as they stood. */
export const DOMAIN_COPY = {
    hostname: 'Hostname',
    hostnamePlaceholder: 'packages.example.test',
    add: 'Hinzufügen',
    empty: 'Keine Domains hinterlegt.',
    remove: 'Domain entfernen',
    // Attaching a hostname is operator-only (a hostname is an instance-wide claim), so anyone
    // else reads this sentence in place of the form. Shared with the Einrichtung tab's Docker note.
    operatorOnly: INSTANCE_OPERATOR_DOMAIN_SENTENCE,
} as const;

/** The question before a domain leaves the registry (V42). */
export function removeDomainDialog(hostname: string): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    return {
        title: 'Domain entfernen?',
        subject: hostname,
        description: 'Die Registry antwortet danach nicht mehr unter diesem Hostnamen.',
        confirmLabel: 'Entfernen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails a domain's removal. */
export const REMOVE_DOMAIN_FAILED = 'Die Domain konnte nicht entfernt werden.';

/**
 * The Upstreams tab's strings, as they stood. The token field's "(optional)" is drawn by the
 * brix field, so the label itself is "Auth-Token".
 */
export const UPSTREAM_COPY = {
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
} as const;

export type UpstreamPolicy = 'proxy' | 'strict';

/** The policy as a word, as on the upstream pages (V43). */
export function upstreamPolicyLabel(policy: UpstreamPolicy): string {
    return policy === 'strict' ? 'Strict' : 'Proxy';
}

/** The policy choices of the add form, in the order the tab offered them. */
export const UPSTREAM_POLICY_OPTIONS: { value: UpstreamPolicy; label: string }[] = (['proxy', 'strict'] as const).map((value) => ({
    value,
    label: upstreamPolicyLabel(value),
}));

/** The types the tab offers an upstream for, in the order it offered them. */
export const UPSTREAM_TYPES = ['composer', 'npm', 'python'] as const;

export type UpstreamType = (typeof UPSTREAM_TYPES)[number];

/**
 * The type choices of the add form. The labels are the registry types' own (the PackageType
 * enum, shared via Inertia), handed in by the caller.
 */
export function upstreamTypeOptions(label: (type: string) => string): { value: UpstreamType; label: string }[] {
    return UPSTREAM_TYPES.map((value) => ({ value, label: label(value) }));
}

/** The question before an upstream leaves the registry (V42). */
export function removeUpstreamDialog(url: string): {
    title: string;
    subject: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
} {
    return {
        title: 'Upstream entfernen?',
        subject: url,
        description: 'Die Registry fragt diesen Upstream danach nicht mehr an.',
        confirmLabel: 'Entfernen',
        cancelLabel: 'Abbrechen',
    };
}

/** The dialog's answer when the server refuses or fails an upstream's removal. */
export const REMOVE_UPSTREAM_FAILED = 'Der Upstream konnte nicht entfernt werden.';
