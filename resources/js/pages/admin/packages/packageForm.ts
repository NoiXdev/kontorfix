import type { InertiaForm } from '@inertiajs/vue3';
import type { InjectionKey } from 'vue';

export interface PackageFormData {
    type: 'composer' | 'npm' | 'python' | 'docker';
    source_mode: 'publish' | 'git' | 'mirror';
    name: string;
    repository_url: string;
    is_private: boolean;
    repository_token: string;
    git_credential_id: string;
    mirror_source_id: string;
    mirror_name: string;
    group_ids: string[];
}

// Create.vue owns the Inertia form — it still needs `form.processing` and `form.post(...)`
// for its own submit button — and `provide`s it under this key. Form.vue `inject`s it
// instead of receiving it as a prop, so writing into its fields (`v-model="form.xxx"`) is
// never prop mutation: the repo-wide `vue/no-mutating-props` rule stays at its default
// everywhere, including here.
export const packageFormKey: InjectionKey<InertiaForm<PackageFormData>> = Symbol('package-form');

export interface GroupOption {
    id: string;
    name: string;
    slug: string;
}

export interface GitCredentialOption {
    id: string;
    name: string;
    provider: string;
}

export interface MirrorSourceOption {
    id: string;
    name: string;
    type: string;
}

export type SourceModeMap = Record<string, { value: string; label: string }[]>;

/**
 * How the probe's second job went — reading the manifest to discover the package name.
 * Mirrors App\Enums\ManifestReadStatus.
 */
export type ManifestStatus = 'ok' | 'missing' | 'unreadable';

export interface ProbeResult {
    ok: boolean;
    error?: string;
    name?: string | null;
    description?: string | null;
    /** Absent on results this page builds itself for a failed request (`ok: false`). */
    manifest?: ManifestStatus;
    /** The file the probe looked for, e.g. `composer.json`. Named by the server so the
     *  type → filename mapping stays in the PackageType enum only. */
    manifest_file?: string;
    versions: string[];
    /** Mirror probe only: the source's own address is unencrypted and carries a token, which
     *  the client already withholds (see UpstreamClient::isEncrypted()) rather than sending
     *  in the clear — this makes that silent behaviour visible before the package is saved. */
    warning?: string;
}

/** The modes a given package type actually allows, per PackageSourceMode::allowedFor() on
 * the server — the single source of truth. */
export function modesFor(sourceModes: SourceModeMap, type: string): { value: string; label: string }[] {
    return sourceModes[type] ?? [];
}

/**
 * Rendered/offered only for a type with more than one allowed mode (today Composer, npm and
 * Python; Docker is publish only), and then only with the modes the server allows. Shared
 * between Form.vue (which renders the selector) and Create.vue (which drops the field from the
 * submitted payload when there is no real choice to make).
 */
export function canChooseSourceMode(sourceModes: SourceModeMap, type: string): boolean {
    return modesFor(sourceModes, type).length > 1;
}

/**
 * The mode the form is really in: `value` when the type allows it, else the type's first
 * (default) allowed mode, else `''` for a type with none.
 *
 * Every mode question goes through this. Answering from the type's default first is what made
 * Composer + „Mirror (fremde Registry)" show the git fields: Composer's default is git, so the
 * explicit choice was never read. A value the type refuses (a `publish` left over from another
 * type) reads as the default, which is also what the selector shows.
 */
export function effectiveSourceMode(sourceModes: SourceModeMap, type: string, value: string): string {
    const modes = modesFor(sourceModes, type);
    if (modes.some((m) => m.value === value)) {
        return value;
    }
    return modes[0]?.value ?? '';
}

/** The mode a type starts on: its first allowed one, as PackageSourceMode::allowedFor() orders
 * them. Used for the form's initial value and on every type change. */
export function initialSourceMode(sourceModes: SourceModeMap, type: string): string {
    return modesFor(sourceModes, type)[0]?.value ?? '';
}

/** Whether the form shows the git fields and gates „Anlegen" on a git probe. Shared between
 * Form.vue and Create.vue. */
export function isGitMode(sourceModes: SourceModeMap, type: string, sourceModeValue: string): boolean {
    return effectiveSourceMode(sourceModes, type, sourceModeValue) === 'git';
}

/** Whether the form shows the mirror fields and gates „Anlegen" on a mirror probe. Mirror is
 * never a type's default (allowedFor() lists Git or Publish first), so in practice only an
 * explicit choice gets here. Shared between Form.vue and Create.vue. */
export function isMirrorMode(sourceModes: SourceModeMap, type: string, sourceModeValue: string): boolean {
    return effectiveSourceMode(sourceModes, type, sourceModeValue) === 'mirror';
}

