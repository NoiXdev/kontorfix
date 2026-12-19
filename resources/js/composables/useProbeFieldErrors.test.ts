import { describe, expect, it } from 'vitest';
import { reactive } from 'vue';
import { useProbeFieldErrors, type ProbeErrorForm } from './useProbeFieldErrors';

type Fields = { host: string; port: number };

/** A form with the Inertia error API, over plain reactive state. */
function fakeForm(): ProbeErrorForm<Fields> {
    const form = reactive({
        errors: {} as Partial<Record<keyof Fields, string>>,
        data: () => ({ host: '', port: 25 }),
        setError(errors: Partial<Record<keyof Fields, string>>) {
            Object.assign(form.errors, errors);
        },
        clearErrors(...fields: (keyof Fields)[]) {
            for (const field of fields) {
                delete form.errors[field];
            }
        },
    });

    return form;
}

describe('useProbeFieldErrors', () => {
    it('does not count a probe error as a save error', () => {
        const form = fakeForm();
        const errors = useProbeFieldErrors(form);

        errors.apply({ host: 'Pflichtfeld.' });

        expect(form.errors.host).toBe('Pflichtfeld.');
        expect(errors.hasSaveErrors.value).toBe(false);

        form.setError({ port: 'Keine Zahl.' });
        expect(errors.hasSaveErrors.value).toBe(true);
    });

    it('drops the probe errors on an edit and leaves the save errors', () => {
        const form = fakeForm();
        const errors = useProbeFieldErrors(form);

        form.setError({ port: 'Keine Zahl.' });
        errors.apply({ host: 'Pflichtfeld.' });
        errors.drop();

        expect(form.errors).toEqual({ port: 'Keine Zahl.' });
        expect(errors.hasSaveErrors.value).toBe(true);
    });

    it('places a field key on the form and returns a non-field key', () => {
        const form = fakeForm();
        const errors = useProbeFieldErrors(form);

        const rest = errors.apply({ host: 'Pflichtfeld.', recipient: 'Ungültig.' });

        expect(rest).toEqual({ recipient: 'Ungültig.' });
        expect(form.errors).toEqual({ host: 'Pflichtfeld.' });
    });

    it('does nothing when no key is a field', () => {
        const form = fakeForm();
        const errors = useProbeFieldErrors(form);

        expect(errors.apply({ recipient: 'Ungültig.' })).toEqual({ recipient: 'Ungültig.' });
        expect(form.errors).toEqual({});
        errors.drop();
    });

    it('keeps a save error on a field the probe also names', () => {
        const form = fakeForm();
        const errors = useProbeFieldErrors(form);

        form.setError({ host: 'save' });
        const rest = errors.apply({ host: 'probe', port: 'p' });

        expect(form.errors.host).toBe('save');
        expect(form.errors.port).toBe('p');
        expect(rest).toEqual({});

        errors.drop();

        expect(form.errors.host).toBe('save');
        expect(form.errors.port).toBeUndefined();
    });

    it('stops tracking after forget', () => {
        const form = fakeForm();
        const errors = useProbeFieldErrors(form);

        errors.apply({ host: 'Pflichtfeld.' });
        errors.forget();

        expect(errors.hasSaveErrors.value).toBe(true);
    });
});
