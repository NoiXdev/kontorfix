<?php

use App\Enums\TokenStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\RegistryToken;
use App\Models\User;

// `POST /admin/tokens` sits behind `password.confirm` (see routes/web.php): the same
// long-lived bearer credential as `settings/tokens`. This file exercises the CRUD and
// scoping behind that gate; the gate itself is covered by
// tests/Feature/Settings/CredentialPasswordConfirmationTest.php.
beforeEach(fn () => $this->withSession(['auth.password_confirmed_at' => time()]));

it('lists tokens for admins', function () {
    $org = Organization::factory()->create();
    RegistryToken::issue($org, 'ci', null);
    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->get('/admin/tokens')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/tokens/Index')->has('tokens', 1));
});

it('creates a token and flashes its real plaintext to the tokens index it redirects to', function () {
    $org = Organization::factory()->create();
    $group = Group::factory()->for($org)->create();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $response = $this->actingAs($admin)
        ->post('/admin/tokens', ['name' => 'kadenz-ci', 'organization_id' => $org->id, 'group_id' => $group->id]);

    // The redirect target is itself the thing under test: minting now happens from its own
    // `admin/tokens/create` page (TokenController::store() used to `back()`, which — once
    // the form left the index — would land there instead of the index, and that page
    // renders no flash at all). It must land specifically on the index, the only page that
    // shows the one-time reveal.
    $response->assertRedirect(route('admin.tokens.index'));

    $token = RegistryToken::where('name', 'kadenz-ci')->firstOrFail();
    $plain = session('plainTextToken');

    // Not merely "a string shaped like a token" — the actual credential that authenticates
    // as the row just created, checked against the real hash/lookup path
    // (RegistryToken::issue()'s stored token_hash and findByPlainText()), not a loose
    // prefix check.
    expect(hash('sha256', $plain))->toBe($token->token_hash)
        ->and(RegistryToken::findByPlainText($plain)?->is($token))->toBeTrue();

    // Follow the redirect and confirm the Inertia page actually carries it under the same
    // key `tokens/Index.vue` reads (`page.props.flash.plainTextToken`).
    $this->actingAs($admin)
        ->get(route('admin.tokens.index'))
        ->assertInertia(fn ($page) => $page
            ->component('admin/tokens/Index')
            ->where('flash.plainTextToken', $plain));
});

it('creates an org-wide token when no group is given', function () {
    $org = Organization::factory()->create();
    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->post('/admin/tokens', ['name' => 'org-wide', 'organization_id' => $org->id])
        ->assertRedirect();
    expect(RegistryToken::where('name', 'org-wide')->first()->group_id)->toBeNull();
});

it('validates that the group belongs to the chosen organization', function () {
    $org = Organization::factory()->create();
    $otherGroup = Group::factory()->for(Organization::factory())->create();
    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->post('/admin/tokens', ['name' => 'x', 'organization_id' => $org->id, 'group_id' => $otherGroup->id])
        ->assertSessionHasErrors('group_id');
});

it('revokes a token by marking it and keeps the row', function () {
    $org = Organization::factory()->create();
    [$token, $plain] = RegistryToken::issue($org, 'x', null);
    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->delete("/admin/tokens/{$token->id}")
        ->assertRedirect()
        ->assertSessionHas('success', 'Token widerrufen.');
    expect($token->fresh()->revoked_at)->not->toBeNull()
        ->and(RegistryToken::findByPlainText($plain))->toBeNull();
});

it('keeps the first revocation time', function () {
    $org = Organization::factory()->create();
    [$token] = RegistryToken::issue($org, 'x', null);
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $this->travelTo(now()->startOfSecond());
    $first = now()->toIso8601String();
    $this->actingAs($admin)->delete("/admin/tokens/{$token->id}")->assertRedirect();

    $this->travelTo(now()->addHours(2));
    $this->actingAs($admin)->delete("/admin/tokens/{$token->id}")->assertRedirect();

    expect($token->fresh()->revoked_at->toIso8601String())->toBe($first);
});

it('filters the index by status and defaults to active', function () {
    $org = Organization::factory()->create();
    [$active] = RegistryToken::issue($org, 'active', null);
    [$expired] = RegistryToken::issue($org, 'expired', null);
    $expired->forceFill(['expires_at' => now()->subDay()])->save();
    [$revoked] = RegistryToken::issue($org, 'revoked', null);
    $revoked->forceFill(['revoked_at' => now()])->save();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)->get('/admin/tokens')->assertInertia(fn ($page) => $page
        ->has('tokens', 1)
        ->where('tokens.0.id', $active->id)
        ->where('tokens.0.status', 'active'));

    $this->actingAs($admin)->get('/admin/tokens?status=bogus')->assertInertia(fn ($page) => $page
        ->has('tokens', 1)->where('tokens.0.id', $active->id));

    $this->actingAs($admin)->get('/admin/tokens?status=all')->assertInertia(fn ($page) => $page
        ->has('tokens', 3)
        ->where('tokens', fn ($tokens) => $tokens->pluck('status')->sort()->values()->all() === ['active', 'expired', 'revoked'])
        ->where('tokens', fn ($tokens) => $tokens->firstWhere('id', $revoked->id)['revoked_at'] === now()->toDateString()));

    $this->actingAs($admin)->get('/admin/tokens?status=revoked')->assertInertia(fn ($page) => $page
        ->has('tokens', 1)->where('tokens.0.id', $revoked->id));

    $this->actingAs($admin)->get('/admin/tokens?status=expired')->assertInertia(fn ($page) => $page
        ->has('tokens', 1)->where('tokens.0.id', $expired->id));
});

