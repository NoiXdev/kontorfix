import { describe, expect, it } from 'vitest';
import {
    credentialChoices,
    credentialFromChoice,
    describeManifestOutcome,
    describeProbeFailure,
    effectiveSourceMode,
    initialSourceMode,
    isGitMode,
    isMirrorMode,
    NAME_PLACEHOLDERS,
    NO_CREDENTIAL_CHOICE,
    NO_REGISTRIES,
    PROBE_COPY,
    PROBE_RETRY_MESSAGE,
    probeTone,
    REGISTRIES_LABEL,
    sourceModeHelp,
    uploadCommand,
    versionsFound,
    type ProbeResponseLike,
    type ProbeResult,
    type SourceModeMap,
} from './packageForm';

/** Mirrors PackageSourceMode::allowedFor() for the three source-having types. */
const sourceModes: SourceModeMap = {
    composer: [
        { value: 'git', label: 'Git-Mirror' },
        { value: 'mirror', label: 'Mirror (fremde Registry)' },
    ],
    npm: [
        { value: 'publish', label: 'Publish (Push)' },
        { value: 'mirror', label: 'Mirror (fremde Registry)' },
    ],
    python: [
        { value: 'publish', label: 'Publish (Push)' },
        { value: 'git', label: 'Git-Mirror' },
        { value: 'mirror', label: 'Mirror (fremde Registry)' },
    ],
    docker: [{ value: 'publish', label: 'Publish (Push)' }],
};

/** A stand-in for the part of `fetch`'s Response the helper reads. */
function response(status: number, body?: unknown): ProbeResponseLike {
    return {
        status,
        json: () => (body === undefined ? Promise.reject(new SyntaxError('Unexpected end of JSON input')) : Promise.resolve(body)),
    };
}

describe('describeProbeFailure', () => {
    // The reported bug: POST /admin/packages/probe answers a rejected repository URL with a
    // 422 whose body names the reason, the create mask threw the body away, and „Anlegen"
    // stays disabled until a probe succeeds — so the operator was told to retry something
    // that could never work.
    it('surfaces the field message from a 422 body', async () => {
        const failure = await describeProbeFailure(
            response(422, {
                message: 'The given data was invalid.',
                errors: { repository_url: ['Die Repository-URL muss mit https:// oder ssh:// beginnen.', 'Zweite Meldung.'] },
            }),
        );

        expect(failure.errors).toEqual({ repository_url: 'Die Repository-URL muss mit https:// oder ssh:// beginnen.' });
        expect(failure.message).toBe('Die Repository-URL muss mit https:// oder ssh:// beginnen.');
        expect(failure.message).not.toBe(PROBE_RETRY_MESSAGE);
    });

    it('maps every field of a 422 body to its first message', async () => {
        const failure = await describeProbeFailure(response(422, { errors: { repository_url: ['URL ungültig.'], type: ['Typ ungültig.'] } }));

        expect(failure.errors).toEqual({ repository_url: 'URL ungültig.', type: 'Typ ungültig.' });
    });

    // A permanent failure reported as a transient one is the bug itself, so each of these
    // has to be its own message and none of them may invite another attempt.
    it('reports a 403 as a missing permission, without suggesting a retry', async () => {
        const failure = await describeProbeFailure(response(403, { message: 'This action is unauthorized.' }));

        expect(failure.message).toContain('Keine Berechtigung');
        expect(failure.message).not.toBe(PROBE_RETRY_MESSAGE);
        expect(failure.message).not.toContain('erneut versuchen');
        expect(failure.errors).toEqual({});
    });

    it('reports a 419 as an expired session that needs a reload, without suggesting a retry', async () => {
        const failure = await describeProbeFailure(response(419, { message: 'CSRF token mismatch.' }));

        expect(failure.message).toContain('Sitzung ist abgelaufen');
        expect(failure.message).toContain('neu laden');
        expect(failure.message).not.toBe(PROBE_RETRY_MESSAGE);
        expect(failure.message).not.toContain('erneut versuchen');
    });

    it('gives 403 and 419 distinct messages', async () => {
        const forbidden = await describeProbeFailure(response(403, {}));
        const expired = await describeProbeFailure(response(419, {}));

        expect(forbidden.message).not.toBe(expired.message);
    });

    // The two cases another attempt can actually fix.
    it('suggests a retry for a server error and for a thrown fetch', async () => {
        expect((await describeProbeFailure(response(500, {}))).message).toBe(PROBE_RETRY_MESSAGE);
        expect((await describeProbeFailure(null)).message).toBe(PROBE_RETRY_MESSAGE);
    });

    it('tells a rate-limited caller to wait rather than to retry at once', async () => {
        const failure = await describeProbeFailure(response(429, {}));

        expect(failure.message).toContain('warten');
        expect(failure.message).not.toBe(PROBE_RETRY_MESSAGE);
    });

    it('names an unexpected status instead of suggesting a retry', async () => {
        const failure = await describeProbeFailure(response(404, {}));

        expect(failure.message).toContain('404');
        expect(failure.message).not.toBe(PROBE_RETRY_MESSAGE);
    });

    // A proxy answering with an HTML error page must not turn a readable failure into an
    // unhandled rejection.
    it('survives a body that is not json', async () => {
        const failure = await describeProbeFailure(response(422));

        expect(failure.errors).toEqual({});
        expect(failure.message).toContain('abgelehnt');
    });
});

