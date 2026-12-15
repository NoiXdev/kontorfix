import type { UserMenuItem } from '@noix-dev/brix-vue';

// The shells handle `select`: `logout` posts to the logout route.
export function userMenuItems(): UserMenuItem[] {
    return [
        { kind: 'link', id: 'settings', label: 'Einstellungen', to: '/settings/profile' },
        { kind: 'action', id: 'logout', label: 'Abmelden' },
    ];
}
