import { computed, shallowRef, type ComputedRef } from 'vue';

/** The part of an Inertia form the bookkeeping needs. */
export type ProbeErrorForm<T extends Record<string, unknown>> = {
    errors: Partial<Record<keyof T, string>>;
    data: () => T;
    setError: (errors: Partial<Record<keyof T, string>>) => unknown;
    clearErrors: (...fields: (keyof T)[]) => unknown;
};

/**
 * Keeps the form-field errors a settings test sets apart from the errors of a save.
 *
 * A test answers 422 with errors per field; they are shown under the fields, but must neither
 * read as a failed save (`hasSaveErrors` ignores them) nor outlive the result they came with
 * (`drop()` removes exactly them). `apply()` places the keys that are form fields and returns
 * the rest, so a page can keep a field of its own (the mail recipient). A field that already
 * carries a save error keeps it: the probe's message for it is skipped.
 */
export function useProbeFieldErrors<T extends Record<string, unknown>>(
    form: ProbeErrorForm<T>,
): {
    hasSaveErrors: ComputedRef<boolean>;
    apply: (fieldErrors: Record<string, string>) => Record<string, string>;
    drop: () => void;
    forget: () => void;
} {
    const keys = shallowRef<(keyof T)[]>([]);

    const hasSaveErrors = computed(() => Object.keys(form.errors).some((key) => !keys.value.includes(key as keyof T)));

    function apply(fieldErrors: Record<string, string>): Record<string, string> {
        const fields = form.data();
        const placed: Partial<Record<keyof T, string>> = {};
        const rest: Record<string, string> = {};

        for (const [key, message] of Object.entries(fieldErrors)) {
            if (key in fields) {
                // A save error already stands on this field: it is the one to fix, and `drop()`
                // must not take it away with the probe's.
                if (key in form.errors && !keys.value.includes(key as keyof T)) {
                    continue;
                }
                placed[key as keyof T] = message;
            } else {
                rest[key] = message;
            }
        }

        const placedKeys = Object.keys(placed) as (keyof T)[];
        if (placedKeys.length > 0) {
            form.setError(placed);
            keys.value = placedKeys;
        }

        return rest;
    }

    function drop(): void {
        if (keys.value.length > 0) {
            form.clearErrors(...keys.value);
            keys.value = [];
        }
    }

    // For when the form clears or replaces its errors itself (a save, a discard).
    function forget(): void {
        keys.value = [];
    }

    return { hasSaveErrors, apply, drop, forget };
}
