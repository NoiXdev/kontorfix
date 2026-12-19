import { describe, expect, it } from 'vitest';
import { MAIL_COPY } from '@/pages/admin/mail/mail';
import { STORAGE_COPY } from '@/pages/admin/storage/storage';
import { SYSTEM_COPY } from '@/pages/admin/system/system';
import { ADMIN_SETTINGS_COPY } from './adminSettingsCopy';

describe('ADMIN_SETTINGS_COPY', () => {
    it('is the one source of the invalid-form line on all three settings pages', () => {
        expect(SYSTEM_COPY.invalid).toBe(ADMIN_SETTINGS_COPY.invalid);
        expect(MAIL_COPY.invalid).toBe(ADMIN_SETTINGS_COPY.invalid);
        expect(STORAGE_COPY.invalid).toBe(ADMIN_SETTINGS_COPY.invalid);
    });

    it('is the one source of the changed marker on system and storage', () => {
        expect(SYSTEM_COPY.changed).toBe(ADMIN_SETTINGS_COPY.changed);
        expect(STORAGE_COPY.changed).toBe(ADMIN_SETTINGS_COPY.changed);
    });

    it('is the one source of the secret words on mail and storage', () => {
        expect(MAIL_COPY.secretSet).toBe(ADMIN_SETTINGS_COPY.secretSet);
        expect(STORAGE_COPY.secretSet).toBe(ADMIN_SETTINGS_COPY.secretSet);
        expect(MAIL_COPY.secretPlaceholder).toBe(ADMIN_SETTINGS_COPY.secretPlaceholder);
        expect(STORAGE_COPY.secretPlaceholder).toBe(ADMIN_SETTINGS_COPY.secretPlaceholder);
    });

    it('keeps the words the pages showed before', () => {
        expect(ADMIN_SETTINGS_COPY).toEqual({
            changed: 'Geändert',
            invalid: 'Bitte prüfen Sie die markierten Felder.',
            secretSet: 'Gesetzt',
            secretPlaceholder: 'unverändert lassen',
        });
    });
});
