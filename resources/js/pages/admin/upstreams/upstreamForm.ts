import type { InertiaForm } from '@inertiajs/vue3';
import type { InjectionKey } from 'vue';

export interface UpstreamFormData {
    group_id: string;
    type: 'composer' | 'npm' | 'python';
    url: string;
    policy: 'proxy' | 'strict';
    // Blank keeps the stored token on edit; a value replaces it. Never pre-filled from the
    // server (see UpstreamController::edit()) — matching the dialog this replaces.
    auth_token: string;
    remove_auth_token: boolean;
    // `string | number`: `Input.vue` doesn't implement `v-model.number` coercion (it never
    // reads `modelModifiers`), so the field is always a string once the user edits it — the
    // `number` default reflects only the initial value. Laravel's `integer` rule accepts
    // either form the same way, so this changes nothing about what gets submitted.
    priority: string | number;
    allowed_packages_text: string;
    // Edit only (V46): an inactive upstream is not asked, its settings stay. Create starts true
    // and never sends it (the server's default is active).
    enabled: boolean;
}

// Create.vue / Edit.vue own the Inertia form — they still need `form.processing` and
// `form.post(...)`/`form.put(...)` for their own submit buttons — and `provide` it under
// this key. Form.vue `inject`s it instead of receiving it as a prop, so writing into its
// fields (`v-model="form.xxx"`) is never prop mutation: the repo-wide `vue/no-mutating-props`
// rule stays at its default everywhere, including here.
export const upstreamFormKey: InjectionKey<InertiaForm<UpstreamFormData>> = Symbol('upstream-form');

/** The non-blank, trimmed entries of the allowlist textarea, with the 1-based line each sits on. */
function allowlistEntries(text: string): { name: string; line: number }[] {
    return text
        .split('\n')
        .map((raw, index) => ({ name: raw.trim(), line: index + 1 }))
        .filter((entry) => entry.name.length > 0);
}

/**
 * The store/update payload shape is identical for create and edit apart from `enabled`, which
 * only edit sends (V46), so both pages' `form.transform()` share this rather than duplicating
 * the mapping.
 */
export function buildUpstreamPayload(data: UpstreamFormData, mode: 'create' | 'edit') {
    return {
        group_id: data.group_id,
        type: data.type,
        url: data.url,
        policy: data.policy,
        auth_token: data.auth_token || null,
        remove_auth_token: data.remove_auth_token,
        priority: data.priority,
        allowed_packages: data.policy === 'strict' ? allowlistEntries(data.allowed_packages_text).map((entry) => entry.name) : [],
        ...(mode === 'edit' ? { enabled: data.enabled } : {}),
    };
}

/**
 * For each entry `buildUpstreamPayload` keeps, its 1-based textarea line. The payload drops blank
 * lines, so the server's `allowed_packages.N` is the N-th kept entry, not textarea line N + 1.
 */
export function allowlistLines(text: string): number[] {
    return allowlistEntries(text).map((entry) => entry.line);
}

/**
 * The allowlist's errors as sentences: the plain `allowed_packages` error first, then every
 * `allowed_packages.N` as "Zeile <textarea line>: <message>", in entry order.
 */
export function allowlistErrors(errors: Record<string, string | undefined>, text: string): string[] {
    const lines = allowlistLines(text);
    const result: string[] = [];

    if (errors.allowed_packages) {
        result.push(errors.allowed_packages);
    }

    const indexed = Object.keys(errors)
        .map((key) => ({ key, match: /^allowed_packages\.(\d+)$/.exec(key) }))
        .filter((entry): entry is { key: string; match: RegExpExecArray } => entry.match !== null && Boolean(errors[entry.key]))
        .map((entry) => ({ index: Number(entry.match[1]), message: errors[entry.key] as string }))
        .sort((a, b) => a.index - b.index);

    for (const { index, message } of indexed) {
        const line = lines[index];
        result.push(line === undefined ? message : `Zeile ${line}: ${message}`);
    }

    return result;
}