const SOURCE_MODE_SENTENCES: Record<string, string> = {
    publish: 'Publish (Push) legt Versionen beim Upload an.',
    git: 'Git-Mirror spiegelt Tags aus einem Repository.',
    mirror: 'Mirror übernimmt Versionen aus einer anderen Registry.',
};

/** The help under „Quelle": one sentence per mode on offer, in the order offered. It used to
 * name Publish and Git for every type, Composer included, which cannot publish. */
export function sourceModeHelp(modes: readonly string[]): string {
    return modes
        .map((mode) => SOURCE_MODE_SENTENCES[mode])
        .filter((sentence): sentence is string => sentence !== undefined)
        .join(' ');
}

export const NAME_PLACEHOLDERS: Record<PackageFormData['type'], string> = {
    composer: 'vendor/paket',
    npm: '@scope/name',
    python: 'projektname',
    docker: 'meinapp',
};

/** The command that creates versions of a publish-mode package, for the publish note. */
export function uploadCommand(type: string): string {
    if (type === 'npm') {
        return 'npm publish';
    }
    return type === 'docker' ? 'docker push' : 'twine upload';
}

/** V23: the registry list is called what the rest of the console calls it. */
export const REGISTRIES_LABEL = 'Registries';
export const NO_REGISTRIES = 'Keine Registries vorhanden.';

/** The name field's hint while the probe fills it in. */
export const NAME_FROM_PROBE = 'Wird beim „Prüfen" automatisch aus dem Repository übernommen.';

export const PROBE_BUTTON = 'Prüfen';
export const PROBE_BUTTON_BUSY = 'Prüfe…';

export const PRIVATE_REPOSITORY_LABEL = 'Privates Repository (Token nötig)';
export const STORED_TOKEN_HELP = 'Verwaltete Git-Tokens unter „Git-Tokens" (org-weit wiederverwendbar). Oder unten ein Einmal-Token einfügen.';
export const TOKEN_PLACEHOLDER = 'z. B. GitHub PAT (ghp_…)';
export const TOKEN_HELP = 'Nur für HTTPS. Wird verschlüsselt gespeichert und für Prüfen/Sync verwendet.';
export const NO_MIRROR_SOURCE = 'Keine passende Mirror-Quelle vorhanden. Unter „Mirror-Quellen" eine für diesen Pakettyp anlegen.';

/**
 * The stored-token select's value for „Kein Token / öffentlich". The select engine reserves
 * `''` for "nothing chosen" and draws no option for it, so the no-token choice needs a value
 * of its own to stay choosable after a token was picked. Credential ids are UUIDs, so this
 * never collides with one; credentialFromChoice() maps it back to the `''` the server expects.
 */
export const NO_CREDENTIAL_CHOICE = 'none';

export function credentialChoices(credentials: readonly GitCredentialOption[]): { value: string; label: string }[] {
    return [
        { value: NO_CREDENTIAL_CHOICE, label: 'Kein Token / öffentlich' },
        ...credentials.map((c) => ({ value: c.id, label: `${c.name} (${c.provider})` })),
    ];
}

export function credentialFromChoice(choice: string): string {
    return choice === NO_CREDENTIAL_CHOICE ? '' : choice;
}

/** The probe result's sentences, per source kind. */
export const PROBE_COPY = {
    git: {
        reachable: 'Repository erreichbar.',
        failed: 'Repository konnte nicht gelesen werden.',
        noVersions: 'Keine Tags gefunden — Sync läuft nach dem Anlegen trotzdem.',
        probeFirst: 'Repository zuerst „Prüfen", dann anlegen.',
    },
    mirror: {
        reachable: 'Quelle erreichbar.',
        failed: 'Quelle konnte nicht gelesen werden.',
        noVersions: 'Keine Versionen gefunden — Sync läuft nach dem Anlegen trotzdem.',
        probeFirst: 'Quelle zuerst „Prüfen", dann anlegen.',
    },
} as const;

export function versionsFound(count: number): string {
    return `${count} Version(en) gefunden.`;
}

/**
 * The probe callout's tone. A brix Callout draws every word in its tone's one ink, so the
 * manifest warning or the mirror's withheld-token warning cannot be a red line inside a green
 * box any more: a reachable source that still needs attention gets the warning tone.
 */
export function probeTone(result: ProbeResult): 'success' | 'warning' | 'danger' {
    if (!result.ok) {
        return 'danger';
    }
    if (result.warning || describeManifestOutcome(result)?.tone === 'warning') {
        return 'warning';
    }
    return 'success';
}

/**
 * What the success banner has to add about the manifest, or null when the probe filled the
 * name in and there is nothing to say.
 *
 * A reachable repository whose manifest could not be read used to look exactly like a
 * reachable repository that has no manifest: „Repository erreichbar" and an empty name
 * field. Those call for opposite responses — type the name yourself, versus fix access and
 * probe again — so the banner has to name which one happened. It never repeats git's own
 * words: the probe reports a status, and the reason for it stays in the server log.
 */
