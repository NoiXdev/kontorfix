import { describe, expect, it } from 'vitest';

import { eventLabel, eventTone, extraDescription } from './activityEvents';

describe('eventLabel', () => {
    it('translates the three events Spatie writes', () => {
        expect(eventLabel('created', 'egal')).toBe('Erstellt');
        expect(eventLabel('updated', 'egal')).toBe('Aktualisiert');
        expect(eventLabel('deleted', 'egal')).toBe('Gelöscht');
    });

    it('keeps an unmapped event visible under its raw name', () => {
        expect(eventLabel('restored', 'egal')).toBe('restored');
    });

    it('translates the two OCI cleanup events', () => {
        expect(eventLabel('retention_applied', 'egal')).toBe('Retention angewendet');
        expect(eventLabel('storage_swept', 'egal')).toBe('Speicher bereinigt');
    });

    it('falls back to the description only when there is no event', () => {
        expect(eventLabel(null, 'Paket entfernt')).toBe('Paket entfernt');
        expect(eventLabel(undefined, 'Paket entfernt')).toBe('Paket entfernt');
        expect(eventLabel('', 'Paket entfernt')).toBe('Paket entfernt');
    });
});

describe('extraDescription', () => {
    it('suppresses the description when it only repeats the event', () => {
        // Every model logged here uses Spatie's default, which writes the event name into
        // the description — so this is the common case, not the edge case.
        expect(extraDescription('updated', 'updated')).toBeNull();
    });

    it('shows a description that says something the label does not', () => {
        expect(extraDescription('updated', 'Paket aus Registry entfernt')).toBe('Paket aus Registry entfernt');
    });

    it('suppresses it when there is no event, because the label is already the description', () => {
        expect(extraDescription(null, 'Paket entfernt')).toBeNull();
        expect(extraDescription(undefined, 'Paket entfernt')).toBeNull();
        expect(extraDescription('', 'Paket entfernt')).toBeNull();
    });

    it('returns null rather than an empty string for an empty description', () => {
        expect(extraDescription('updated', '')).toBeNull();
        expect(extraDescription('updated', null)).toBeNull();
    });
});

describe('eventTone', () => {
    it('maps the events to brix tones', () => {
        expect(eventTone('created')).toBe('success');
        expect(eventTone('updated')).toBe('info');
        expect(eventTone('deleted')).toBe('danger');
        expect(eventTone('retention_applied')).toBe('danger');
        expect(eventTone('storage_swept')).toBe('neutral');
    });

    it('treats unmapped and missing events as neutral', () => {
        expect(eventTone('restored')).toBe('neutral');
        expect(eventTone(null)).toBe('neutral');
        expect(eventTone(undefined)).toBe('neutral');
    });
});
