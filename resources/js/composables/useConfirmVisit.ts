import { ref, type Ref } from 'vue';

/** The visit options a confirm dialog hands to `router.delete` / `router.post`. */
export interface ConfirmVisitCallbacks {
    preserveScroll: true;
    onSuccess: () => void;
    onError: (errors: Record<string, string>) => void;
    onHttpException: (response: { status: number }) => false;
    onNetworkError: () => false;
    onFinish: () => void;
}

export interface ConfirmVisitOptions {
    /** The dialog's failure sentence. */
    failed: string;
    /** A sentence of its own for a status that means something to the operator (e.g. 409). */
    statusSentences?: Readonly<Record<number, string>>;
    /**
     * Keys of the Inertia errors bag whose first message is the dialog's sentence (a server
     * refusal that names what is in the way). Any other error gives `failed`. Absent, the bag is
     * never read.
     */
    errorKeys?: readonly string[];
    /** Runs when the request succeeded; usually closes the dialog. */
    onSuccess: () => void;
}

export interface ConfirmVisit {
    busy: Ref<boolean>;
    error: Ref<string | null>;
    /** Passes an open change on to `setOpen`, except a dismissal while the request runs. */
    guardOpen: (value: boolean, setOpen: (value: boolean) => void) => void;
    /** Sends the request through `send`, which passes the callbacks to the router. */
    submit: (send: (callbacks: ConfirmVisitCallbacks) => void) => void;
}

/**
 * The request behind a confirm dialog (ConfirmDialog), with one failure rule for every such
 * dialog: an HTTP error of any status, a lost connection and an answer with errors each put the
 * failure sentence into the dialog, which stays open with nothing lost. A status the caller maps
 * gets its own sentence. Returning `false` keeps Inertia's error page off the screen, and without
 * `onNetworkError` a lost connection would leave the dialog open with nothing said. `busy` is set
 * before the request goes out, so a second click cannot send twice, and a dismissal while busy is
 * refused, because it would hide a dialog whose answer is still coming.
 */
export function useConfirmVisit(options: ConfirmVisitOptions): ConfirmVisit {
    const busy = ref(false);
    const error = ref<string | null>(null);

    function fail(status?: number): false {
        error.value = (status !== undefined ? options.statusSentences?.[status] : undefined) ?? options.failed;
        return false;
    }

    function failWith(errors: Record<string, string>): false {
        const key = options.errorKeys?.find((candidate) => typeof errors?.[candidate] === 'string' && errors[candidate] !== '');
        if (key === undefined) {
            return fail();
        }
        error.value = errors[key];
        return false;
    }

    function guardOpen(value: boolean, setOpen: (value: boolean) => void): void {
        if (!value && busy.value) {
            return;
        }
        setOpen(value);
    }

    function submit(send: (callbacks: ConfirmVisitCallbacks) => void): void {
        if (busy.value) {
            return;
        }

        error.value = null;
        busy.value = true;
        send({
            preserveScroll: true,
            onSuccess: () => options.onSuccess(),
            onError: (errors) => failWith(errors),
            onHttpException: (response) => fail(response.status),
            onNetworkError: () => fail(),
            onFinish: () => (busy.value = false),
        });
    }

    return { busy, error, guardOpen, submit };
}
