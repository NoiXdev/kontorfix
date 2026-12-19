/**
 * The „Speicher“ page (`admin/storage/Index.vue`, V110, V112, V113): its copy, the form it edits,
 * what a save or a test sends, and when a save asks first.
 *
 * The labels and placeholders moved here unchanged from the page, except that „Endpoint“ and
 * „Öffentliche URL“ lost their „(optional …)“ to a hint (mockup). The page name, the card title,
 * the driver choice and hints, the test card's words and the dialog are new.
 */

import { ADMIN_SETTINGS_COPY } from '@/lib/adminSettingsCopy';

export type Driver = 'local' | 's3';

/** The `settings` prop of `admin/storage/Index`, from `StorageController@show`. The secret is never sent. */
export interface StorageSettings {
    driver: Driver;
    key: string | null;
    region: string | null;
    bucket: string | null;
    endpoint: string | null;
    url: string | null;
    use_path_style: boolean;
    has_secret: boolean;
}

export type StorageForm = {
    driver: Driver;
    key: string;
    // Empty means "keep the stored one".
    secret: string;
    region: string;
    bucket: string;
    endpoint: string;
    url: string;
    use_path_style: boolean;
};

export function toStorageForm(settings: StorageSettings): StorageForm {
    return {
        driver: settings.driver,
        key: settings.key ?? '',
        secret: '',
        region: settings.region ?? '',
        bucket: settings.bucket ?? '',
        endpoint: settings.endpoint ?? '',
        url: settings.url ?? '',
        use_path_style: settings.use_path_style,
    };
}

/**
 * Every field of the form, as `PUT admin.storage.update` and `POST admin.storage.test` take it. An
 * empty secret is sent as it is: the server keeps the stored one. For `local` the server drops the
 * S3 fields itself.
 */
export function storagePayload(form: StorageForm) {
    return {
        driver: form.driver,
        key: form.key,
        secret: form.secret,
        region: form.region,
        bucket: form.bucket,
        endpoint: form.endpoint,
        url: form.url,
        use_path_style: form.use_path_style,
    };
}

/**
 * Whether a save moves new artefacts somewhere else (W2): the driver changes, or S3 stays and the
 * bucket changes. Surrounding spaces do not count as a change. S3 with an empty bucket names no
 * target to confirm, so it goes straight to the server, which refuses it on the Bucket row.
 */
export function needsStorageConfirm(initial: StorageForm, current: StorageForm): boolean {
    if (current.driver === 's3' && current.bucket.trim() === '') {
        return false;
    }

    if (initial.driver !== current.driver) {
        return true;
    }

    return current.driver === 's3' && initial.bucket.trim() !== current.bucket.trim();
}

/** Where new artefacts land after the save: the bucket for S3, otherwise the server's disk. */
export function storageTarget(form: StorageForm): string {
    return form.driver === 's3' ? form.bucket.trim() : STORAGE_COPY.localTarget;
}

export const STORAGE_COPY = {
    title: 'Speicher',
    card: 'Ablage der Paket-Artefakte',
    changed: ADMIN_SETTINGS_COPY.changed,
    invalid: ADMIN_SETTINGS_COPY.invalid,

    driver: 'Treiber',
    drivers: [
        { value: 'local', label: 'Lokal' },
        { value: 's3', label: 'S3-kompatibel' },
    ] as { value: Driver; label: string }[],
    driverHints: {
        // Plan copy.
        local: 'Dateisystem des Servers.',
        s3: 'S3 oder S3-kompatibel, z. B. MinIO.',
    } satisfies Record<Driver, string>,

    key: 'Access-Key',
    secret: 'Secret-Key',
    region: 'Region',
    regionPlaceholder: 'eu-central-1',
    bucket: 'Bucket',
    endpoint: 'Endpoint',
    endpointHint: 'Optional, für S3-kompatible Dienste.',
    endpointPlaceholder: 'https://minio.example.com',
    url: 'Öffentliche URL',
    urlHint: 'Optional.',
    urlPlaceholder: 'https://cdn.example.com',
    pathStyle: 'Path-Style-Endpoint verwenden',

    secretSet: ADMIN_SETTINGS_COPY.secretSet,
    secretPlaceholder: ADMIN_SETTINGS_COPY.secretPlaceholder,

    test: 'Verbindungstest',
    testLead: 'Schreibt, liest und löscht eine Probedatei mit den eingegebenen Werten, auch ungespeichert.',
    run: 'Verbindung testen',
    // Plan copy.
    running: 'Testet …',
    failed: 'Verbindungstest fehlgeschlagen.',

    // Plan copy: the dialog's subject for the local driver.
    localTarget: 'Lokales Dateisystem',
    confirm: {
        title: 'Speicher wechseln?',
        // Plan copy; the target goes in the dialog's `subject`.
        description: 'Neue Artefakte landen ab sofort hier.',
        warning: 'Vorhandene Dateien werden nicht übertragen. Was nur im alten Speicher liegt, fehlt danach, bis es kopiert ist.',
        confirmLabel: 'Wechseln und speichern',
    },
} as const;