it('tells the page whether any token exists, whatever the status', function () {
    $org = Organization::factory()->create();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)->get('/admin/tokens')->assertInertia(fn ($page) => $page
        ->has('tokens', 0)->where('has_tokens', false));

    [$revoked] = RegistryToken::issue($org, 'revoked', null);
    $revoked->forceFill(['revoked_at' => now()])->save();

    $this->actingAs($admin)->get('/admin/tokens')->assertInertia(fn ($page) => $page
        ->has('tokens', 0)->where('has_tokens', true));
});

it('lets revocation win over expiry in the status', function () {
    $org = Organization::factory()->create();
    [$token] = RegistryToken::issue($org, 'both', null);
    $token->forceFill(['expires_at' => now()->subDay(), 'revoked_at' => now()])->save();

    expect($token->fresh()->status())->toBe(TokenStatus::Revoked);
});

it('marks personal and scanner tokens with their owner', function () {
    $org = Organization::factory()->create();
    $jana = User::factory()->for($org)->create(['name' => 'Jana Becker']);
    RegistryToken::issue($org, 'personal', null, owner: $jana);
    RegistryToken::factory()->create(['organization_id' => $org->id, 'name' => 'scanner', 'for_scanner' => true]);
    RegistryToken::issue($org, 'plain', null);

    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->get('/admin/tokens')->assertInertia(fn ($page) => $page
        ->where('tokens', function ($tokens) {
            $by = $tokens->keyBy('name');

            return $by['personal']['kind'] === 'personal' && $by['personal']['owner'] === 'Jana Becker'
                && $by['scanner']['kind'] === 'scanner' && $by['scanner']['owner'] === null
                && $by['plain']['kind'] === null && $by['plain']['owner'] === null;
        }));
});

it('accepts an expiry from the admin form', function () {
    $org = Organization::factory()->create();
    $date = now()->addDays(90)->toDateString();

    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->post('/admin/tokens', ['name' => 'dated', 'organization_id' => $org->id, 'group_id' => '', 'expires_at' => $date])
        ->assertRedirect();

    expect(RegistryToken::where('name', 'dated')->firstOrFail()->expires_at->toDateString())->toBe($date);
});

it('forbids members from managing tokens', function () {
    $this->actingAs(User::factory()->create(['role' => UserRole::Member]))
        ->get('/admin/tokens')->assertForbidden();
});

it('never exposes the token hash or plaintext in the index payload', function () {
    $org = Organization::factory()->create();
    RegistryToken::issue($org, 'ci', null);

    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->get('/admin/tokens')
        ->assertInertia(fn ($page) => $page
            ->has('tokens.0', fn ($token) => $token
                ->hasAll(['id', 'name', 'organization', 'group', 'ability', 'last_used_at', 'expires_at'])
                ->missing('token_hash')
                ->etc()
            )
        );
});

it('flashes the plaintext token only for a single request', function () {
    $org = Organization::factory()->create();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)
        ->post('/admin/tokens', ['name' => 'once', 'organization_id' => $org->id])
        ->assertSessionHas('plainTextToken');

    // First GET = redirect target: shows the plaintext and consumes the flash.
    $this->actingAs($admin)->get('/admin/tokens')
        ->assertInertia(fn ($page) => $page->whereNot('flash.plainTextToken', null)->etc());

    // Second GET: the plaintext must not appear again.
    $this->actingAs($admin)->get('/admin/tokens')
        ->assertInertia(fn ($page) => $page->where('flash.plainTextToken', null)->etc());
});

it('returns to the registry page with the one-time token when minted from there', function () {
    $org = Organization::factory()->create();
    $group = Group::factory()->for($org)->create();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    // The registry page posts here from its Tokens tab and renders the reveal itself, so
    // sending the operator to the tokens index would pull them off the page mid-task.
    $this->actingAs($admin)
        ->from(route('admin.groups.show', $group))
        ->post('/admin/tokens', ['name' => 'tab-mint', 'organization_id' => $org->id, 'group_id' => $group->id])
        ->assertRedirect(route('admin.groups.show', $group))
        ->assertSessionHas('plainTextToken')
        ->assertSessionHas('success', 'Token tab-mint erstellt.');

    $token = RegistryToken::where('name', 'tab-mint')->firstOrFail();
    expect(RegistryToken::findByPlainText(session('plainTextToken'))?->is($token))->toBeTrue();
});

it('still redirects to the index when the referer is another registry page', function () {
    $org = Organization::factory()->create();
    $group = Group::factory()->for($org)->create();
    $other = Group::factory()->for($org)->create();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)
        ->from(route('admin.groups.show', $other))
        ->post('/admin/tokens', ['name' => 'elsewhere', 'organization_id' => $org->id, 'group_id' => $group->id])
        ->assertRedirect(route('admin.tokens.index'));
});

it('sends an unconfirmed mint from a registry page back to that page after the password prompt', function () {
    $org = Organization::factory()->create();
    $group = Group::factory()->for($org)->create();
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);
    $show = route('admin.groups.show', $group);

    $this->withSession(['auth.password_confirmed_at' => null])
        ->actingAs($admin)
        ->from($show)
        ->post('/admin/tokens', ['name' => 'kadenz-ci', 'organization_id' => $org->id, 'group_id' => $group->id])
        ->assertRedirect(route('password.confirm'))
        ->assertSessionHas('url.intended', $show);

    expect(RegistryToken::where('name', 'kadenz-ci')->exists())->toBeFalse();
});
