import type { LucideIcon } from 'lucide-vue-next';

export interface Auth {
    user: User;
    can?: {
        console: boolean;
        super: boolean;
    };
    /** Seconds until the password confirmation lapses; 0 when never confirmed. */
    confirmSecondsLeft: number;
}

export interface OrgScopeOption {
    id: string;
    name: string;
}

export interface RegistryTypeMeta {
    value: string;
    label: string;
    publish_based: boolean;
}

export interface NotificationEventMeta {
    value: string;
    label: string;
}

export interface OrgScope {
    active: string | null;
    organizations: OrgScopeOption[];
    canSelectAll: boolean;
}

/** One organization the portal switcher can navigate to, and the one it is showing. */
export interface SwitchableOrganization {
    name: string;
    slug: string;
}

/** Where each of the portal's three areas lives, as HandleInertiaRequests shares it. */
export interface PortalAreaPaths {
    packages: string;
    registries: string;
    // Task 7's organization-wide Einrichtung tab (`portal.setup`) — a third area rather than
    // a fourth tab of `registries`, since it addresses every registry the org-wide token can
    // reach at once rather than one.
    setup: string;
}

/**
 * The customer portal's header context, shared by HandleInertiaRequests on every request
 * that addresses a portal and null on every request that does not.
 */
export interface PortalContext {
    organization: SwitchableOrganization;
    /**
     * The portal's areas (spec §3, plus Task 7's Einrichtung tab), as paths the server built
     * from the routes. The header renders the navigation from these rather than assembling
     * `/c/…` itself.
     */
    areas: PortalAreaPaths;
    /** The viewer's OWN memberships whose portal is switched on — never a broader set. */
    switchable: SwitchableOrganization[];
    /**
     * The viewer is standing in a portal they are not a member of, which is the operator
     * branch of ResolvePortalContext and no other. Exactly `!may_mint_tokens`: one question
     * asked once on the server, so do not re-derive either of them here.
     */
    viewing_as_operator: boolean;
    /** Membership — the same question TokenController::store() answers before it mints. */
    may_mint_tokens: boolean;
    /**
     * Whether the publish ability may be offered for THIS organization: membership AND
     * `User::administers($id)`, the two clauses RegistryTokenPolicy::create() applies. Not
     * `auth.can.console`, which is true for an admin of any organization at all. Never true
     * where `may_mint_tokens` is false — the conjunction is what makes that hold for a
     * super-admin, whom administers() answers Admin for everywhere.
     */
    may_publish_tokens: boolean;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavItem {
    title: string;
    href: string;
    icon?: LucideIcon;
    isActive?: boolean;
    // A nested sub-menu (rendered via SidebarMenuSub) — e.g. "System" holding "E-Mail" and
    // "Storage". Only ever one level deep.
    children?: NavItem[];
}

export interface SharedData {
    [key: string]: unknown;
    name: string;
    auth: Auth;
    flash: {
        success?: string | null;
        plainTextToken?: string | null;
        plainApiKey?: string | null;
        apiKeyIssued?: { owner: string; expires_at: string | null } | null;
        incomingWebhookSecret?: string | null;
        incomingWebhookUrl?: string | null;
    };
    registrationEnabled?: boolean;
    appVersion?: string;
    serverToday: string;
    scope?: OrgScope | null;
    portal?: PortalContext | null;
    registryTypeMeta?: RegistryTypeMeta[];
    notificationEventMeta?: NotificationEventMeta[];
    ziggy: {
        location: string;
        url: string;
        port: null | number;
        defaults: Record<string, unknown>;
        routes: Record<string, string>;
    };
}

export interface User {
    id: string;
    name: string;
    email: string;
    role: 'admin' | 'maintainer' | 'member';
    is_super_admin?: boolean;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export type BreadcrumbItemType = BreadcrumbItem;
