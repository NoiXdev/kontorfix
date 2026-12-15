import { describe, expect, it } from 'vitest';
import {
    canSelectStep,
    deriveSlug,
    MAIL_TEST_FIELDS,
    missingRequired,
    registryUrlPreview,
    requiredErrors,
    stepOfFirstError,
    WIZARD_STEPS,
    wizardSteps,
} from './setupWizard';

describe('deriveSlug', () => {
    it('lowercases and replaces runs of non-alphanumerics with a dash', () => {
        expect(deriveSlug('Interne Pakete')).toBe('interne-pakete');
        expect(deriveSlug('A  &  B__C')).toBe('a-b-c');
    });

    it('trims leading and trailing dashes', () => {
        expect(deriveSlug('  --Hello!  ')).toBe('hello');
    });

    it('returns an empty string when nothing alphanumeric is left', () => {
        expect(deriveSlug('')).toBe('');
        expect(deriveSlug('---')).toBe('');
    });
});

describe('WIZARD_STEPS', () => {
    it('has the four steps with their German titles', () => {
        expect(WIZARD_STEPS.map((s) => s.key)).toEqual(['admin', 'organization', 'mail', 'storage']);
        expect(WIZARD_STEPS.map((s) => s.title)).toEqual(['Administrator', 'Organisation & Registry', 'E-Mail', 'Speicher']);
    });

    it('lists the fields that used to be missing', () => {
        expect(WIZARD_STEPS[0].fields).toContain('admin_password_confirmation');
        expect(WIZARD_STEPS[1].fields).toContain('registry_public');
        expect(WIZARD_STEPS[3].fields).toContain('storage_use_path_style');
    });

    it('assigns no field to two steps', () => {
        const all = WIZARD_STEPS.flatMap((s) => [...s.fields]);
        expect(new Set(all).size).toBe(all.length);
    });
});

describe('stepOfFirstError', () => {
    it('returns null without errors or for unknown fields', () => {
        expect(stepOfFirstError({})).toBeNull();
        expect(stepOfFirstError({ token: 'x' })).toBeNull();
    });

    it('maps a field to the step that owns it', () => {
        expect(stepOfFirstError({ admin_email: 'x' })).toBe(0);
        expect(stepOfFirstError({ registry_slug: 'x' })).toBe(1);
        expect(stepOfFirstError({ smtp_host: 'x' })).toBe(2);
        expect(stepOfFirstError({ storage_bucket: 'x' })).toBe(3);
    });

    it('jumps to the earliest step when several have errors', () => {
        expect(stepOfFirstError({ storage_key: 'x', organization_name: 'x' })).toBe(1);
    });

    it('covers the fields that used to be unowned', () => {
        expect(stepOfFirstError({ admin_password_confirmation: 'x' })).toBe(0);
        expect(stepOfFirstError({ registry_public: 'x' })).toBe(1);
        expect(stepOfFirstError({ storage_use_path_style: 'x' })).toBe(3);
    });
});

describe('registryUrlPreview', () => {
    const template = 'https://registry.example/{organization}/{registry}';

    it('substitutes the organization placeholder and the slug', () => {
        expect(registryUrlPreview(template, 'interne-pakete')).toBe('https://registry.example/<organisation>/interne-pakete');
    });

    it('falls back to "slug" when the slug is empty', () => {
        expect(registryUrlPreview(template, '')).toBe('https://registry.example/<organisation>/slug');
    });
});

