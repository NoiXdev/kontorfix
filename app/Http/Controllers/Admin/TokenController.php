<?php

namespace App\Http\Controllers\Admin;

use App\Enums\TokenAbility;
use App\Enums\TokenKind;
use App\Enums\TokenStatus;
use App\Http\Controllers\Concerns\ScopesToAdministeredOrgs;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreTokenRequest;
use App\Models\Group;
use App\Models\Organization;
use App\Models\RegistryToken;
use App\Services\Scope\OrgScope;
use App\Support\ExpiryDate;
use App\Support\HistoryEncryption;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TokenController extends Controller
{
    use ScopesToAdministeredOrgs;

    public function index(Request $request): Response
    {
        HistoryEncryption::applyFor($request);

        $orgIds = $this->scopedOrgIds();

        // The list is not paginated, so the default must keep the ever-growing pile of
        // revoked scanner tokens (one per scan) off the page: absent or unknown means
        // active only, `all` means every row.
        $status = (string) $request->query('status', '');
        $filter = $status === 'all' ? null : (TokenStatus::tryFrom($status) ?? TokenStatus::Active);

        return Inertia::render('admin/tokens/Index', [
            // Any token in scope, whatever its status: tells „no tokens yet“ from „none match the status“.
            'has_tokens' => RegistryToken::whereIn('organization_id', $orgIds)->exists(),
            'tokens' => RegistryToken::with(['organization:id,name', 'group:id,name', 'user:id,name'])
                ->when($status !== 'all', fn ($q) => $q->inStatus($filter))
                ->whereIn('organization_id', $orgIds)->latest()->get()
                ->map(fn (RegistryToken $t) => [
                    'id' => $t->id,
                    'name' => $t->name,
                    'organization' => $t->organization?->name,
                    'organization_id' => $t->organization_id,
                    'group' => $t->group?->name,
                    'group_id' => $t->group_id,
                    'ability' => $t->ability,
                    'last_used_at' => $t->last_used_at?->diffForHumans(),
                    // Raw ISO timestamp for sorting only — `last_used_at` above is a relative
                    // string ("vor 3 Tagen") that Date.parse cannot read, so the display value
                    // and the sort value have to travel separately.
                    'last_used_at_iso' => $t->last_used_at?->toIso8601String(),
                    'expires_at' => $t->expires_at?->toDateString(),
                    'status' => $t->status()->value,
                    'kind' => $t->kind()?->value,
                    'owner' => $t->kind() === TokenKind::Personal ? $t->user?->name : null,
                    'revoked_at' => $t->revoked_at?->toDateString(),
                ]),
            // Only organizations (and their registries) the user may administer.
            'organizations' => app(OrgScope::class)->organizations(),
            'groups' => $this->scopeGroupQuery(Group::query())->orderBy('name')->get(['id', 'name', 'organization_id']),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/tokens/Create', [
            // Only organizations (and their registries) the user may administer.
            'organizations' => app(OrgScope::class)->organizations(),
            'groups' => $this->scopeGroupQuery(Group::query())->orderBy('name')->get(['id', 'name', 'organization_id']),
        ]);
    }

    public function store(StoreTokenRequest $request): RedirectResponse
    {
        // A token may only ever be issued for an organization the user administers; the
        // group (when set) is validated by the request to belong to that same org.
        $organizationId = $this->resolveCreationOrg($request->validated('organization_id'));

        [$token, $plain] = RegistryToken::issue(
            Organization::findOrFail($organizationId),
            $request->validated('name'),
            $request->validated('group_id') ? Group::findOrFail($request->validated('group_id')) : null,
            $request->enum('ability', TokenAbility::class) ?? TokenAbility::Read,
            ExpiryDate::fromInput($request->input('expires_at')),
        );

        // This endpoint has two callers, and only one of them may stay where it is.
        //
        // From its own `admin/tokens/create` page, back() would return to that page, where
        // the one-time plaintext reveal has nowhere to render. The index is the only page
        // there that shows it, so the mint is sent explicitly to the index.
        //
        // The registry detail page (`admin/groups/{group}`) posts here too, from its Tokens
        // tab, and renders the reveal itself. There, staying put is correct: the operator is
        // mid-task on the registry, and the token list on that page refreshes in place.
        //
        // The discriminator is where the submission came from, the same signal back() uses,
        // and only for the registry the token is minted for: the group page of any other
        // registry has no reveal for it.
        $groupId = $request->validated('group_id');
        if ($groupId && str_starts_with(url()->previous(), route('admin.groups.show', $groupId))) {
            return back()->with('plainTextToken', $plain)->with('success', "Token {$token->name} erstellt.");
        }

        return redirect()->route('admin.tokens.index')
            ->with('plainTextToken', $plain)->with('success', "Token {$token->name} erstellt.");
    }

    /**
     * Revokes, it does not delete: the UI and the flash say "widerrufen", and revoked
     * rows are kept for audit (see scopeNotRevoked). A second revoke keeps the first time.
     */
    public function destroy(RegistryToken $token): RedirectResponse
    {
        $this->assertAdministersOrgInScope($token->organization_id);

        if ($token->revoked_at === null) {
            $token->forceFill(['revoked_at' => now()])->save();
        }

        return back()->with('success', 'Token widerrufen.');
    }
}
