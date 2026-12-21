// The shot list for the user documentation (docs.noix.dev/kontorfix), taken by run.mjs
// against the DemoSeeder world.
//
// Entry: { name, as, url, steps?, crop? }
//   name   kebab-case, becomes `<name>.png`
//   as     'admin' (Katja Nordmann, operator admin) or 'customer' (Heidi Bergmann, portal)
//   url    a path starting with `/`
//   steps  run in order after the page loads: { click }, { waitFor } or { scrollTo }, each a
//          Playwright selector. A click that matches several elements clicks the first.
//   crop   a selector: shoot only that element instead of the full page
//
// Show pages are addressed by UUIDs that change with every seed, so they are reached from
// their index page with a click on the demo record's name.
//
// Guest pages (GUEST_PATHS) are shot in the role's browser context before it signs in, and
// `/setup` before the demo data is seeded: the wizard only exists on an instance without users.

export const ROLES = ['admin', 'customer'];

export const GUEST_PATHS = ['/login', '/setup'];

export const STEP_KINDS = ['click', 'waitFor', 'scrollTo'];

// The tab's own label element: a count badge sits beside it, so match the label exactly.
const tab = (label) => ({ click: `main :text-is("${label}")` });
const open = (text) => ({ click: `main a:has-text("${text}")` });

/** @type {{ name: string, as: 'admin' | 'customer', url: string, steps?: Record<string, string>[], crop?: string }[]} */
export const shots = [
    // Installation and sign-in
    { name: 'setup-wizard', as: 'admin', url: '/setup' },
    { name: 'login', as: 'customer', url: '/login' },

    // Handbook: tour
    { name: 'dashboard', as: 'admin', url: '/dashboard' },

    // Packages
    { name: 'packages', as: 'admin', url: '/admin/packages' },
    { name: 'package-show', as: 'admin', url: '/admin/packages', steps: [open('nordlicht/shop-theme')] },
    {
        name: 'package-failed',
        as: 'admin',
        url: '/admin/packages',
        steps: [open('kraemer/produktkatalog')],
    },
    {
        name: 'package-sharing',
        as: 'admin',
        url: '/admin/packages',
        steps: [open('nordlicht/shop-theme'), tab('Freigaben')],
    },
    { name: 'package-create', as: 'admin', url: '/admin/packages/create' },
    { name: 'package-docker-tags', as: 'admin', url: '/admin/packages', steps: [open('nordlicht-site')] },

    // Registries
    { name: 'registries', as: 'admin', url: '/admin/groups' },
    {
        name: 'registry-packages',
        as: 'admin',
        url: '/admin/groups',
        steps: [open('Bergmann Kundenbereich'), tab('Pakete')],
    },
    {
        name: 'registry-domains',
        as: 'admin',
        url: '/admin/groups',
        steps: [open('Bergmann Kundenbereich'), tab('Domains')],
    },
    {
        name: 'registry-upstreams',
        as: 'admin',
        url: '/admin/groups',
        steps: [open('Nordlicht Intern'), tab('Upstreams')],
    },

    {
        name: 'registry-setup',
        as: 'admin',
        url: '/admin/groups',
        steps: [open('Nordlicht Intern'), tab('Einrichtung')],
    },

    // Customers
    { name: 'organizations', as: 'admin', url: '/admin/organizations' },
    {
        name: 'organization-settings',
        as: 'admin',
        url: '/admin/organizations',
        steps: [open('Bergmann Schreinerei')],
    },
    {
        name: 'organization-licences',
        as: 'admin',
        url: '/admin/organizations',
        steps: [open('Krämer & Söhne Elektrotechnik'), tab('Lizenzen')],
    },
    {
        name: 'organization-members',
        as: 'admin',
        url: '/admin/organizations',
        steps: [open('Bergmann Schreinerei'), tab('Mitglieder')],
    },

    // Tokens and API keys
    { name: 'tokens', as: 'admin', url: '/admin/tokens' },
    { name: 'token-create', as: 'admin', url: '/admin/tokens/create' },
    { name: 'settings-access-tokens', as: 'admin', url: '/settings/tokens' },
    { name: 'settings-api-keys', as: 'admin', url: '/settings/api-keys' },

    // Upstreams, mirrors, webhooks, notifications
    { name: 'upstreams', as: 'admin', url: '/admin/upstreams' },
    { name: 'mirror-sources', as: 'admin', url: '/admin/mirror-sources' },
    { name: 'webhooks', as: 'admin', url: '/admin/webhooks' },
    { name: 'notification-recipients', as: 'admin', url: '/admin/notification-recipients' },

    // Administration: configuration
    { name: 'admin-system', as: 'admin', url: '/admin/system' },
    { name: 'admin-mail', as: 'admin', url: '/admin/mail' },
    { name: 'admin-storage', as: 'admin', url: '/admin/storage' },
    { name: 'admin-oidc', as: 'admin', url: '/admin/oidc' },
    { name: 'retention', as: 'admin', url: '/admin/retention-policies' },

    // Administration: operations
    { name: 'status', as: 'admin', url: '/admin/status' },
    { name: 'activity', as: 'admin', url: '/admin/activity' },

    // Administration: security
    { name: 'settings-two-factor', as: 'admin', url: '/settings/two-factor' },
    { name: 'settings-passkeys', as: 'admin', url: '/settings/passkeys' },

    // Customer portal
    { name: 'portal-packages', as: 'customer', url: '/portal' },
    { name: 'portal-registries', as: 'customer', url: '/c/bergmann/registries' },
    {
        name: 'portal-registry',
        as: 'customer',
        url: '/c/bergmann/registries',
        steps: [open('Bergmann Kundenbereich')],
    },
    {
        name: 'portal-package',
        as: 'customer',
        url: '/c/bergmann/registries',
        steps: [open('Bergmann Kundenbereich'), tab('Pakete'), open('bergmann/terminbuchung')],
    },
    { name: 'portal-setup', as: 'customer', url: '/c/bergmann/setup' },
];

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Checks a shot list. Returns one message per problem; an empty array means valid.
 *
 * @param {unknown[]} list
 * @returns {string[]}
 */
