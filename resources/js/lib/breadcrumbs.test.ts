import { describe, expect, it } from 'vitest';
import { toBreadcrumbs } from './breadcrumbs';

describe('toBreadcrumbs', () => {
    it('maps title and href, and leaves the current page without a link', () => {
        expect(
            toBreadcrumbs([
                { title: 'Pakete', href: '/admin/packages' },
                { title: 'acme/core', href: '/admin/packages/01a0' },
            ]),
        ).toEqual([{ label: 'Pakete', to: '/admin/packages' }, { label: 'acme/core' }]);
    });

    it('gives a single crumb no link', () => {
        expect(toBreadcrumbs([{ title: 'System', href: '/admin/system' }])).toEqual([{ label: 'System' }]);
    });

    it('gives nothing for nothing', () => {
        expect(toBreadcrumbs([])).toEqual([]);
    });

    it('cuts our own origin off an absolute link, so it stays an Inertia visit', () => {
        expect(
            toBreadcrumbs(
                [
                    { title: 'Kunden', href: 'https://kontorfix.test/admin/organizations?sort=name' },
                    { title: 'Start', href: 'https://kontorfix.test' },
                    { title: 'Acme', href: 'https://kontorfix.test/admin/organizations/1' },
                ],
                'https://kontorfix.test',
            ),
        ).toEqual([{ label: 'Kunden', to: '/admin/organizations?sort=name' }, { label: 'Start', to: '/' }, { label: 'Acme' }]);
    });

    it('leaves another origin, and a host that only starts like ours, as they are', () => {
        expect(
            toBreadcrumbs(
                [
                    { title: 'Docs', href: 'https://docs.example.org/x' },
                    { title: 'Look-alike', href: 'https://kontorfix.test.evil.org/x' },
                    { title: 'Here', href: '/here' },
                ],
                'https://kontorfix.test',
            ),
        ).toEqual([
            { label: 'Docs', to: 'https://docs.example.org/x' },
            { label: 'Look-alike', to: 'https://kontorfix.test.evil.org/x' },
            { label: 'Here' },
        ]);
    });
});
