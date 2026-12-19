/**
 * Labels the three admin settings pages (system, mail, storage) share. One source, so a
 * word changed here changes on every page; each page's copy module spreads or references it.
 */
export const ADMIN_SETTINGS_COPY = {
    changed: 'Geändert',
    invalid: 'Bitte prüfen Sie die markierten Felder.',
    secretSet: 'Gesetzt',
    secretPlaceholder: 'unverändert lassen',
} as const;
