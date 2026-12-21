<?php

namespace App\Models;

use App\Enums\GitProvider;
use App\Enums\PackageSourceMode;
use App\Enums\PackageType;
use App\Enums\SyncStatus;
use App\Services\Licence\VersionEntitlement;
use App\Support\AbandonmentNotice;
use App\Support\CredentialUrl;
use App\Support\RepositoryAuthority;
use Database\Factories\PackageFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * @property-read GroupPackage|OrganizationPackage $pivot The pivot row: a registry assignment when
 *                                                        loaded through Group::packages() or
 *                                                        Package::groups(), an org-wide licence
 *                                                        through Organization::licensedPackages()
 *                                                        or Package::organizations().
 */
class Package extends Model
{
    /** @use HasFactory<PackageFactory> */
    use HasFactory, HasUuids, LogsActivity {
        // Aliased so the override below can call through: LogsActivity is a trait, so a
        // method of the same name on the class replaces it outright and `parent::` reaches
        // Model, which has none.
        LogsActivity::buildChanges as protected spatieBuildChanges;
    }

    /**
     * Keeps `repository_token_host` truthful without any write path having to remember it.
     *
     * The binding is stamped exactly when the token itself is written, never when the URL
     * moves: re-deriving it from a changed URL would rebind the secret to whatever the
     * caller just typed, which is the retarget this exists to refuse. Entering a token is
     * the act that names its destination.
     */
    protected static function booted(): void
    {
        static::saving(function (self $package): void {
            if (! $package->isDirty('repository_token')) {
                return;
            }

            $package->repository_token_host = $package->repository_token === null
                ? null
                : RepositoryAuthority::of($package->repository_url);
        });
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->useLogName('package')
            ->logOnly(['name', 'type', 'repository_url', 'sync_status', 'abandoned_at', 'replacement_package', 'abandonment_reason'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges();
    }

    /**
     * Keeps a git PAT out of `activity_log.properties`.
     *
     * `repository_url` legitimately carries `https://x-access-token:<PAT>@github.com/…` —
     * that is the supported inline shape and CredentialUrl exists because the column cannot
     * simply reject it. Logging the raw value put the secret in a second table, in
     * cleartext, where it outlives the rotation that answers a leak and is rendered to any
     * reader of the activity view. Redacted rather than dropped: which host a repository
     * moved to is the audit-relevant fact, and a bare boolean would lose it.
     *
     * The dirty comparison in the parent runs on the real values, so what is logged is
     * still exactly what changed.
     *
     * @return array<string, mixed>
     */
    protected function buildChanges(string $processingEvent): array
    {
        $changes = $this->spatieBuildChanges($processingEvent);

        foreach (['attributes', 'old'] as $bag) {
            if (is_array($changes[$bag] ?? null) && array_key_exists('repository_url', $changes[$bag])) {
                $changes[$bag]['repository_url'] = CredentialUrl::redact($changes[$bag]['repository_url']);
            }
        }

        return $changes;
    }

    protected $fillable = [
        'organization_id',
        'shared',
        'type',
        'source_mode',
        'name',
        'description',
        'readme_html',
        'repository_url',
        'repository_token',
        'git_credential_id',
        'mirror_source_id',
        'mirror_name',
        'sync_status',
        'sync_error',
        'synced_at',
        'dist_tags',
        'abandoned_at',
        'replacement_package',
        'abandonment_reason',
        'retention_policy_id',
        'retention_rules',
        'auto_created_at',
    ];

    /**
     * Never serialise the git access token — it must not reach the frontend or API.
     *
     * @var list<string>
     */
    protected $hidden = [
        'repository_token',
    ];

    protected function casts(): array
    {
        return [
            'type' => PackageType::class,
            'source_mode' => PackageSourceMode::class,
            'sync_status' => SyncStatus::class,
            'synced_at' => 'datetime',
            'dist_tags' => 'array',
            'abandoned_at' => 'datetime',
            // When a `docker push` created this row on its own, and null for every other
            // origin. Provenance, not a second created_at — see the migration.
            'auto_created_at' => 'datetime',
            // Anonymous inline retention rules — tier 0 of the resolution chain. Null is
            // the ordinary state and means "ask the next tier".
            'retention_rules' => 'array',
            'shared' => 'bool',
            // Encrypted at rest; decrypted transparently when building git auth.
            // Encrypted like `repository_token` beside it: this column legitimately carries a
            // git credential (see App\Support\CredentialUrl), and was the one such column
            // left in the clear. NOT moved into `repository_token` instead — gitAuth()'s
            // inline branch always answers GitProvider::GitHub with a null username, so a
            // migrated `oauth2:…@gitlab` would silently start authenticating as
            // `x-access-token` at the next sync.
            'repository_url' => 'encrypted',
            'repository_token' => 'encrypted',
        ];
    }

    /**
     * Whether this package is populated by mirroring a git repository's tags.
     *
     * The stored column is the answer, with no per-type special case on top: every writer
     * resolves the mode through `PackageSourceMode::allowedFor()` before saving, so a
     * Composer row always carries `git` — that rule lives on the enum and only there.
     */
    public function isGitSourced(): bool
    {
        return $this->source_mode === PackageSourceMode::Git;
    }

    /**
     * Whether this package is populated by pushing artifacts (npm publish / twine upload).
     *
     * Reads the stored mode directly rather than `! isGitSourced()` — that used to be
     * equivalent when Publish and Git were the only two modes, but Mirror made it false:
     * a mirror-sourced package is not git-sourced either, yet it is populated by
     * MirrorImporter reaching out to a foreign registry, not by a client pushing artifacts,
     * so it must answer false here too.
     */
    public function isPublishSourced(): bool
    {
        return $this->source_mode === PackageSourceMode::Publish;
    }

    /**
     * Whether this package is populated by mirroring a foreign Composer/npm/PyPI registry
     * through a reusable, org-level MirrorSource — see PackageSourceMode's doc comment for
     * how this mode relates to the other two.
     */
    public function isMirrorSourced(): bool
    {
        return $this->source_mode === PackageSourceMode::Mirror;
    }

    /** Whether an operator has retired this package. */
    public function isAbandoned(): bool
    {
        return $this->abandoned_at !== null;
    }

    /**
     * The wording for this package's abandonment, or null while it is live.
     *
     * Returning null rather than an empty notice is what keeps the metadata builders from
     * emitting the key at all on a live package — a builder that always writes `abandoned`
     * or `deprecated` would mark the entire registry as retired.
     */
    public function abandonmentNotice(): ?AbandonmentNotice
    {
        if (! $this->isAbandoned()) {
            return null;
        }

        return new AbandonmentNotice($this->replacement_package, $this->abandonment_reason);
    }

    /**
     * @return HasMany<PackageVersion, $this>
     */
    public function versions(): HasMany
    {
        return $this->hasMany(PackageVersion::class)->orderByDesc('released_at');
    }

    /**
     * Python distribution files (sdists/wheels) served over the PEP 503 simple API.
     * Only ever populated for PackageType::Python.
     *
     * @return HasMany<PythonDist, $this>
     */
    public function pythonDists(): HasMany
    {
        return $this->hasMany(PythonDist::class);
    }

    /**
     * OCI manifests pushed to this repository. Only ever populated for PackageType::Docker.
     *
     * @return HasMany<OciManifest, $this>
     */
    public function ociManifests(): HasMany
    {
        return $this->hasMany(OciManifest::class);
    }

    /**
     * OCI tags in this repository. Only ever populated for PackageType::Docker.
     *
     * @return HasMany<OciTag, $this>
     */
    public function ociTags(): HasMany
    {
        return $this->hasMany(OciTag::class);
    }

    /**
     * Blob upload sessions currently open against this repository. Only ever populated for
     * PackageType::Docker.
     *
     * Read by the storage sweeper, which must not delete an empty push-created repository
     * while a session a client may still resume is attached to it: the package delete
     * cascades to `oci_blob_uploads`, so it would take the session with it.
     *
     * @return HasMany<OciBlobUpload, $this>
     */
    public function ociBlobUploads(): HasMany
    {
        return $this->hasMany(OciBlobUpload::class);
    }

    /**
     * The retention policy this package selects, if any.
     *
     * Null is the ordinary state and means "ask the next tier", not "keep everything" —
     * App\Services\Oci\Retention\RetentionPolicyResolver owns that chain. Nothing should
     * read this relation to decide what applies to a package; read the resolver.
     *
     * @return BelongsTo<RetentionPolicy, $this>
     */
    public function retentionPolicy(): BelongsTo
    {
        return $this->belongsTo(RetentionPolicy::class);
    }

    /**
     * The organization that owns this package. A package may only be attached to
     * registries of this organization — see GuardsPackageAttachment.
     *
     * @return BelongsTo<Organization, $this>
     */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /**
     * The organizations holding an org-wide licence for this package.
     *
     * The licence is the CEILING on every `group_package` row of the same organization —
     * see {@see VersionEntitlement::boundsFor()} — and is served
     * at `/o/{orgSlug}` even when no registry of that organization carries the package.
     * Only a `shared` package may hold one; AssignmentWriter refuses anything else.
     *
     * @return BelongsToMany<Organization, $this, OrganizationPackage>
     */
    public function licensedOrganizations(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'organization_package')
            ->using(OrganizationPackage::class)
            ->withPivot('available_until', 'version_min', 'version_max');
    }

    /**
     * @return BelongsToMany<Group, $this, GroupPackage>
     */
    public function groups(): BelongsToMany
    {
        return $this->belongsToMany(Group::class)
            ->using(GroupPackage::class)
            ->withPivot('version_constraint', 'available_until', 'version_min', 'version_max');
    }

    /**
     * @return BelongsTo<GitCredential, $this>
     */
    public function gitCredential(): BelongsTo
    {
        return $this->belongsTo(GitCredential::class);
    }

    /**
     * The reusable, org-level mirror source this package imports versions from. Only ever
     * populated for a mirror-sourced package (isMirrorSourced()); nullOnDelete means this
     * can go null again if the source is later deleted, without taking the package with it.
     *
     * @return BelongsTo<MirrorSource, $this>
     */
    public function mirrorSource(): BelongsTo
    {
        return $this->belongsTo(MirrorSource::class);
    }

    /**
     * Effective git authentication for syncing this package's repository. Prefers an
     * assigned managed credential (with its provider), else the inline per-package token
     * (treated as a GitHub token).
     *
     * @return array{token: ?string, provider: GitProvider, username: ?string}
     */
    public function gitAuth(): array
    {
        $credential = $this->gitCredential;
        if ($credential !== null) {
            // Checked at every sync, not only at assignment time: un-sharing a credential
            // (dropping is_global, or removing this organization from sharedOrganizations)
            // must end the grant for the very next sync, not merely for the next time
            // someone opens the assignment dropdown. SyncPackage::handle() already refuses
            // this earlier, with a clear German message and without reaching this method at
            // all — this is the same "last line of defence" gitAuth() already keeps for a
            // host mismatch below, for any caller that reaches this method without going
            // through that preflight.
            if (! $credential->isUsableBy($this->organization)) {
                return ['token' => null, 'provider' => $credential->provider, 'username' => $credential->username];
            }

            // Last line of defence: a credential is bound to one host, so a repository URL
            // that no longer matches gets no token rather than leaking it to that host.
            if (! $credential->permits($this->repository_url)) {
                return ['token' => null, 'provider' => $credential->provider, 'username' => $credential->username];
            }

            $credential->forceFill(['last_used_at' => now()])->saveQuietly();

            return ['token' => $credential->token, 'provider' => $credential->provider, 'username' => $credential->username];
        }

        // The inline column gets the check the managed one already has. `repository_token_host`
        // records the authority the token was entered for, so a repository_url that has since
        // moved — to another port of the same host, which the old console guard could not
        // see, or by any writer that does not pass through the console at all — gets no token
        // rather than shipping the organization's PAT to an address someone else named.
        // Fails closed on a null binding: a token whose destination is unknown is not sent.
        if ($this->repository_token !== null
            && RepositoryAuthority::of($this->repository_url) !== $this->repository_token_host) {
            return ['token' => null, 'provider' => GitProvider::GitHub, 'username' => null];
        }

        return ['token' => $this->repository_token, 'provider' => GitProvider::GitHub, 'username' => null];
    }
}