export function describeManifestOutcome(result: ProbeResult): { text: string; tone: 'info' | 'warning' } | null {
    if (!result.ok || result.manifest === undefined) {
        return null;
    }

    const file = result.manifest_file ?? 'Manifest-Datei';

    if (result.manifest === 'unreadable') {
        return {
            text: `${file} konnte nicht gelesen werden — ggf. fehlt der Zugriff (privates Repository ohne passendes Token). Zugriff prüfen oder den Namen selbst eintragen.`,
            tone: 'warning',
        };
    }

    if (result.manifest === 'missing') {
        return { text: `Keine ${file} im Repository gefunden — Namen bitte selbst eintragen.`, tone: 'info' };
    }

    if (!result.name) {
        return { text: `${file} enthält keinen Namen — Namen bitte selbst eintragen.`, tone: 'info' };
    }

    return null;
}

/** The only message that invites another attempt. Reserved for failures another attempt can
 * actually fix — a dropped connection or a server-side error. Telling an operator to retry a
 * rejected URL or an expired session is an instruction that can never succeed. */
export const PROBE_RETRY_MESSAGE = 'Prüfung fehlgeschlagen — bitte erneut versuchen.';

/** The part of `fetch`'s Response that reading a failure needs. Declared structurally so the
 * helper is callable from a plain unit test without a DOM. */
export interface ProbeResponseLike {
    status: number;
    json(): Promise<unknown>;
}

export interface ProbeFailure {
    /** Per-field validation messages (422 only), keyed by field name, first message per
     * field — the shape PackagePicker.vue binds its per-field InputErrors to. */
    errors: Record<string, string>;
    /** One line for a general error banner. For a 422 this is the first field message, so a
     * caller with nowhere to put field errors still shows the real reason. */
    message: string;
}

function firstMessage(messages: unknown): string {
    return Array.isArray(messages) ? String(messages[0]) : String(messages);
}

/**
 * Turns a failed POST /admin/packages/probe into something an operator can act on.
 *
 * The endpoint fails in shapes that call for different answers, and collapsing them into one
 * "bitte erneut versuchen" is what made a rejected repository URL undiagnosable: the create
 * mask gates „Anlegen" on a successful probe, so a permanent rejection reported as a
 * transient one leaves the button disabled forever with no way to learn why. A git-level
 * failure is not handled here at all — that returns HTTP 200 with `{ok: false, error}` and
 * is already displayed verbatim.
 *
 * Pass `null` for a thrown fetch (no response at all — DNS, offline, aborted connection).
 */
export async function describeProbeFailure(response: ProbeResponseLike | null): Promise<ProbeFailure> {
    // No response: the request never completed. Genuinely transient.
    if (response === null) {
        return { errors: {}, message: PROBE_RETRY_MESSAGE };
    }

    if (response.status === 422) {
        const body = (await readJson(response)) as { errors?: Record<string, unknown>; message?: unknown } | null;
        const errors: Record<string, string> = {};
        for (const [field, messages] of Object.entries(body?.errors ?? {})) {
            errors[field] = firstMessage(messages);
        }
        const first = Object.values(errors)[0];
        return {
            errors,
            // A 422 without a usable `errors` bag is not something a retry fixes either, so
            // it does not fall through to the retry message.
            message: first ?? (typeof body?.message === 'string' ? body.message : 'Die Angaben wurden abgelehnt — bitte die Eingaben prüfen.'),
        };
    }

    if (response.status === 403) {
        return { errors: {}, message: 'Keine Berechtigung: Dieses Konto darf Repositories nicht prüfen.' };
    }

    // Laravel's expired-session status. The CSRF token in the page is stale, so every further
    // request from this page fails the same way until it is reloaded.
    if (response.status === 419) {
        return { errors: {}, message: 'Die Sitzung ist abgelaufen. Bitte die Seite neu laden und erneut anmelden.' };
    }

    // The endpoint is rate-limited (throttle:10,1). Waiting, not retrying at once, is the fix.
    if (response.status === 429) {
        return { errors: {}, message: 'Zu viele Prüfungen in kurzer Zeit — bitte kurz warten.' };
    }

    // A server-side fault may well be gone on the next attempt.
    if (response.status >= 500) {
        return { errors: {}, message: PROBE_RETRY_MESSAGE };
    }

    return { errors: {}, message: `Prüfung nicht möglich (HTTP ${response.status}).` };
}

async function readJson(response: ProbeResponseLike): Promise<unknown> {
    try {
        return await response.json();
    } catch {
        // A body that is not JSON (an HTML error page from a proxy, say) must not turn a
        // readable failure into an unhandled rejection.
        return null;
    }
}
