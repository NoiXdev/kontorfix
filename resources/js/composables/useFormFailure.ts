import { ref, type Ref } from 'vue';

/**
 * The failure path a create dialog shares: a 403 or a lost connection says `failed` in the dialog.
 *
 * Spread `callbacks` into the visit. There is no `onError` on purpose, so a 422 still reaches
 * `form.errors` untouched. Returning `false` keeps Inertia from showing its own error page.
 */
export function useFormFailure(failed: string): {
    error: Ref<string | null>;
    reset: () => void;
    callbacks: { onHttpException: (response: { status: number }) => false; onNetworkError: () => false };
} {
    const error = ref<string | null>(null);

    return {
        error,
        reset: () => {
            error.value = null;
        },
        callbacks: {
            onHttpException: () => {
                error.value = failed;
                return false;
            },
            onNetworkError: () => {
                error.value = failed;
                return false;
            },
        },
    };
}
