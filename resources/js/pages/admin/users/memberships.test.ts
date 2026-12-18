import { describe, expect, it } from 'vitest';
import { REVOKE_ACCESS_FAILED, revokeAccessDialog, ROLE_CHANGE_FAILED, userOptionLabel } from './memberships';

describe('revokeAccessDialog', () => {
    it('names the person, the e-mail with the role word and the token consequence', () => {
        expect(
            revokeAccessDialog({ person: 'Tobias Krüger', email: 't.krueger@nordlicht.example', role: 'member', organization: 'Kadenz GmbH' }),
        ).toEqual({
            title: 'Zugriff entziehen?',
            subject: 'Tobias Krüger',
            description:
                't.krueger@nordlicht.example · Member. Tobias Krüger verliert den Zugriff auf die Registries von Kadenz GmbH. Persönliche Tokens, die danach keine Berechtigung mehr haben, werden sofort widerrufen.',
            confirmLabel: 'Zugriff entziehen',
            cancelLabel: 'Abbrechen',
        });
    });

    it('shows a dash for a missing e-mail', () => {
        const words = revokeAccessDialog({ person: 'Lena Vogt', email: null, role: 'maintainer', organization: 'Kadenz GmbH' });

        expect(words.description.startsWith('— · Maintainer. Lena Vogt verliert')).toBe(true);
    });
});

describe('copy', () => {
    it('keeps the plan sentences', () => {
        expect(REVOKE_ACCESS_FAILED).toBe('Der Zugriff konnte nicht entzogen werden.');
        expect(ROLE_CHANGE_FAILED).toBe('Die Rolle konnte nicht geändert werden.');
    });
});

describe('userOptionLabel', () => {
    it('adds the e-mail in brackets', () => {
        expect(userOptionLabel({ name: 'Tobias Krüger', email: 't.krueger@nordlicht.example' })).toBe('Tobias Krüger (t.krueger@nordlicht.example)');
    });

    it('is the name alone without an e-mail', () => {
        expect(userOptionLabel({ name: 'Tobias Krüger', email: null })).toBe('Tobias Krüger');
    });
});
