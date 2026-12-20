<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AccountType;
use App\Enums\PackageType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreOrganizationRequest;
use App\Http\Requests\Admin\UpdateMembershipRoleRequest;
use App\Http\Requests\Admin\UpdateOrganizationRequest;
use App\Models\Domain;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\RegistryToken;
use App\Models\User;
use App\Services\Portal\PortalUrl;
use App\Services\Registry\OciSettings;
use App\Services\Registry\RegistryTypeService;
use App\Services\Registry\RegistryUrl;
use App\Services\RegistryTokenLifecycleService;
use App\Services\Slugs\SlugClaimGuard;
use App\Support\Licence\OrganizationLicence;
use App\Support\Licence\VersionBounds;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/organizations/Index', [
            // People and robots apart (V71): the customer page shows people only, so a robot
            // counted as „Nutzer“ here would point the operator at someone who is nowhere there.
            'organizations' => Organization::withCount([
                'users as users_count' => fn ($query) => $query->humans(),
                'users as robots_count' => fn ($query) => $query->where('account_type', AccountType::Robot),
                'groups',
            ])->orderBy('name')->get()
                ->map(fn (Organization $org) => [
                    'id' => $org->id,
                    'name' => $org->name,
                    'slug' => $org->slug,
                    'is_operator' => $org->is_operator,
                    'users_count' => $org->users_count,
                    // An aliased count Larastan cannot see as a property.
                    'robots_count' => $org->getAttribute('robots_count'),
                    'groups_count' => $org->groups_count,
                ]),
        ]);
    }

    public function show(Organization $organization, RegistryTypeService $types, RegistryUrl $url, PortalUrl $portal, OciSettings $oci): Response
    {
        return Inertia::render('admin/organizations/Show', [
            'organization' => [
                'id' => $organization->id,
                'name' => $organization->name,
                'slug' => $organization->slug,
                'is_operator' => $organization->is_operator,
                'portal_enabled' => $organization->portal_enabled,
                'notification_cadence' => $organization->notification_cadence,
                // Three states, and the page renders all three: null = inherit the
                // instance setting, true/false = this organization's own answer. Never
                // coalesced to a boolean here — that would make "inherit" unrepresentable
                // and the form would write an explicit false on its first save.
                'oci_auto_create_repositories' => $organization->oci_auto_create_repositories,
                // Changing the slug moves the URL of every registry this organization owns
                // (the organization segment is the first path component of all of them) —
                // the console confirms that before submitting, naming exactly how many.
                'registries_count' => $organization->groups()->count(),
            ],
            // The bare URL form with both slugs left open (see GroupController::index,
            // where the create sheet uses the same thing for the same reason): the slug
            // confirmation dialog substitutes the organization segment for its "before" and
            // "after" preview, and must never assemble a /r/... path of its own.
            'registryUrlTemplate' => $url->template(),
            // The portal's address form, with the organization slug left open, substituted
            // by the same dialog and never assembled on the page. The slug moves the portal
            // as well as the registries, and NEITHER old address keeps answering:
            // `groups.legacy_slug` freezes only the one-segment pre-upgrade address
            // /r/{registry}, so there is no organization-level redirect for the /r/ URLs
            // either (OrganizationSlugEditTest's first case asserts the 404). The dialog
            // names both because both have to be reconfigured — the /r/ ones by whoever
            // maintains the clients, the /c/ one by whoever holds the link.
            'portalPathTemplate' => $portal->template(),
            // Registry-type availability: the instance ceiling, the org's effective set,
            // and whether the org pins an explicit override (vs. inheriting the ceiling).
            'registryTypes' => [
                'global' => $types->globalTypes(),
                'effective' => $types->effectiveFor($organization),
                'overridden' => $organization->enabled_registry_types !== null,
            ],
            // Push-time repository creation: the instance ceiling and what it currently
            // resolves to for this organization, so the page can say what "Erben" means
            // right now instead of leaving the operator to look the ceiling up.
            'ociAutoCreate' => [
                'global' => $oci->autoCreateGloballyEnabled(),
                'effective' => $oci->autoCreateEnabledFor($organization),
            ],
            // `organization:id,name,slug` alongside `domains`: RegistryUrl::path() reads
            // `$group->organization->slug` — a column-restricted eager load that omitted it
            // would yield a silent null there (Eloquent strict mode is off repo-wide), and
            // `pathFor()`'s `string` parameter type turns that into a TypeError instead of a
            // shipped /r//{slug}. See GroupController::index for the identical reasoning.
            'registries' => $organization->groups()->withCount('packages')
                ->with(['domains:id,group_id,hostname', 'organization:id,name,slug'])->get()
                ->map(fn (Group $group) => [
                    'id' => $group->id,
                    'name' => $group->name,
                    'slug' => $group->slug,
                    // The address the operator would paste into a client, stated by the
                    // application rather than re-derived from `slug` in the table cell.
                    'url_path' => $url->path($group),
                    'packages_count' => $group->packages_count,
                    'domains' => $group->domains->map(fn (Domain $domain) => $domain->hostname)->values(),
                ]),
            'users' => $organization->users()->where('account_type', AccountType::Human)->get(['id', 'name', 'email', 'role', 'is_super_admin'])
                // isSuperAdmin() reads the home organization; hand it the one already loaded.
                ->each(fn (User $user) => $user->setRelation('organization', $organization))
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role->value,
                    'is_super_admin' => (bool) $user->is_super_admin,
                    'is_effective_super_admin' => $user->isSuperAdmin(),
                ]),
            // Users with additional (non-home) access to this organization, each with the
            // per-organization role their membership grants.
            'members' => $organization->members()->where('account_type', AccountType::Human)->get(['users.id', 'name', 'email'])
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->getRelationValue('pivot')?->getAttribute('role') ?? UserRole::Member->value,
                ]),
            // Candidates for granting additional access: everyone whose home org is a
            // different one and who is not already an additional member here.
            'assignableUsers' => User::humans()->where('organization_id', '!=', $organization->id)
                ->whereDoesntHave('organizations', fn ($q) => $q->whereKey($organization->id))
                ->orderBy('name')->get(['id', 'name', 'email'])
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                ]),
            'tokens' => $organization->registryTokens()->notRevoked()->with('group:id,name')->get()
                ->map(fn (RegistryToken $token) => [
                    'id' => $token->id,
                    'name' => $token->name,
                    'ability' => $token->ability->value,
                    'group' => $token->group?->name,
                ]),
            // The "Lizenzierte Pakete" section: every org-wide licence this organization
            // holds — the second of the two entry points OrganizationPackageController's own
            // docblock names, writing through the identical route the package page's
            // "Organisationen" block already uses. `expired` is computed here, the same way
            // PackageController::organizationLicences() computes it for the package-page
            // entry point, rather than left to the client to compare against "now" a second
            // time — through the same `OrganizationLicence::isExpired()` that class uses,
            // not a second, independently-written comparison against `now()` that could
            // drift from it.
            'licences' => $organization->licensedPackages()
                ->orderBy('packages.name')
                ->get(['packages.id', 'packages.name', 'packages.type'])
                ->map(function (Package $p): array {
                    $licence = new OrganizationLicence(
                        VersionBounds::fromPivot($p->pivot->version_min, $p->pivot->version_max),
                        $p->pivot->available_until,
                    );

                    return [
                        'package_id' => $p->id,
                        'package_name' => $p->name,
                        'package_type' => $p->type->value,
                        'version_min' => $licence->bounds->min,
                        'version_max' => $licence->bounds->max,
                        // `Y-m-d`, matching PackageController::organizationLicences()'s
                        // `->toDateString()` exactly — LizenzEditor.vue is ONE component
                        // embedded by both this page and the package page, and its
                        // `<input type="date">` both displays and round-trips only that
                        // shape. Sending the pivot's raw `datetime`-cast value here (an ISO
                        // instant) instead of the same date string the other host sends
                        // made the date input silently discard the value on this page while
                        // the other page worked fine — the two payloads must always agree.
                        'available_until' => $licence->availableUntil?->toDateString(),
                        'expired' => $licence->isExpired(),
                    ];
                })->values()->all(),
            // The "Paket lizenzieren" picker's own options: shared, non-Docker packages this
            // organization does not already hold a licence for — shared and not Docker are
            // the two things AssignmentWriter::assertLicensable() refuses outright, kept out
            // of the picker rather than offered and then rejected.
            //
            // Named `licensablePackages` (camelCase), matching this page's OWN top-level
            // payload convention (`registryUrlTemplate`, `portalPathTemplate`,
            // `registryTypes`, `ociAutoCreate`, `assignableUsers` above) — Show.vue's
            // `defineProps<{...}>()` declares it the same way. Vue's prop resolution
            // camelizes a HYPHENATED attribute name, never an UNDERSCORED one, so a
            // `licensable_packages` key here would silently fail to bind to a
            // `licensablePackages` prop (resolving to `undefined`, the raw key landing in
            // `$attrs`) rather than raising anywhere `assertInertia` or `vue-tsc` would
            // catch it — see OrganizationLicenceSectionTest's coupling guard.
            'licensablePackages' => Package::query()
                ->where('shared', true)
                ->where('type', '!=', PackageType::Docker)
                ->whereNotIn('id', $organization->licensedPackages()->pluck('packages.id'))
                ->orderBy('name')
                ->get(['id', 'name', 'type'])
                ->map(fn (Package $p): array => ['id' => $p->id, 'name' => $p->name, 'type' => $p->type->value])
                ->values()->all(),
        ]);
    }

    public function updateRegistryTypes(Request $request, Organization $organization, RegistryTypeService $types): RedirectResponse
    {
        $data = $request->validate([
            'enabled_registry_types' => ['present', 'array'],
            'enabled_registry_types.*' => [Rule::enum(PackageType::class)],
        ]);

        $organization->update([
            'enabled_registry_types' => $types->clampForOrganization($data['enabled_registry_types']),
        ]);

        return back()->with('success', 'Registry-Typen aktualisiert.');
    }

    public function store(StoreOrganizationRequest $request, SlugClaimGuard $slugs): RedirectResponse
    {
        // StoreOrganizationRequest's UnclaimedSlug rule already checked this — this is the
        // authoritative, race-proof re-check immediately before the write. See
        // App\Services\Slugs\SlugClaimGuard's docblock for why both exist.
        $org = $slugs->claimOrganizationSlug(
            (string) $request->validated('slug'),
            fn () => Organization::create([...$request->validated(), 'is_operator' => false]),
        );

        return back()->with('success', "Kunde {$org->name} angelegt.");
    }

    public function update(UpdateOrganizationRequest $request, Organization $organization, SlugClaimGuard $slugs, RegistryTypeService $types): RedirectResponse
    {
        $validated = $request->validated();

        $slugs->claimOrganizationSlug(
            (string) $request->validated('slug'),
            function () use ($organization, $validated, $types) {
                // Only a request that carries the types touches them; the clamp (and the
                // null-when-everything-is-allowed rule) is the one updateRegistryTypes uses.
                if (array_key_exists('enabled_registry_types', $validated)) {
                    $validated['enabled_registry_types'] = $types->clampForOrganization($validated['enabled_registry_types']);
                }

                return $organization->update($validated);
            },
            excludeOrganizationId: $organization->id,
        );

        return back()->with('success', "Kunde {$organization->name} aktualisiert.");
    }

    public function attachMember(Request $request, Organization $organization): RedirectResponse
    {
        // People only (V71): a robot's reach is set on the robots page, never as a member here.
        $data = $request->validate([
            'user_id' => ['required', 'uuid', Rule::exists('users', 'id')->where('account_type', AccountType::Human->value)],
            'role' => ['nullable', Rule::enum(UserRole::class)],
        ]);

        $user = User::findOrFail($data['user_id']);

        if ($user->organization_id === $organization->id) {
            throw ValidationException::withMessages([
                'user_id' => 'Dieser Nutzer gehört bereits fest zu dieser Organisation.',
            ]);
        }

        // The per-organization role this membership grants (defaults to member).
        $role = $data['role'] ?? UserRole::Member->value;
        $organization->members()->syncWithoutDetaching([$user->id => ['role' => $role]]);

        return back()->with('success', "{$user->name} hinzugefügt.");
    }

    public function detachMember(Organization $organization, User $user): RedirectResponse
    {
        $organization->members()->detach($user->id);

        // Personal tokens for an organization the user has left are dead credentials.
        app(RegistryTokenLifecycleService::class)->revokeUnentitled($user);

        return back()->with('success', "{$user->name} entfernt.");
    }

    /**
     * Changes the role of an existing additional membership, in place.
     *
     * Deliberately no token revocation, unlike detachMember(): a role change is not
     * deprovisioning. See UserController::update() for why that path keeps personal tokens.
     */
    public function updateMember(UpdateMembershipRoleRequest $request, Organization $organization, User $user): RedirectResponse
    {
        abort_if($user->isRobot(), 404);
        abort_unless($organization->members()->whereKey($user->id)->exists(), 404);

        $role = UserRole::from($request->validated('role'));
        $organization->members()->updateExistingPivot($user->id, ['role' => $role->value]);

        return back()->with('success', "{$user->name}: Rolle ".ucfirst($role->value).'.');
    }

    public function destroy(Organization $organization): RedirectResponse
    {
        // Packages too, not only users and registries. Deleting every registry first used
        // to leave the organization's packages ownerless but alive — the orphan any tenant
        // who learned an id could claim. restrictOnDelete states the same rule at the
        // database level; this is the readable half.
        if ($message = $this->deletionRefusal($organization)) {
            throw ValidationException::withMessages(['organization' => $message]);
        }

        $name = $organization->name;
        $organization->delete();

        return back()->with('success', "Kunde {$name} gelöscht.");
    }

    /**
     * Why this organization cannot be deleted, or null when it can. The sentence names what
     * is left (V75), in the order Registries, Nutzer, Robots, Pakete, so the operator knows what
     * to remove first. People and robots are counted apart (V71): robots live on their own page.
     */
    private function deletionRefusal(Organization $organization): ?string
    {
        if ($organization->is_operator) {
            return "{$organization->name} ist der Betreiber und lässt sich nicht löschen.";
        }

        $parts = array_values(array_filter([
            $this->countPhrase($organization->groups()->count(), 'Registry', 'Registries'),
            $this->countPhrase($organization->users()->humans()->count(), 'Nutzer', 'Nutzer'),
            $this->countPhrase($organization->users()->where('account_type', AccountType::Robot)->count(), 'Robot', 'Robots'),
            $this->countPhrase($organization->packages()->count(), 'Paket', 'Pakete'),
        ]));

        if ($parts === []) {
            return null;
        }

        $last = array_pop($parts);
        $list = $parts === [] ? $last : implode(', ', $parts).' und '.$last;

        return "{$organization->name} lässt sich nicht löschen. Es gehören noch {$list} dazu. Entfernen Sie diese zuerst.";
    }

    private function countPhrase(int $count, string $singular, string $plural): ?string
    {
        return $count === 0 ? null : $count.' '.($count === 1 ? $singular : $plural);
    }
}
