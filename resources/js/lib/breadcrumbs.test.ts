import { afterEach, describe, expect, it, vi } from 'vitest';
import { appBase, toBreadcrumbs } from './breadcrumbs';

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

describe('appBase', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('cuts the origin off an absolute href given that origin', () => {
        expect(toBreadcrumbs([{ title: 'A', href: 'http://kontorfix.test/admin/x' }, { title: 'B', href: '' }], 'http://kontorfix.test')[0]?.to).toBe(
            '/admin/x',
        );
    });

    it('reads the origin from Ziggy.url, the way ziggy-js does', () => {
        vi.stubGlobal('Ziggy', { url: 'http://kontorfix.test/' });
        vi.stubGlobal('window', undefined);

        expect(appBase()).toBe('http://kontorfix.test');
    });

    it('is empty without Ziggy and without a window', () => {
        vi.stubGlobal('window', undefined);

        expect(appBase()).toBe('');
    });
});
