import { describe, expect, it } from 'vitest';
import {
    accessModeChange,
    assignableOrgs,
    createPayload,
    deleteUserDialog,
    INDEX_COPY,
    MEMBERSHIPS_COPY,
    roleRefusal,
    rowActions,
    userCountLabel,
} from './users';

describe('roleRefusal', () => {
    it('says the server sentence, then the role that stayed', () => {
        expect(roleRefusal('Der letzte Super-Admin kann nicht herabgestuft werden.', 'admin')).toBe(
            'Der letzte Super-Admin kann nicht herabgestuft werden. Die Rolle bleibt „Admin“.',
        );
    });
});

describe('deleteUserDialog', () => {
    const base = { name: 'Tobias Krüger', email: 't.krueger@nordlicht.example' };

    it('names the home organization first, then the memberships', () => {
        const words = deleteUserDialog({ ...base, organization: 'Nordlicht Logistik', memberships: ['Kadenz GmbH'] });
        expect(words.title).toBe('Nutzer wirklich löschen?');
        expect(words.subject).toBe('Tobias Krüger');
        expect(words.description).toBe(
            't.krueger@nordlicht.example · Nordlicht Logistik. Das Konto und sein Zugang zu Nordlicht Logistik und Kadenz GmbH entfallen. Das lässt sich nicht rückgängig machen.',
        );
        expect([words.confirmLabel, words.cancelLabel]).toEqual(['Löschen', 'Abbrechen']);
    });

    it('lists three organizations with commas and „und“', () => {
        const words = deleteUserDialog({ ...base, organization: 'A', memberships: ['B', 'C'] });
        expect(words.description).toContain('Zugang zu A, B und C entfallen');
    });

    it('names one organization alone', () => {
        const words = deleteUserDialog({ ...base, organization: 'Nordlicht Logistik', memberships: [] });
        expect(words.description).toContain('Zugang zu Nordlicht Logistik entfallen.');
    });

    it('names a membership when there is no home organization', () => {
        const words = deleteUserDialog({ name: 'X', email: null, organization: null, memberships: ['Kadenz GmbH'] });
        expect(words.description).toBe('— · —. Das Konto und sein Zugang zu Kadenz GmbH entfallen. Das lässt sich nicht rückgängig machen.');
    });

    it('says only the account goes when there is no organization at all', () => {
        const words = deleteUserDialog({ ...base, organization: null, memberships: [] });
        expect(words.description).toBe('t.krueger@nordlicht.example · —. Das Konto entfällt. Das lässt sich nicht rückgängig machen.');
    });
});

describe('rowActions', () => {
    const handlers = { editHref: '/e', activityHref: '/a', resendInvitation: () => undefined, remove: () => undefined };
    const labels = (pending: boolean) => rowActions({ invitation_pending: pending }, handlers).map((a) => a.label);

    it('offers „Einladung erneut senden“ only while the invitation is open', () => {
        expect(labels(true)).toEqual(['Bearbeiten', 'Einladung erneut senden', 'Aktivität ansehen', 'Löschen']);
        expect(labels(false)).toEqual(['Bearbeiten', 'Aktivität ansehen', 'Löschen']);
    });

    it('draws „Löschen“ as danger and links edit and activity', () => {
        const actions = rowActions({ invitation_pending: false }, handlers);
        expect(actions[0]).toMatchObject({ href: '/e' });
        expect(actions[1]).toMatchObject({ href: '/a' });
        expect(actions[2]).toMatchObject({ danger: true });
    });
});

describe('userCountLabel', () => {
    it('counts all, one, or the matches', () => {
        expect(userCountLabel(4, 4)).toBe('4 Nutzer');
        expect(userCountLabel(1, 1)).toBe('1 Nutzer');
        expect(userCountLabel(2, 4)).toBe('2 von 4');
    });
});

describe('labels', () => {
    it('builds the chip and the accessible names', () => {
        expect(INDEX_COPY.chipText('Nordlicht Logistik', 'member')).toBe('Nordlicht Logistik · Member');
        expect(INDEX_COPY.removeChipLabel('Nordlicht Logistik', 'Jana Becker')).toBe('Nordlicht Logistik bei Jana Becker entfernen');
        expect(INDEX_COPY.rowRoleLabel('Anna Schmitt')).toBe('Rolle von Anna Schmitt');
    });
});

describe('assignableOrgs', () => {
    const orgs = [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
        { id: 'c', name: 'C' },
    ];

    it('leaves out the saved home organization and the current memberships', () => {
        expect(assignableOrgs(orgs, 'a', [{ id: 'b' }])).toEqual([{ id: 'c', name: 'C' }]);
    });

    it('offers everything to a user without a home organization', () => {
        expect(assignableOrgs(orgs, null, [])).toEqual(orgs);
    });

    it('takes the saved home organization only', () => {
        // The saved home is "a"; the form may already say "c", which stays assignable until saved.
        expect(assignableOrgs(orgs, 'a', []).map((o) => o.id)).toEqual(['b', 'c']);
    });
});

describe('accessModeChange', () => {
    it('empties a typed password when the operator switches back to invite', () => {
        const form = { password: 'secret' };
        expect(accessModeChange('invite', form)).toBe('invite');
        expect(form.password).toBe('');
    });

    it('keeps the password when the operator chooses to set it', () => {
        const form = { password: 'secret' };
        expect(accessModeChange('password', form)).toBe('password');
        expect(form.password).toBe('secret');
    });
});

describe('createPayload', () => {
    const data = { name: 'Anna', email: 'a@x.de', organization_id: 'o', role: 'member', is_super_admin: false, password: 'secret' };

    it('drops the password when the user is invited', () => {
        expect(createPayload(data, 'invite')).toEqual({ name: 'Anna', email: 'a@x.de', organization_id: 'o', role: 'member', is_super_admin: false });
        expect('password' in createPayload(data, 'invite')).toBe(false);
    });

    it('keeps the password when it is set directly', () => {
        expect(createPayload(data, 'password')).toEqual(data);
    });
});

describe('membershipRoleLabel', () => {
    it('names the organization the role is in', () => {
        expect(MEMBERSHIPS_COPY.membershipRoleLabel('Kadenz GmbH')).toBe('Rolle bei Kadenz GmbH');
        expect(MEMBERSHIPS_COPY.removeMembershipLabel('Kadenz GmbH')).toBe('Kadenz GmbH entfernen');
    });
});
