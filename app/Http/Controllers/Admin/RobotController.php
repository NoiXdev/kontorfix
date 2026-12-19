<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AccountType;
use App\Enums\ApiKeyPermission;
use App\Enums\TokenStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\ApiKey;
use App\Models\Organization;
use App\Models\User;
use App\Services\Scope\OrgScope;
use App\Support\HistoryEncryption;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RobotController extends Controller
{
    public function index(Request $request): Response
    {
        HistoryEncryption::applyFor($request);

        // Same rule as UserController::index(): instance-wide by default, narrowed to the
        // active console scope's organization when one is selected.
        $activeOrgId = app(OrgScope::class)->activeId();

        return Inertia::render('admin/robots/Index', [
            'robots' => User::where('account_type', AccountType::Robot)
                ->with(['organization:id,name', 'apiKeys' => fn ($q) => $q->latest()])->withCount('apiKeys')
                ->when($activeOrgId !== null, fn ($q) => $q->where('organization_id', $activeOrgId))
                ->orderBy('name')->get()
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'role' => $u->role->value,
                    'is_super_admin' => (bool) $u->is_super_admin,
                    'organization' => $u->organization?->name,
                    'organization_id' => $u->organization_id,
                    'keys_count' => $u->api_keys_count,
                    'active_keys_count' => $u->apiKeys->filter(fn (ApiKey $k) => $this->keyStatus($k) === TokenStatus::Active)->count(),
                    'keys' => $u->apiKeys->map(fn (ApiKey $k) => [
                        'id' => $k->id,
                        'name' => $k->name,
                        'permission' => $k->permission->value,
                        'created_at' => $k->created_at?->toDateString(),
                        'expires_at' => $k->expires_at?->toDateString(),
                        'last_used_at_iso' => $k->last_used_at?->toIso8601String(),
                        'revoked_at' => $k->revoked_at?->toDateString(),
                        'status' => $this->keyStatus($k)->value,
                    ])->values()->all(),
                ]),
            'organizations' => Organization::when($activeOrgId !== null, fn ($q) => $q->whereKey($activeOrgId))
                ->orderBy('name')->get(['id', 'name']),
            'apiKeyMaxTtlDays' => (int) config('kontorfix.api_key_max_ttl_days', 0),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        // A robot is a service account — no mailbox, hence no email is collected. Its reach
        // is either a single organization (the home org + its per-org role) or global via
        // the super-admin flag, mirroring human accounts.
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:190'],
            'organization_id' => ['required', 'uuid', 'exists:organizations,id'],
            'role' => ['required', Rule::enum(UserRole::class)],
            'is_super_admin' => ['boolean'],
        ]);

        $robot = User::create([
            'name' => $validated['name'],
            'email' => null,
            'organization_id' => $validated['organization_id'],
            'role' => $validated['role'],
            'is_super_admin' => $request->boolean('is_super_admin'),
            'account_type' => AccountType::Robot,
            'password' => null,
        ]);
        // No mailbox to verify, but keep the account out of any "unverified" state.
        $robot->forceFill(['email_verified_at' => now()])->save();

        return back()->with('success', "Robot {$robot->name} angelegt.");
    }

    public function issueKey(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->account_type === AccountType::Robot, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:190'],
            'permission' => ['required', Rule::enum(ApiKeyPermission::class)],
        ]);

        // This path never went through StoreApiKeyRequest, so an operator who set an
        // instance-wide ceiling had it silently bypassed for exactly the accounts that need
        // it most. The index now lists a robot's keys, so the perpetual ones are visible,
        // but the form still offers no expiry field: the ceiling is applied rather than
        // validated — with no ceiling configured nothing changes.
        $days = (int) config('kontorfix.api_key_max_ttl_days', 0);

        [$key, $plain] = ApiKey::issue(
            $user,
            $validated['name'],
            ApiKeyPermission::from($validated['permission']),
            $days > 0 ? now()->addDays($days)->endOfDay() : null,
        );

        return back()
            ->with('plainApiKey', $plain)
            ->with('apiKeyIssued', ['owner' => $user->name, 'expires_at' => $key->expires_at?->toDateString()])
            ->with('success', 'API-Key erstellt.');
    }

    public function revokeKey(User $user, ApiKey $apiKey): RedirectResponse
    {
        abort_unless($user->account_type === AccountType::Robot && $apiKey->user_id === $user->id, 404);

        // Same idiom as settings/api-keys: revoked, not deleted, and the first time stays.
        if ($apiKey->revoked_at === null) {
            $apiKey->forceFill(['revoked_at' => now()])->save();
        }

        return back()->with('success', 'API-Key widerrufen.');
    }

    /** Revoked wins over expired, as for the registry tokens. */
    private function keyStatus(ApiKey $key): TokenStatus
    {
        return match (true) {
            $key->revoked_at !== null => TokenStatus::Revoked,
            $key->expires_at !== null && $key->expires_at->isPast() => TokenStatus::Expired,
            default => TokenStatus::Active,
        };
    }

    public function destroy(User $user): RedirectResponse
    {
        abort_unless($user->account_type === AccountType::Robot, 404);

        $user->delete();

        return back()->with('success', 'Robot gelöscht.');
    }
}
