/**
 * Turns the answer of a settings test (mail test, storage test) into what the page shows.
 *
 * The endpoints answer `{ ok, message }` with 200 even when the test itself failed, so the
 * result depends on the body as well as on the transport outcome.
 */
import type { JsonPostResult } from '../composables/previewTransport';
import { ADMIN_SETTINGS_COPY } from './adminSettingsCopy';

export type ProbeOutcome = {
    tone: 'success' | 'danger';
    title: string;
    message: string | null;
    fieldErrors: Record<string, string>;
};

export const PROBE_THROTTLED = {
    title: 'Zu viele Versuche',
    message: 'Bitte in einer Minute erneut versuchen.',
} as const;

/** Shown under a successful test while the form holds values that are not saved yet. */
export const PROBE_UNSAVED = 'Die Werte sind noch nicht gespeichert.';

export function probeOutcome(result: JsonPostResult, failedTitle: string): ProbeOutcome {
    switch (result.kind) {
        case 'ok': {
            const message = typeof result.data.message === 'string' ? result.data.message : null;

            if (result.data.ok === true) {
                return { tone: 'success', title: message ?? '', message: null, fieldErrors: {} };
            }

            return { tone: 'danger', title: failedTitle, message, fieldErrors: {} };
        }
        case 'invalid': {
            const fieldErrors: Record<string, string> = {};

            for (const [field, messages] of Object.entries(result.errors)) {
                if (messages.length > 0) {
                    fieldErrors[field] = messages[0];
                }
            }

            // The server's sentence counts the errors ("… und 1 weiterer Fehler"); the page marks them.
            return { tone: 'danger', title: failedTitle, message: ADMIN_SETTINGS_COPY.invalid, fieldErrors };
        }
        case 'throttled':
            return { tone: 'danger', ...PROBE_THROTTLED, fieldErrors: {} };
        case 'failed':
            return { tone: 'danger', title: failedTitle, message: null, fieldErrors: {} };
    }
}