describe('isGitMode / isMirrorMode', () => {
    // A value the type does not allow (here: none at all) falls back to the type's first
    // allowed mode, which for Composer is git — so isGitMode answers true from the default.
    it('treats composer as git-mode even with no explicit source_mode', () => {
        expect(isGitMode(sourceModes, 'composer', '')).toBe(true);
        expect(isMirrorMode(sourceModes, 'composer', '')).toBe(false);
    });

    it('is mirror-mode only when explicitly selected — never a type default', () => {
        expect(isMirrorMode(sourceModes, 'composer', 'mirror')).toBe(true);
        expect(isMirrorMode(sourceModes, 'npm', 'mirror')).toBe(true);
        expect(isMirrorMode(sourceModes, 'python', 'mirror')).toBe(true);
    });

    it('is neither git nor mirror for a publish-mode npm/python package', () => {
        expect(isGitMode(sourceModes, 'npm', 'publish')).toBe(false);
        expect(isMirrorMode(sourceModes, 'npm', 'publish')).toBe(false);
        expect(isGitMode(sourceModes, 'python', 'publish')).toBe(false);
        expect(isMirrorMode(sourceModes, 'python', 'publish')).toBe(false);
    });

    it('is git-mode for a python package with source_mode explicitly set to git', () => {
        expect(isGitMode(sourceModes, 'python', 'git')).toBe(true);
        expect(isMirrorMode(sourceModes, 'python', 'git')).toBe(false);
    });

    // The reported bug (V24): Composer + „Mirror (fremde Registry)" showed the git fields,
    // because the type's default answered isGitMode before the explicit choice was read.
    it('is mirror-mode and not git-mode for composer with mirror explicitly chosen', () => {
        expect(isGitMode(sourceModes, 'composer', 'mirror')).toBe(false);
        expect(isMirrorMode(sourceModes, 'composer', 'mirror')).toBe(true);
    });

    // `publish` is not a Composer mode: the type's default (git) stands in for it.
    it('treats a mode the type does not allow as the type default', () => {
        expect(isGitMode(sourceModes, 'composer', 'publish')).toBe(true);
        expect(isMirrorMode(sourceModes, 'docker', 'mirror')).toBe(false);
    });
});

describe('effectiveSourceMode / initialSourceMode', () => {
    it('keeps a value the type allows', () => {
        expect(effectiveSourceMode(sourceModes, 'composer', 'mirror')).toBe('mirror');
        expect(effectiveSourceMode(sourceModes, 'python', 'git')).toBe('git');
    });

    it('falls back to the type default, else to nothing', () => {
        expect(effectiveSourceMode(sourceModes, 'composer', 'publish')).toBe('git');
        expect(effectiveSourceMode(sourceModes, 'docker', 'mirror')).toBe('publish');
        expect(effectiveSourceMode(sourceModes, 'unknown', 'git')).toBe('');
    });

    // The form used to start on `publish`, which Composer — the initial type — refuses.
    it('starts each type on its first allowed mode', () => {
        expect(initialSourceMode(sourceModes, 'composer')).toBe('git');
        expect(initialSourceMode(sourceModes, 'npm')).toBe('publish');
        expect(initialSourceMode(sourceModes, 'unknown')).toBe('');
    });
});

describe('sourceModeHelp', () => {
    it('explains only the modes on offer, in their order', () => {
        expect(sourceModeHelp(['git', 'mirror'])).toBe(
            'Git-Mirror spiegelt Tags aus einem Repository. Mirror übernimmt Versionen aus einer anderen Registry.',
        );
        expect(sourceModeHelp(['publish', 'mirror'])).toBe(
            'Publish (Push) legt Versionen beim Upload an. Mirror übernimmt Versionen aus einer anderen Registry.',
        );
    });

    it('skips a mode it has no sentence for', () => {
        expect(sourceModeHelp(['publish', 'later'])).toBe('Publish (Push) legt Versionen beim Upload an.');
    });
});

