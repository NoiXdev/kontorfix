import { describe, expect, it } from 'vitest';
import { needsStorageConfirm, STORAGE_COPY, storagePayload, storageTarget, toStorageForm, type StorageSettings } from './storage';

const local: StorageSettings = {
    driver: 'local',
    key: null,
    region: null,
    bucket: null,
    endpoint: null,
    url: null,
    use_path_style: false,
    has_secret: false,
};

const s3: StorageSettings = {
    driver: 's3',
    key: 'AKIA4EXAMPLE',
    region: 'eu-central-1',
    bucket: 'a',
    endpoint: 'https://minio.example.com',
    url: null,
    use_path_style: true,
    has_secret: true,
};

describe('toStorageForm', () => {
    it('turns nulls into empty strings and starts the secret empty', () => {
        expect(toStorageForm(local)).toEqual({
            driver: 'local',
            key: '',
            secret: '',
            region: '',
            bucket: '',
            endpoint: '',
            url: '',
            use_path_style: false,
        });
        expect(toStorageForm(s3).secret).toBe('');
    });
});

describe('storagePayload', () => {
    it('sends every field unchanged, an empty secret included', () => {
        expect(storagePayload(toStorageForm(s3))).toEqual({
            driver: 's3',
            key: 'AKIA4EXAMPLE',
            secret: '',
            region: 'eu-central-1',
            bucket: 'a',
            endpoint: 'https://minio.example.com',
            url: '',
            use_path_style: true,
        });
    });
});

describe('needsStorageConfirm', () => {
    it('asks when the driver changes from local to s3', () => {
        expect(needsStorageConfirm(toStorageForm(local), { ...toStorageForm(local), driver: 's3', bucket: 'a' })).toBe(true);
    });

    it('does not ask for a trailing space on the same bucket', () => {
        expect(needsStorageConfirm(toStorageForm(s3), { ...toStorageForm(s3), bucket: 'a ' })).toBe(false);
    });

    it('asks when the bucket changes while s3 stays', () => {
        expect(needsStorageConfirm(toStorageForm(s3), { ...toStorageForm(s3), bucket: 'b' })).toBe(true);
    });

    it('does not ask for a region change alone', () => {
        expect(needsStorageConfirm(toStorageForm(s3), { ...toStorageForm(s3), region: 'us-east-1' })).toBe(false);
    });

    it('does not ask for s3 with an empty or blank bucket, so the 422 lands in the Bucket row', () => {
        expect(needsStorageConfirm(toStorageForm(local), { ...toStorageForm(local), driver: 's3', bucket: '' })).toBe(false);
        expect(needsStorageConfirm(toStorageForm(local), { ...toStorageForm(local), driver: 's3', bucket: '   ' })).toBe(false);
        expect(needsStorageConfirm(toStorageForm(s3), { ...toStorageForm(s3), bucket: '' })).toBe(false);
    });

    it('still asks when s3 goes back to local', () => {
        expect(needsStorageConfirm(toStorageForm(s3), { ...toStorageForm(s3), driver: 'local', bucket: '' })).toBe(true);
    });

    it('does not ask while local stays', () => {
        expect(needsStorageConfirm(toStorageForm(local), toStorageForm(local))).toBe(false);
    });
});

describe('storageTarget', () => {
    it('names the bucket for s3', () => {
        expect(storageTarget(toStorageForm(s3))).toBe('a');
    });

    it('names the local file system otherwise', () => {
        expect(storageTarget(toStorageForm(local))).toBe(STORAGE_COPY.localTarget);
        expect(STORAGE_COPY.localTarget).toBe('Lokales Dateisystem');
    });
});
