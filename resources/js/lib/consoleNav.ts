import type { NavNode } from '@noix-dev/brix-vue';
import {
    Activity,
    BellRing,
    BookOpen,
    Bot,
    Boxes,
    Building2,
    CloudDownload,
    Database,
    DatabaseZap,
    Fingerprint,
    Folder,
    Gauge,
    GitBranch,
    Globe,
    History,
    KeyRound,
    LayoutGrid,
    Mail as MailIcon,
    Package,
    Recycle,
    ScrollText,
    Settings as SettingsIcon,
    Users,
    Webhook,
} from 'lucide-vue-next';

type Can = { console: boolean; super: boolean };

// The navigation follows the server-computed capabilities:
//   - console: any organization admin/maintainer — sees the scoped registry surface.
//   - super:   the global super-admin — additionally sees instance-wide administration.
// Anyone without console access (a plain member) sees only the portal.
//
// Both portal links point at `portalHome` (the `portal.home` route) rather than at a /c/{orgSlug}
// address: the portal is addressed by organization now, and the navigation has no organization in
// hand — that route resolves the signed-in user's own home organization and redirects there.
export function consoleNav(can: Can, portalHome: string): NavNode[] {
    // Anyone without console access (plain members) sees exclusively the portal.
    if (!can.console) {
        return [{ section: 'Portal', children: [{ label: 'Portal', to: portalHome, icon: Boxes }] }];
    }

    // Organization admins & maintainers.
    const nav: NavNode[] = [
        {
            section: 'Übersicht',
            children: [
                { label: 'Dashboard', to: '/dashboard', icon: LayoutGrid },
                // Instance health is a super-admin surface.
                ...(can.super ? [{ label: 'Status', to: '/admin/status', icon: Activity }] : []),
            ],
        },
        {
            section: 'Registry',
            children: [
                { label: 'Pakete', to: '/admin/packages', icon: Package },
                { label: 'Registries', to: '/admin/groups', icon: Boxes },
                { label: 'Upstreams', to: '/admin/upstreams', icon: CloudDownload },
                { label: 'Domains', to: '/admin/domains', icon: Globe },
                // Org admins see the PUBLISHED policies read-only; the operator manages them.
                { label: 'Retention', to: '/admin/retention-policies', icon: History },
            ],
        },
        {
            section: 'Zugriff',
            children: [
                { label: 'Tokens', to: '/admin/tokens', icon: KeyRound },
                { label: 'Git-Tokens', to: '/admin/git-credentials', icon: GitBranch },
                { label: 'Mirror-Quellen', to: '/admin/mirror-sources', icon: DatabaseZap },
                // Outgoing webhooks are instance-wide config — super-admin only.
                ...(can.super ? [{ label: 'Webhooks', to: '/admin/webhooks', icon: Webhook }] : []),
                // The digest recipients are instance-wide config too — super-admin only (V55).
                ...(can.super ? [{ label: 'Benachrichtigungen', to: '/admin/notification-recipients', icon: BellRing }] : []),
            ],
        },
    ];

    // Super-admin only: instance-wide, security-/infrastructure-critical administration.
    if (can.super) {
        nav.push({
            section: 'Verwaltung',
            children: [
                { label: 'Kunden', to: '/admin/organizations', icon: Building2 },
                { label: 'Nutzer', to: '/admin/users', icon: Users },
                { label: 'Robots', to: '/admin/robots', icon: Bot },
                { label: 'OIDC-Provider', to: '/admin/oidc', icon: Fingerprint },
            ],
        });

        nav.push({
            section: 'System',
            children: [
                {
                    label: 'System',
                    icon: SettingsIcon,
                    // E-Mail and Speicher live in here as a sub-menu: both are instance-wide
                    // settings pages one step below "System" in the console's own hierarchy,
                    // and flattening them alongside it crowded the section for what is, day
                    // to day, rarely touched configuration.
                    // A brix group's own `to` is never drawn (the group row only opens and
                    // shuts), so the System page itself is the group's first row.
                    children: [
                        { label: 'Allgemein', to: '/admin/system', icon: SettingsIcon },
                        { label: 'E-Mail', to: '/admin/mail', icon: MailIcon },
                        { label: 'Speicher', to: '/admin/storage', icon: Database },
                    ],
                },
                { label: 'Speicherbereinigung', to: '/admin/oci/sweeper', icon: Recycle },
                { label: 'Aktivität', to: '/admin/activity', icon: ScrollText },
            ],
        });
    }

    nav.push({ section: 'Portal', children: [{ label: 'Kundenportal', to: portalHome, icon: Package }] });

    return nav;
}

export function consoleFooterNav(can: Can): NavNode[] {
    const items: NavNode[] = [{ label: 'Projekt-Repository', to: 'https://github.com/NoiXdev/kontorfix', icon: Folder }];

    // Horizon and the API browser are their own (non-Inertia) pages → real browser links.
    // Only reachable while authenticated (the app shell requires a session) and gated
    // server-side. Both surface instance internals, so they are shown to the super-admin only.
    if (can.super) {
        items.unshift({ label: 'API-Browser', to: '/docs/api', icon: BookOpen }, { label: 'Queue (Horizon)', to: '/horizon', icon: Gauge });
    }

    return items;
}