describe('form copy', () => {
    it('names a placeholder per type', () => {
        expect(NAME_PLACEHOLDERS).toEqual({ composer: 'vendor/paket', npm: '@scope/name', python: 'projektname', docker: 'meinapp' });
    });

    it('names the upload command of a publish type', () => {
        expect(uploadCommand('npm')).toBe('npm publish');
        expect(uploadCommand('docker')).toBe('docker push');
        expect(uploadCommand('python')).toBe('twine upload');
    });

    // V23: one word for the field and its empty state.
    it('calls the group list Registries', () => {
        expect(REGISTRIES_LABEL).toBe('Registries');
        expect(NO_REGISTRIES).toBe('Keine Registries vorhanden.');
    });

    it('keeps the probe sentences', () => {
        expect(PROBE_COPY.git.reachable).toBe('Repository erreichbar.');
        expect(PROBE_COPY.git.failed).toBe('Repository konnte nicht gelesen werden.');
        expect(PROBE_COPY.git.noVersions).toBe('Keine Tags gefunden — Sync läuft nach dem Anlegen trotzdem.');
        expect(PROBE_COPY.git.probeFirst).toBe('Repository zuerst „Prüfen", dann anlegen.');
        expect(PROBE_COPY.mirror.reachable).toBe('Quelle erreichbar.');
        expect(PROBE_COPY.mirror.failed).toBe('Quelle konnte nicht gelesen werden.');
        expect(PROBE_COPY.mirror.noVersions).toBe('Keine Versionen gefunden — Sync läuft nach dem Anlegen trotzdem.');
        expect(PROBE_COPY.mirror.probeFirst).toBe('Quelle zuerst „Prüfen", dann anlegen.');
        expect(versionsFound(14)).toBe('14 Version(en) gefunden.');
    });
});

describe('credentialChoices / credentialFromChoice', () => {
    // The select engine reserves '' for "nothing chosen" and draws no option for it, so
    // „Kein Token / öffentlich" needs a value of its own to stay choosable.
    it('offers no token first, under a value the engine draws', () => {
        const choices = credentialChoices([{ id: 'c1', name: 'ci-gitlab', provider: 'GitLab' }]);

        expect(choices).toEqual([
            { value: NO_CREDENTIAL_CHOICE, label: 'Kein Token / öffentlich' },
            { value: 'c1', label: 'ci-gitlab (GitLab)' },
        ]);
        expect(NO_CREDENTIAL_CHOICE).not.toBe('');
    });

    it('maps the no-token choice back to an empty credential', () => {
        expect(credentialFromChoice(NO_CREDENTIAL_CHOICE)).toBe('');
        expect(credentialFromChoice('c1')).toBe('c1');
    });
});

describe('probeTone', () => {
    const ok: ProbeResult = { ok: true, versions: [], manifest: 'ok', manifest_file: 'composer.json', name: 'acme/demo' };

    it('is danger for a failed probe and success for a clean one', () => {
        expect(probeTone({ ok: false, versions: [] })).toBe('danger');
        expect(probeTone(ok)).toBe('success');
        expect(probeTone({ ...ok, manifest: 'missing', name: null })).toBe('success');
    });

    // The callout draws every word in one ink, so a warning line inside a success box would
    // read as success: the box takes the warning tone instead.
    it('is warning when the manifest could not be read or the mirror warns', () => {
        expect(probeTone({ ...ok, manifest: 'unreadable', name: null })).toBe('warning');
        expect(probeTone({ ok: true, versions: [], warning: 'Token nicht gesendet.' })).toBe('warning');
    });
});

describe('describeManifestOutcome', () => {
    /** A successful probe, with the manifest fields the server now sends. */
    function probe(extra: Partial<ProbeResult> = {}): ProbeResult {
        return { ok: true, versions: [], manifest: 'ok', manifest_file: 'composer.json', ...extra };
    }

    // The reported bug: „Prüfen" answered a private Composer repository with „Repository
    // erreichbar" and left the name field empty, because the manifest read had failed
    // unauthenticated behind the scenes. A repository that simply has no manifest looked
    // exactly the same, and the two need opposite responses from the operator.
    it('says the manifest could not be read, and points at access', () => {
        const note = describeManifestOutcome(probe({ manifest: 'unreadable', name: null }));

        expect(note?.tone).toBe('warning');
        expect(note?.text).toContain('composer.json');
        expect(note?.text).toContain('Zugriff');
    });

    it('distinguishes a repository that simply has no manifest', () => {
        const note = describeManifestOutcome(probe({ manifest: 'missing', name: null }));

        expect(note?.tone).toBe('info');
        expect(note?.text).toContain('Keine composer.json');
        // Not the access advice: nothing is broken here, the operator just types the name.
        expect(note?.text).not.toContain('Zugriff');
    });

    it('stays silent when the name was discovered', () => {
        expect(describeManifestOutcome(probe({ name: 'acme/demo' }))).toBeNull();
    });

    it('reports a manifest that was read but carries no name', () => {
        const note = describeManifestOutcome(probe({ name: null }));

        expect(note?.tone).toBe('info');
        expect(note?.text).toContain('keinen Namen');
    });

    it('adds nothing to a failed probe — the error banner owns that', () => {
        expect(describeManifestOutcome({ ok: false, error: 'Repository nicht erreichbar.', versions: [] })).toBeNull();
    });

    it('names the manifest by whatever the server said it looked for', () => {
        const note = describeManifestOutcome(probe({ manifest: 'missing', manifest_file: 'pyproject.toml', name: null }));

        expect(note?.text).toContain('pyproject.toml');
    });
});
