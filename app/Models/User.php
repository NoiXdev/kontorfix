<?php

namespace App\Models;

use App\Enums\AccountType;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Passkeys\Contracts\PasskeyUser;
use Laravel\Passkeys\Passkey;
use Laravel\Passkeys\PasskeyAuthenticatable;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * @property string|null $email Nullable since migrations/2026_08_05_000004_make_users_email_nullable.php,
 *                              for robot (service) accounts, which carry no mailbox. That migration
 *                              drops the NOT NULL constraint via a raw `DB::statement()` ALTER, which
 *                              Larastan's migration scanner cannot see, so this overrides its otherwise
 *                              non-nullable inference from the original create_users_table migration.
 * @property string|null $two_factor_secret
 * @property list<string>|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property int|null $two_factor_last_timestamp
 * @property Carbon|null $invitation_sent_at
 * @property-read Collection<int, Passkey> $passkeys
 */
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasUuids, LogsActivity, Notifiable, PasskeyAuthenticatable;

    public function getActivitylogOptions(): LogOptions
    {
        // Deliberately never logs password / 2FA columns — only safe profile fields.
        return LogOptions::defaults()
            ->useLogName('user')
            ->logOnly(['name', 'email', 'role', 'is_super_admin', 'organization_id', 'account_type'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges();
    }

    /**
     * Default values for new (not yet loaded from the DB) model instances.
     * Keeps the in-memory state in sync with the DB default of `account_type`,
     * since UUID inserts don't return defaulted columns via RETURNING.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'account_type' => 'human',
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'organization_id',
        'role',
        'is_super_admin',
        'account_type',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_super_admin' => 'bool',
            'account_type' => AccountType::class,
            'invitation_sent_at' => 'datetime',
            'two_factor_secret' => 'encrypted',
            'two_factor_recovery_codes' => 'encrypted:array',
            'two_factor_confirmed_at' => 'datetime',
            'two_factor_last_timestamp' => 'integer',
        ];
    }

    /**
     * The user's home organization — anchors role and operator status.
     *
     * @return BelongsTo<Organization, $this>
     */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /**
     * Additional organizations the user was granted access to, beyond the home org.
     *
     * @return BelongsToMany<Organization, $this>
     */
    public function organizations(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class)->withPivot('role')->withTimestamps();
    }

    /**
     * Global super-admin: may do everything across every organization. The admin of the
     * operator organization is grandfathered in (that account has always been the
     * "can do everything" login), so existing installs keep working.
     */
    public function isSuperAdmin(): bool
    {
        return (bool) $this->is_super_admin
            || ($this->role === UserRole::Admin && (bool) $this->organization?->is_operator);
    }

    /**
     * The user's role within a specific organization: their home-org role for the home
     * org, the membership role for an additional org, or null when they are not a member.
     * A super-admin is treated as admin everywhere.
     */
    public function roleIn(?string $organizationId): ?UserRole
    {
        if ($organizationId === null) {
            return null;
        }

        if ($this->isSuperAdmin()) {
            return UserRole::Admin;
        }

        if ($organizationId === $this->organization_id) {
            return $this->role;
        }

        $membership = $this->organizations->firstWhere('id', $organizationId)
            ?? $this->organizations()->whereKey($organizationId)->first();

        $pivotRole = $membership?->getRelationValue('pivot')?->getAttribute('role');

        return $pivotRole !== null ? UserRole::from($pivotRole) : null;
    }

    /** Whether the user is admin/maintainer of the given organization (or super-admin). */
    public function administers(?string $organizationId): bool
    {
        return in_array($this->roleIn($organizationId), [UserRole::Admin, UserRole::Maintainer], true);
    }

    /**
     * Organizations the user may administer (admin or maintainer). A super-admin
     * administers every organization.
     *
     * @return list<string>
     */
    public function administeredOrganizationIds(): array
    {
        if ($this->isSuperAdmin()) {
            return Organization::query()->pluck('id')->all();
        }

        $ids = [];

        if (in_array($this->role, [UserRole::Admin, UserRole::Maintainer], true) && $this->organization_id !== null) {
            $ids[] = $this->organization_id;
        }

        foreach ($this->organizations as $org) {
            $pivotRole = $org->getRelationValue('pivot')?->getAttribute('role');
            if (in_array($pivotRole, [UserRole::Admin->value, UserRole::Maintainer->value], true)) {
                $ids[] = $org->id;
            }
        }

        return array_values(array_unique($ids));
    }

    /**
     * Whether this account acts FOR THE OPERATOR rather than for a customer.
     *
     * THE ONE STATEMENT OF THAT QUESTION FOR THE PORTAL. It had two, and they disagreed: the
     * portal gate (ResolvePortalContext::mayOpen) asked this, while GroupPolicy::view() asked
     * the much narrower `role === Admin && organization?->is_operator`. An operator-
     * organization maintainer, and anyone holding an operator role through a membership, were
     * therefore admitted to a customer's portal and then answered 403 on every registry
     * inside it — a portal with pages its own gate refuses. Spec decision 4 (an operator sees
     * what the customer sees) is not met while the two can differ, so both now call this.
     *
     * TWO CHARACTER-IDENTICAL COPIES OF THE NARROW VERSION SURVIVE OUTSIDE THE PORTAL:
     * RegistryTokenPolicy::delete() and the `viewApiDocs` gate in AppServiceProvider. Both
     * are dead code for the same reason the third one was — the condition IS isSuperAdmin()'s
     * grandfather clause, and Gate::before answers for that population before either runs —
     * but replacing them is a decision about token deletion and about who may read the
     * management API reference, not about the portal, so they are named here rather than
     * quietly widened by this change.
     *
     * A super-admin first and on its own terms, not as a shortcut past the scan below: the
     * scan can only answer yes if an `is_operator` row exists, and the `is_super_admin` flag
     * is not conditional on one. Without this clause an instance with no operator
     * organization would refuse its own super-admin. (Through Gate::before, a super-admin
     * short-circuits every policy anyway; this keeps the method true when called directly.)
     *
     * Below that: admin OR MAINTAINER of an operator organization, held by home role or by
     * an organization membership's pivot role — administeredOrganizationIds() covers all
     * four shapes. That breadth is deliberate (they administer the operator organization),
     * but it is not readable from the helper's name, hence spelling it out here.
     */
    public function administersOperatorOrganization(): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        $administered = $this->administeredOrganizationIds();

        return Organization::query()->where('is_operator', true)->pluck('id')
            ->contains(fn (string $id): bool => in_array($id, $administered, true));
    }

    /** Whether the user may reach the admin console at all (super-admin or org admin/maintainer). */
    public function canAdministerConsole(): bool
    {
        return $this->isSuperAdmin() || $this->administeredOrganizationIds() !== [];
    }

    /**
     * Whether the account carries privilege from *any* source: the global super-admin flag,
     * an admin/maintainer role in the home organization, or an admin/maintainer role on a
     * per-organization membership. Meant for guards that protect a credential path (such as
     * federated auto-linking), so it deliberately errs wide — the home-org role column counts
     * even for an account that currently administers no organization.
     */
    public function isPrivileged(): bool
    {
        return $this->isSuperAdmin()
            || in_array($this->role, [UserRole::Admin, UserRole::Maintainer], true)
            || $this->canAdministerConsole();
    }

    /**
     * All organization ids the user can see registries of: the home org plus every
     * additional membership. This is the set portal visibility and token scoping
     * are built on.
     *
     * @return list<string>
     */
    public function accessibleOrganizationIds(): array
    {
        return collect([$this->organization_id])
            ->merge($this->organizations()->pluck('organizations.id'))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    public function belongsToOrganization(string $organizationId): bool
    {
        return in_array($organizationId, $this->accessibleOrganizationIds(), true);
    }

    /**
     * @return HasMany<OidcIdentity, $this>
     */
    public function oidcIdentities(): HasMany
    {
        return $this->hasMany(OidcIdentity::class);
    }

    /**
     * @return HasMany<ApiKey, $this>
     */
    public function apiKeys(): HasMany
    {
        return $this->hasMany(ApiKey::class);
    }

    /**
     * Personal registry tokens issued by (and for) this account.
     *
     * @return HasMany<RegistryToken, $this>
     */
    public function registryTokens(): HasMany
    {
        return $this->hasMany(RegistryToken::class);
    }

    /**
     * Deleting an account must take its personal registry tokens with it. The FK is
     * `nullOnDelete`, so without this the row survives with `user_id = null` — silently
     * promoting a departed person's personal credential into an ownerless organization
     * token that nobody recognises as stale.
     */
    protected static function booted(): void
    {
        static::deleting(function (self $user) {
            $user->registryTokens()->delete();
        });
    }

    /**
     * Only people: accounts of type human, as the user directory lists them.
     *
     * @param  Builder<User>  $query
     */
    public function scopeHumans(Builder $query): void
    {
        $query->where('account_type', AccountType::Human);
    }

    /**
     * Number of humans with effective super-admin reach. Robots sign in by API key only, so
     * a global robot must not keep the console reachable: it never counts here (V71).
     */
    public static function effectiveHumanSuperAdminCount(): int
    {
        return static::query()->humans()->with('organization')->get()
            ->filter(fn (self $user): bool => $user->isSuperAdmin())->count();
    }

    /**
     * Whether this user is the last human with effective super-admin reach. The one rule behind
     * the profile page's disabled delete row and the refusal in `ProfileController::destroy`.
     */
    public function isLastSuperAdmin(): bool
    {
        return $this->isSuperAdmin() && static::effectiveHumanSuperAdminCount() <= 1;
    }

    public function hasOpenInvitation(): bool
    {
        return $this->invitation_sent_at !== null;
    }

    public function isRobot(): bool
    {
        return $this->account_type === AccountType::Robot;
    }

    /**
     * A robot is a service account with no mailbox (RobotController stores a null email),
     * so it can never complete an email verification. Every creation path already stamps
     * `email_verified_at`, but short-circuiting here makes the guarantee independent of
     * that column: a robot is never pushed into the verification flow, whatever the data
     * says.
     */
    public function hasVerifiedEmail(): bool
    {
        return $this->isRobot() || parent::hasVerifiedEmail();
    }

    public function hasEnabledTwoFactor(): bool
    {
        return ! is_null($this->two_factor_secret);
    }

    public function hasConfirmedTwoFactor(): bool
    {
        return $this->hasEnabledTwoFactor() && ! is_null($this->two_factor_confirmed_at);
    }

    /** @return list<string> */
    public function recoveryCodes(): array
    {
        return $this->two_factor_recovery_codes ?? [];
    }

    /** Consumes (removes) exactly one recovery code and saves. */
    public function replaceRecoveryCode(string $code): void
    {
        $this->forceFill([
            'two_factor_recovery_codes' => array_values(array_filter(
                $this->recoveryCodes(),
                fn (string $c) => ! hash_equals($c, $code),
            )),
        ])->save();
    }
}
