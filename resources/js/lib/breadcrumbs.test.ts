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
});
