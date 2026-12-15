/** Pure logic of the first-run setup wizard (pages/setup/Wizard.vue). */

export type WizardStepKey = 'admin' | 'organization' | 'mail' | 'storage';

export interface WizardStep {
    key: WizardStepKey;
    title: string;
    fields: readonly string[];
}

export const WIZARD_STEPS: readonly WizardStep[] = [
    {
        key: 'admin',
        title: 'Administrator',
        fields: ['admin_name', 'admin_email', 'admin_password', 'admin_password_confirmation'],
    },
    {
        key: 'organization',
        title: 'Organisation & Registry',
        fields: ['organization_name', 'registry_name', 'registry_slug', 'registry_public'],
    },
    {
        key: 'mail',
        title: 'E-Mail',
        fields: [
            'mailer',
            'from_address',
            'from_name',
            'smtp_host',
            'smtp_port',
            'smtp_username',
            'smtp_password',
            'smtp_encryption',
            'postal_domain',
            'postal_key',
        ],
    },
    {
        key: 'storage',
        title: 'Speicher',
        fields: [
            'storage_driver',
            'storage_key',
            'storage_secret',
            'storage_region',
            'storage_bucket',
            'storage_endpoint',
            'storage_url',
            'storage_use_path_style',
        ],
    },
];

/** Derives a registry slug from its name: lower case, non-alphanumerics to `-`, trimmed of `-`. */
export function deriveSlug(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/** The first step that owns any of the errored fields, or null when none does. */
export function stepOfFirstError(errors: Record<string, string>): number | null {
    const keys = Object.keys(errors);
    const index = WIZARD_STEPS.findIndex((s) => s.fields.some((f) => keys.includes(f)));

    return index === -1 ? null : index;
}

/**
 * The registry URL template with both slugs filled in. The organization segment is named
 * rather than guessed, because the server derives that slug from the organization's name.
 */
export function registryUrlPreview(template: string, slug: string): string {
    return template.replace('{organization}', '<organisation>').replace('{registry}', slug || 'slug');
}

function isEmpty(value: unknown): boolean {
    return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

/**
 * The required fields of a step that are empty. Mirrors the `required` rules of
 * StoreSetupRequest and its ValidatesMailSettings trait. During the wizard nothing is stored,
 * so `postal_key` counts as required for the postal mailer.
 */
export function missingRequired(step: number, form: Record<string, unknown>): string[] {
    let required: string[] = [];

    switch (WIZARD_STEPS[step]?.key) {
        case 'admin':
            required = ['admin_name', 'admin_email', 'admin_password'];
            break;
        case 'organization':
            required = ['organization_name', 'registry_name', 'registry_slug'];
            break;
        case 'mail':
            required = ['mailer'];
            if (form.mailer === 'smtp') {
                required.push('smtp_host', 'smtp_port');
            } else if (form.mailer === 'postal') {
                required.push('postal_domain', 'postal_key');
            }
            break;
        case 'storage':
            required = ['storage_driver'];
            if (form.storage_driver === 's3') {
                required.push('storage_key', 'storage_secret', 'storage_region', 'storage_bucket');
            }
            break;
    }

    return required.filter((field) => isEmpty(form[field]));
}
