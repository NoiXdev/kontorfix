<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreUserRequest;
use App\Http\Requests\Admin\UpdateMembershipRoleRequest;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Models\Organization;
use App\Models\User;
use App\Notifications\UserInvitation;
use App\Services\RegistryTokenLifecycleService;
use App\Services\Scope\OrgScope;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct(private readonly RegistryTokenLifecycleService $tokenLifecycle) {}

    public function index(): Response
    {
        // Instance-wide directory by default (only a super-admin/operator-org admin reaches
        // this route at all). When the console's sidebar scope has an active organization
        // selected, narrow the listing to it — the independent client-side org dropdown
        // below stays for fine-filtering within whatever the server already sent.
        $activeOrgId = app(OrgScope::class)->activeId();

        return Inertia::render('admin/users/Index', [
            'users' => User::humans()->with(['organization:id,name,is_operator', 'organizations:id,name'])
                ->when($activeOrgId !== null, fn ($q) => $q->where('organization_id', $activeOrgId))
                ->orderBy('name')->get()
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role->value,
                    'is_super_admin' => (bool) $user->is_super_admin,
                    // Effective reach (flag or operator-org admin), for the badge; the flag above feeds the edit form.
                    'is_effective_super_admin' => $user->isSuperAdmin(),
                    'invitation_pending' => $user->hasOpenInvitation(),
                    'organization_id' => $user->organization_id,
                    'organization' => $user->organization?->name,
                    // Additional memberships beyond the home org, each with its per-org role.
                    'memberships' => $user->organizations->map(fn (Organization $org) => [
                        'id' => $org->id,
                        'name' => $org->name,
                        'role' => $org->getRelationValue('pivot')?->getAttribute('role') ?? UserRole::Member->value,
                    ])->values(),
                ]),
            // Restricted to the active scope when one is selected, so the dropdown never
            // offers an organization the server-side filter above already excludes.
            'organizations' => Organization::when($activeOrgId !== null, fn ($q) => $q->whereKey($activeOrgId))
                ->orderBy('name')->get(['id', 'name'])
                ->map(fn (Organization $org) => [
                    'id' => $org->id,
                    'name' => $org->name,
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/users/Create', [
            'organizations' => Organization::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(StoreUserRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $withPassword = $request->filled('password');

        if (! $withPassword) {
            $validated['password'] = Str::random(40);
        }

        $user = User::create($validated);
        $user->forceFill(['email_verified_at' => now()])->save();

        // Both outcomes go explicitly to the index, not back(): the form now lives on its
        // own `admin/users/create` page, and back() would return there — to a freshly
        // emptied form that renders no `flash.success`. The index shows the new row and the
        // flash.
        if ($withPassword) {
            return redirect()->route('admin.users.index')->with('success', "Nutzer {$user->name} angelegt.");
        }

        $user->forceFill(['invitation_sent_at' => now()])->save();
        $user->notify(new UserInvitation);

        return redirect()->route('admin.users.index')->with('success', "Nutzer {$user->name} eingeladen.");
    }

    public function invite(User $user): RedirectResponse
    {
        abort_if($user->isRobot(), 404);

        $user->forceFill(['invitation_sent_at' => now()])->save();
        $user->notify(new UserInvitation);

        return back()->with('success', 'Einladung erneut gesendet.');
    }

    public function edit(User $user): Response
    {
        abort_if($user->isRobot(), 404);

        // Loaded fresh from the record, not from the index listing's mapped row: this page
        // is reached directly (URL, bookmark, back button), so it cannot rely on anything
        // the listing already had in memory.
        $user->loadMissing(['organization:id,name', 'organizations:id,name']);

        return Inertia::render('admin/users/Edit', [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'is_super_admin' => (bool) $user->is_super_admin,
                'organization_id' => $user->organization_id,
                // The edit page manages additional-org memberships (attach/detach), so it
                // needs the same per-org role data the index listing computes.
                'memberships' => $user->organizations->map(fn (Organization $org) => [
                    'id' => $org->id,
                    'name' => $org->name,
                    'role' => $org->getRelationValue('pivot')?->getAttribute('role') ?? UserRole::Member->value,
                ])->values(),
            ],
            'organizations' => Organization::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(UpdateUserRequest $request, User $user): RedirectResponse
    {
        abort_if($user->isRobot(), 404);

        $validated = $request->validated();

        // Never let the last remaining human super-admin lose global access — that would lock
        // everyone out of instance administration.
        if ($user->isSuperAdmin()
            && ! $this->wouldRemainSuperAdmin($user, $validated)
            && User::effectiveHumanSuperAdminCount() <= 1) {
            throw ValidationException::withMessages([
                'user' => 'Der letzte Super-Admin kann nicht herabgestuft werden.',
            ]);
        }

        $user->update($validated);

        // Deliberately no revokeUnentitled() here. A role or home-organization change is
        // a dropdown in the same form as the name and the email, and it is the one
        // lifecycle event that happens to a *current* employee — an accidental
        // Maintainer -> Member toggle must not permanently take that person's publish
        // tokens away. It does not have to: RegistryToken::ownerIsStillEntitled() refuses
        // such a token at resolution time and follows the role back up when the mistake
        // is corrected. Revocation is reserved for actual deprovisioning (detaching a
        // membership, deleting the account).

        return back()->with('success', "Nutzer {$user->name} aktualisiert.");
    }

    public function attachOrganization(Request $request, User $user): RedirectResponse
    {
        // People only (V71), like edit, update and invite: a robot's reach is set on its own page.
        abort_if($user->isRobot(), 404);

        $data = $request->validate([
            'organization_id' => ['required', 'uuid', 'exists:organizations,id'],
            'role' => ['nullable', Rule::enum(UserRole::class)],
        ]);

        // The home org is already an implicit membership — attaching it again would be
        // a redundant (and confusing) pivot row.
        if ($data['organization_id'] === $user->organization_id) {
            throw ValidationException::withMessages([
                'organization_id' => 'Das ist bereits die Heim-Organisation des Nutzers.',
            ]);
        }

        // Per-org role for the membership (defaults to member).
        $role = $data['role'] ?? UserRole::Member->value;
        $user->organizations()->syncWithoutDetaching([$data['organization_id'] => ['role' => $role]]);

        return back()->with('success', 'Organisation zugewiesen.');
    }

    /**
     * Changes the role of an existing additional membership, in place.
     *
     * Deliberately no token revocation, unlike detachOrganization(): see the comment in
     * update() on why a role change keeps the person's personal tokens.
     */
    public function updateOrganization(UpdateMembershipRoleRequest $request, User $user, Organization $organization): RedirectResponse
    {
        abort_if($user->isRobot(), 404);
        abort_unless($user->organizations()->whereKey($organization->id)->exists(), 404);

        $role = UserRole::from($request->validated('role'));
        $user->organizations()->updateExistingPivot($organization->id, ['role' => $role->value]);

        return back()->with('success', "{$organization->name}: Rolle ".ucfirst($role->value).'.');
    }

    public function detachOrganization(User $user, Organization $organization): RedirectResponse
    {
        abort_if($user->isRobot(), 404);

        $user->organizations()->detach($organization->id);

        // Personal tokens for an organization the user has left are dead credentials.
        $this->tokenLifecycle->revokeUnentitled($user);

        return back()->with('success', 'Organisation entfernt.');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($user->is($request->user())) {
            throw ValidationException::withMessages([
                'user' => 'Sie können sich nicht selbst löschen.',
            ]);
        }

        if (! $user->isRobot() && $user->isSuperAdmin() && User::effectiveHumanSuperAdminCount() <= 1) {
            throw ValidationException::withMessages([
                'user' => 'Der letzte Super-Admin kann nicht gelöscht werden.',
            ]);
        }

        $name = $user->name;
        $user->delete();

        return back()->with('success', "Nutzer {$name} gelöscht.");
    }

    /**
     * Whether the user would still be an effective super-admin after applying the given
     * validated changes (explicit flag, or admin of the operator organization).
     *
     * @param  array<string, mixed>  $validated
     */
    private function wouldRemainSuperAdmin(User $user, array $validated): bool
    {
        $flag = array_key_exists('is_super_admin', $validated)
            ? (bool) $validated['is_super_admin']
            : (bool) $user->is_super_admin;

        if ($flag) {
            return true;
        }

        $role = array_key_exists('role', $validated) ? $validated['role'] : $user->role->value;
        $orgId = $validated['organization_id'] ?? $user->organization_id;
        $org = $orgId === $user->organization_id ? $user->organization : Organization::find($orgId);

        return $role === UserRole::Admin->value && (bool) $org?->is_operator;
    }
}