describe('missingRequired', () => {
    it('lists the empty admin fields', () => {
        expect(missingRequired(0, {})).toEqual(['admin_name', 'admin_email', 'admin_password']);
        expect(missingRequired(0, { admin_name: 'A', admin_email: 'a@b.de', admin_password: 'x' })).toEqual([]);
    });

    it('treats whitespace-only values as empty', () => {
        expect(missingRequired(0, { admin_name: '  ', admin_email: 'a@b.de', admin_password: 'x' })).toEqual(['admin_name']);
    });

    it('treats null as empty and the number 0 as a value', () => {
        expect(missingRequired(0, { admin_name: null, admin_email: 'a@b.de', admin_password: 'x' })).toEqual(['admin_name']);
        expect(missingRequired(0, { admin_name: 0, admin_email: 'a@b.de', admin_password: 'x' })).toEqual([]);
    });

    it('lists the empty organization fields', () => {
        expect(missingRequired(1, {})).toEqual(['organization_name', 'registry_name', 'registry_slug']);
        expect(missingRequired(1, { organization_name: 'O', registry_name: 'R', registry_slug: 'r' })).toEqual([]);
    });

    it('requires nothing extra for the log mailer', () => {
        expect(missingRequired(2, { mailer: 'log' })).toEqual([]);
    });

    it('requires host and port for smtp, but not username, password or encryption', () => {
        expect(missingRequired(2, { mailer: 'smtp', smtp_host: '', smtp_port: '' })).toEqual(['smtp_host', 'smtp_port']);
        expect(missingRequired(2, { mailer: 'smtp', smtp_host: 'mail.x', smtp_port: 587 })).toEqual([]);
        expect(missingRequired(2, { mailer: 'smtp', smtp_host: 'mail.x', smtp_port: '587', smtp_encryption: '' })).toEqual([]);
    });

    it('requires domain and key for postal, and ignores stale smtp values', () => {
        expect(missingRequired(2, { mailer: 'postal', smtp_host: '' })).toEqual(['postal_domain', 'postal_key']);
        expect(missingRequired(2, { mailer: 'postal', postal_domain: 'https://p.x', postal_key: 'k' })).toEqual([]);
    });

    it('requires nothing for the local driver, even with empty s3 fields', () => {
        expect(missingRequired(3, { storage_driver: 'local', storage_key: '' })).toEqual([]);
    });

    it('requires key, secret, region and bucket for s3, but not endpoint or url', () => {
        expect(missingRequired(3, { storage_driver: 's3' })).toEqual(['storage_key', 'storage_secret', 'storage_region', 'storage_bucket']);
        expect(missingRequired(3, { storage_driver: 's3', storage_key: 'k', storage_secret: 's', storage_region: 'r', storage_bucket: 'b' })).toEqual(
            [],
        );
    });

    it('returns nothing for an unknown step', () => {
        expect(missingRequired(9, {})).toEqual([]);
    });
});

describe('wizardSteps', () => {
    it('marks earlier steps done, the current one current and later ones upcoming', () => {
        expect(wizardSteps(1, {}).map((s) => s.state)).toEqual(['done', 'current', 'upcoming', 'upcoming']);
        expect(wizardSteps(0, {}).map((s) => s.state)).toEqual(['current', 'upcoming', 'upcoming', 'upcoming']);
    });

    it('labels each step with its title and keys it by the step key', () => {
        const steps = wizardSteps(0, {});
        expect(steps.map((s) => s.label)).toEqual(WIZARD_STEPS.map((s) => s.title));
        expect(steps.map((s) => s.id)).toEqual(WIZARD_STEPS.map((s) => s.key));
    });

    it('marks an earlier step with a server error as error, but never a later one', () => {
        const errors = { admin_email: 'x', storage_bucket: 'y' };
        expect(wizardSteps(2, errors).map((s) => s.state)).toEqual(['error', 'done', 'current', 'upcoming']);
    });
});

describe('canSelectStep', () => {
    it('allows only steps before the current one', () => {
        expect(canSelectStep(0, 2)).toBe(true);
        expect(canSelectStep(1, 2)).toBe(true);
        expect(canSelectStep(2, 2)).toBe(false);
        expect(canSelectStep(3, 2)).toBe(false);
        expect(canSelectStep(-1, 2)).toBe(false);
    });
});

describe('MAIL_TEST_FIELDS', () => {
    it('lists every form field the test mail sends', () => {
        expect([...MAIL_TEST_FIELDS]).toEqual([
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
        ]);
    });
});

describe('requiredErrors', () => {
    it('gives each missing field the German required message', () => {
        expect(requiredErrors(['admin_name', 'admin_email'])).toEqual({
            admin_name: 'Bitte füllen Sie dieses Feld aus.',
            admin_email: 'Bitte füllen Sie dieses Feld aus.',
        });
        expect(requiredErrors([])).toEqual({});
    });
});
