import { postPreviewJson } from '@/composables/previewTransport';
import { getCurrentScope, onScopeDispose, ref, type Ref } from 'vue';
import type { LicencePreview } from './lizenzEditor';

/**
 * The licence editor's server-side preview, shared by both hosts (customer page, package page).
 * A new `request` aborts the one before and clears the shown preview; an answer of an aborted
 * request is dropped. Any failure (abort, 429, 4xx/5xx, lost connection) leaves `preview` null:
 * the preview is an aid, and a wrong count is worse than none where the operator is about to act
 * on it. Hosts build the URL with `route()`.
 */
export function useLicencePreview(): {
    preview: Ref<LicencePreview | null>;
    request: (url: string, body: Record<string, unknown>) => void;
    cancel: () => void;
} {
    const preview = ref<LicencePreview | null>(null);
    let controller: AbortController | null = null;

    function cancel(): void {
        controller?.abort();
        controller = null;
        preview.value = null;
    }

    function request(url: string, body: Record<string, unknown>): void {
        cancel();
        const own = new AbortController();
        controller = own;

        postPreviewJson(url, body, own.signal)
            .then((record) => {
                if (!own.signal.aborted) {
                    preview.value = record as unknown as LicencePreview;
                }
            })
            .catch(() => {
                // Stays null: see the docblock.
            });
    }

    // Outside a component (tests) there is no scope to end; onScopeDispose would only warn there.
    if (getCurrentScope()) {
        onScopeDispose(() => controller?.abort());
    }

    return { preview, request, cancel };
}
