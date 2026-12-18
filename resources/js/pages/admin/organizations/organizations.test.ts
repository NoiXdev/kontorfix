import { describe, expect, it } from 'vitest';
import {
    canDelete,
    CREATE_COPY,
    customerCountLabel,
    DELETE_LOCKED,
    DELETE_ORGANIZATION_FAILED,
    deleteOrganizationDialog,
    INDEX_COPY,
    TYPE_LABELS,
} from './organizations';

describe('canDelete', () => {
    it('refuses an operator, however empty', () => {
        expect(canDelete({ is_operator: true, users_count: 0, groups_count: 0 })).toBe(false);
    });

    it('refuses a customer that still has users or registries', () => {
        expect(canDelete({ is_operator: false, users_count: 1, groups_count: 0 })).toBe(false);
        expect(canDelete({ is_operator: false, users_count: 0, groups_count: 2 })).toBe(false);
    });

    it('allows an empty customer', () => {
        expect(canDelete({ is_operator: false, users_count: 0, groups_count: 0 })).toBe(true);
    });
});

describe('deleteOrganizationDialog', () => {
    it('names the customer and says what deleting takes', () => {
        expect(deleteOrganizationDialog({ name: 'Lemke, Corkery and Graham', slug: 'lemke-corkery' })).toEqual({
            title: 'Kunde wirklich löschen?',
            subject: 'Lemke, Corkery and Graham',
            description:
                'lemke-corkery. Löschen geht nur, solange der Kunde keine Registries, Nutzer und Pakete hat. Es lässt sich nicht rückgängig machen.',
            confirmLabel: 'Löschen',
            cancelLabel: 'Abbrechen',
        });
    });
});

describe('customerCountLabel', () => {
    it('counts the customers, or says how many of them match', () => {
        expect(customerCountLabel(5, 5)).toBe('5 Kunden');
        expect(customerCountLabel(1, 1)).toBe('1 Kunde');
        expect(customerCountLabel(0, 0)).toBe('0 Kunden');
        expect(customerCountLabel(2, 5)).toBe('2 von 5');
    });
});

describe('copy', () => {
    it('words the index', () => {
        expect(INDEX_COPY.title).toBe('Kunden');
        expect(INDEX_COPY.add).toBe('Kunde anlegen');
        expect(INDEX_COPY.columns).toEqual({ name: 'Name', slug: 'Slug', type: 'Typ', groups: 'Registries', users: 'Nutzer' });
        expect(INDEX_COPY.deleteLabel('Kadenz GmbH')).toBe('Kunde Kadenz GmbH löschen');
        expect(INDEX_COPY.empty).toBe('Noch keine Kunden angelegt.');
        expect(INDEX_COPY.filteredEmpty).toBe('Keine Treffer für diese Filter.');
        expect(DELETE_LOCKED).toBe('Erst Registries und Nutzer entfernen.');
        expect(TYPE_LABELS).toEqual({ operator: 'Betreiber', customer: 'Kunde' });
        expect(DELETE_ORGANIZATION_FAILED).toBe('Der Kunde konnte nicht gelöscht werden.');
    });

    it('words the create dialog', () => {
        expect(CREATE_COPY).toMatchObject({
            title: 'Kunde anlegen',
            name: 'Name',
            namePlaceholder: 'Kadenz GmbH',
            slug: 'Slug',
            slugPlaceholder: 'kadenz',
            cancel: 'Abbrechen',
            create: 'Anlegen',
        });
    });
});
