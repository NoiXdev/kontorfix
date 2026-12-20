import type { NavNode } from '@noix-dev/brix-vue';
import { describe, expect, it } from 'vitest';
import { consoleFooterNav, consoleNav } from './consoleNav';
import { navCurrent } from './navPath';

const titles = (nodes: NavNode[]) => nodes.map((n) => ('section' in n ? n.section : n.label));
const section = (nodes: NavNode[], name: string) => nodes.find((n) => 'section' in n && n.section === name);
const labelsIn = (nodes: NavNode[], name: string) => {
    const s = section(nodes, name);
    return s && 'section' in s ? s.children.map((c) => ('label' in c ? c.label : '')) : [];
};
const entry = (nodes: NavNode[], label: string) =>
    nodes.flatMap((n) => ('section' in n ? n.children : [n])).find((n) => 'label' in n && n.label === label);
const childLabels = (nodes: NavNode[], sectionName: string, label: string) => {
    const s = section(nodes, sectionName);
    const e = s && 'section' in s ? s.children.find((c) => 'label' in c && c.label === label) : undefined;
    return e && 'children' in e ? (e.children ?? []).map((c) => ('label' in c ? c.label : '')) : [];
};

describe('consoleNav', () => {
    it('gives an admin of a customer organisation the scoped console only', () => {
        const nav = consoleNav({ console: true, super: false }, '/portal');
        expect(titles(nav)).toEqual(['Übersicht', 'Registry', 'Zugriff', 'Portal']);
        expect(labelsIn(nav, 'Übersicht')).toEqual(['Dashboard']);
        expect(labelsIn(nav, 'Zugriff')).toEqual(['Tokens', 'Git-Tokens', 'Mirror-Quellen']);
    });

    it('names the registry list Registries, not Gruppen (V34)', () => {
        const nav = consoleNav({ console: true, super: false }, '/portal');
        expect(labelsIn(nav, 'Registry')).toEqual(['Pakete', 'Registries', 'Upstreams', 'Domains', 'Retention']);
    });

    it('gives a super user everything', () => {
        const nav = consoleNav({ console: true, super: true }, '/portal');
        expect(titles(nav)).toEqual(['Übersicht', 'Registry', 'Zugriff', 'Verwaltung', 'System', 'Portal']);
        expect(labelsIn(nav, 'Übersicht')).toEqual(['Dashboard', 'Status']);
        expect(labelsIn(nav, 'Zugriff')).toEqual(['Tokens', 'Git-Tokens', 'Mirror-Quellen', 'Webhooks', 'Benachrichtigungen']);
        expect(navCurrent(nav, '/admin/notification-recipients/create')).toBe('/admin/notification-recipients');
        expect(childLabels(nav, 'System', 'System')).toEqual(['Allgemein', 'E-Mail', 'Speicher']);
    });

    it('gives every row a destination, since a group row links nowhere in brix', () => {
        const leaves = (nodes: NavNode[]): NavNode[] =>
            nodes.flatMap((n) => ('section' in n ? leaves(n.children) : n.children?.length ? leaves(n.children) : [n]));
        const groups = (nodes: NavNode[]): NavNode[] =>
            nodes.flatMap((n) => ('section' in n ? groups(n.children) : n.children?.length ? [n, ...groups(n.children)] : []));
        const nav = consoleNav({ console: true, super: true }, '/portal');

        expect(leaves(nav).every((n) => 'to' in n && typeof n.to === 'string' && n.to !== '')).toBe(true);
        expect(groups(nav).every((n) => !('to' in n))).toBe(true);
        expect(entry(leaves(nav), 'Allgemein')).toMatchObject({ to: '/admin/system' });
    });

    it('gives the super user the Verwaltung section with one name per thing (V89)', () => {
        const nav = consoleNav({ console: true, super: true }, '/portal');
        expect(labelsIn(nav, 'Verwaltung')).toEqual(['Kunden', 'Nutzer', 'Robots', 'OIDC-Provider']);
        expect(navCurrent(nav, '/admin/oidc/abc/edit')).toBe('/admin/oidc');
    });

    it('shows no Verwaltung section to an organization admin', () => {
        expect(titles(consoleNav({ console: true, super: false }, '/portal'))).not.toContain('Verwaltung');
    });

    it('links the portal entry to the given home', () => {
        expect(entry(consoleNav({ console: true, super: false }, '/portal'), 'Kundenportal')).toMatchObject({ to: '/portal' });
    });
});

it('pins the console paths', () => {
    const paths = (nodes: NavNode[]): string[] =>
        nodes.flatMap((n) => {
            if ('section' in n) {
                return paths(n.children);
            }

            return 'children' in n && n.children?.length ? paths(n.children) : [n.to as string];
        });

    expect(paths(consoleNav({ console: true, super: true }, '/portal'))).toEqual([
        '/dashboard',
        '/admin/status',
        '/admin/packages',
        '/admin/groups',
        '/admin/upstreams',
        '/admin/domains',
        '/admin/retention-policies',
        '/admin/tokens',
        '/admin/git-credentials',
        '/admin/mirror-sources',
        '/admin/webhooks',
        '/admin/notification-recipients',
        '/admin/organizations',
        '/admin/users',
        '/admin/robots',
        '/admin/oidc',
        '/admin/system',
        '/admin/mail',
        '/admin/storage',
        '/admin/oci/sweeper',
        '/admin/activity',
        // The portal entry closes the list.
        '/portal',
    ]);
});

describe('consoleFooterNav', () => {
    it('shows the footer tools to super users only', () => {
        expect(consoleFooterNav({ console: true, super: false }).map((n) => ('label' in n ? n.label : ''))).toEqual(['Projekt-Repository']);
        expect(consoleFooterNav({ console: true, super: true }).map((n) => ('label' in n ? n.label : ''))).toEqual([
            'API-Browser',
            'Queue (Horizon)',
            'Projekt-Repository',
        ]);
    });
});