export function validateShots(list) {
    const errors = [];
    const seen = new Set();

    list.forEach((shot, i) => {
        const label = `shot ${i} (${shot?.name ?? 'unnamed'})`;

        if (typeof shot?.name !== 'string' || !KEBAB.test(shot.name)) {
            errors.push(`${label}: name must be kebab-case`);
        } else if (seen.has(shot.name)) {
            errors.push(`${label}: duplicate name "${shot.name}"`);
        } else {
            seen.add(shot.name);
        }

        if (!ROLES.includes(shot?.as)) {
            errors.push(`${label}: as must be one of ${ROLES.join(', ')}, got "${shot?.as}"`);
        }

        if (typeof shot?.url !== 'string' || !shot.url.startsWith('/')) {
            errors.push(`${label}: url must be a path starting with "/"`);
        }

        if (shot?.crop !== undefined && (typeof shot.crop !== 'string' || shot.crop === '')) {
            errors.push(`${label}: crop must be a non-empty selector`);
        }

        if (shot?.steps !== undefined) {
            if (!Array.isArray(shot.steps)) {
                errors.push(`${label}: steps must be an array`);
            } else {
                shot.steps.forEach((step, j) => {
                    const keys = step && typeof step === 'object' ? Object.keys(step) : [];
                    const ok = keys.length === 1 && STEP_KINDS.includes(keys[0]) && typeof step[keys[0]] === 'string';

                    if (!ok) {
                        errors.push(`${label}: step ${j} must be one of ${STEP_KINDS.map((k) => `{ ${k}: selector }`).join(', ')}`);
                    }
                });
            }
        }
    });

    return errors;
}
