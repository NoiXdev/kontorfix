/** Pure logic of the first-run setup wizard (pages/setup/Wizard.vue). */

import type { StepperStep } from '@noix-dev/brix-vue';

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

/** The message under a required field that is still empty when „Weiter“ is pressed. */
export const REQUIRED_MESSAGE = 'Bitte füllen Sie dieses Feld aus.';

/** The client-side errors for the given missing fields, keyed like the server's. */
export function requiredErrors(missing: readonly string[]): Record<string, string> {
    return Object.fromEntries(missing.map((field) => [field, REQUIRED_MESSAGE]));
}

/**
 * The steps for brix `Stepper`. Earlier steps are `done` (or `error` when the server rejected
 * one of their fields), so the stepper makes them buttons; the current step is `current` and
 * later steps are `upcoming`, even with errors, so they are never reachable by a click.
 */
export function wizardSteps(current: number, errors: Record<string, string>): StepperStep[] {
    const keys = Object.keys(errors);

    return WIZARD_STEPS.map((step, index) => {
        let state: StepperStep['state'] = 'upcoming';

        if (index === current) {
            state = 'current';
        } else if (index < current) {
            state = step.fields.some((f) => keys.includes(f)) ? 'error' : 'done';
        }

        return { id: step.key, label: step.title, state };
    });
}

/** Only a step before the current one can be chosen; forward goes through „Weiter“ alone. */
export function canSelectStep(target: number, current: number): boolean {
    return target >= 0 && target < current;
}

/** The form fields the test mail sends: a change to any of them makes its result stale. */
export const MAIL_TEST_FIELDS = [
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
] as const;
