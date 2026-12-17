/**
 * The one non-Inertia POST every preview endpoint is reached through.
 *
 * Extracted from `useRetentionPreview.ts` when the scan-blocking preview became the second
 * caller. Only the TRANSPORT is shared — the CSRF cookie, the headers, the "a 422 body's
 * `message` is the error text" contract. Each preview keeps its own result type, because
 * those genuinely differ; what must not be restated is the plumbing.
 */

/** Reads the CSRF cookie Sanctum/Laravel sets. */
export function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

/** What a throttled preview request (HTTP 429) says, whatever the body's `message` is. */
export const RATE_LIMITED_MESSAGE = 'Zu viele Vorschau-Anfragen. Bitte einen Moment warten und erneut versuchen.';

export async function postPreviewJson(
    url: string,
    body: Record<string, unknown>,
    signal: AbortSignal,
    fallbackMessage = 'Die Vorschau ist fehlgeschlagen.',
): Promise<Record<string, unknown>> {
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        credentials: 'same-origin',
        body: JSON.stringify(body),
        signal,
    });

    const data: unknown = await response.json().catch(() => null);
    const record = data !== null && typeof data === 'object' ? (data as Record<string, unknown>) : {};

    if (response.status === 429) {
        // The framework's own body is "Too Many Attempts." in English, with no German override.
        throw new Error(RATE_LIMITED_MESSAGE);
    }

    if (!response.ok) {
        throw new Error(typeof record.message === 'string' ? record.message : fallbackMessage);
    }

    return record;
}

export type JsonPostResult =
    | { kind: 'ok'; data: Record<string, unknown> }
    | { kind: 'invalid'; errors: Record<string, string[]>; message: string | null }
    | { kind: 'throttled' }
    | { kind: 'failed' };

/**
 * A JSON POST that sorts every answer into a result instead of throwing: 2xx is `ok`, 422 is
 * `invalid` with the field errors, 429 is `throttled`, anything else, including a lost
 * connection, is `failed`. It never rejects.
 */
export async function postJson(url: string, body: Record<string, unknown>): Promise<JsonPostResult> {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            credentials: 'same-origin',
            body: JSON.stringify(body),
        });

        if (response.status === 429) {
            return { kind: 'throttled' };
        }

        const data: unknown = await response.json().catch(() => null);
        const record = data !== null && typeof data === 'object' ? (data as Record<string, unknown>) : {};

        if (response.status === 422) {
            const errors =
                record.errors !== null && typeof record.errors === 'object'
                    ? (record.errors as Record<string, string[]>)
                    : {};

            return { kind: 'invalid', errors, message: typeof record.message === 'string' ? record.message : null };
        }

        return response.ok ? { kind: 'ok', data: record } : { kind: 'failed' };
    } catch {
        return { kind: 'failed' };
    }
}
