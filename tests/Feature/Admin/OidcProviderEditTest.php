<?php

use App\Enums\UserRole;
use App\Models\OidcIdentity;
use App\Models\OidcProvider;
use App\Models\Organization;
use App\Models\User;

beforeEach(function () {
    $this->admin = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    $this->provider = OidcProvider::factory()->create(['name' => 'Authentik', 'slug' => 'authentik', 'client_secret' => 'stored-secret']);
});

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function oidcUpdatePayload(OidcProvider $provider, array $overrides = []): array
{
    return array_merge([
        'name' => $provider->name,
        'slug' => $provider->slug,
        'client_id' => $provider->client_id,
        'client_secret' => '',
        'issuer' => $provider->issuer,
        'authorization_endpoint' => $provider->authorization_endpoint,
        'token_endpoint' => $provider->token_endpoint,
        'jwks_uri' => $provider->jwks_uri,
        'scopes' => $provider->scopes,
        'default_role' => 'member',
    ], $overrides);
}

it('renders the edit page without the secret', function () {
    $this->actingAs($this->admin)->get("/admin/oidc/{$this->provider->id}/edit")
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/oidc/Edit')
            ->where('provider.id', $this->provider->id)
            ->where('provider.has_secret', true)
            ->missing('provider.client_secret')
            ->has('organizations')
            ->where('redirectUriTemplate', fn ($t) => str_ends_with($t, '{slug}/callback')));
});

it('keeps the stored secret when the field is blank', function () {
    $org = Organization::factory()->create();

    $this->actingAs($this->admin)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider, [
        'name' => 'Renamed', 'enabled' => true, 'allow_registration' => true, 'default_organization_id' => $org->id,
    ]))->assertRedirect()->assertSessionHas('success', 'OIDC-Provider aktualisiert.');

    $fresh = $this->provider->fresh();
    expect($fresh->client_secret)->toBe('stored-secret')
        ->and($fresh->name)->toBe('Renamed')
        ->and($fresh->enabled)->toBeTrue()
        ->and($fresh->allow_registration)->toBeTrue()
        ->and($fresh->default_organization_id)->toBe($org->id);
});

it('stores the default scopes when the field is cleared', function () {
    $this->provider->update(['scopes' => 'openid email']);

    $this->actingAs($this->admin)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider, ['scopes' => '']))
        ->assertRedirect()->assertSessionHasNoErrors();

    expect($this->provider->fresh()->scopes)->toBe('openid email profile');
});

it('replaces the secret when a new one is sent and keeps the identities', function () {
    OidcIdentity::factory()->count(2)->create(['oidc_provider_id' => $this->provider->id]);

    $this->actingAs($this->admin)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider, ['client_secret' => 'new-secret']))
        ->assertRedirect();

    expect($this->provider->fresh()->client_secret)->toBe('new-secret')
        ->and(OidcIdentity::where('oidc_provider_id', $this->provider->id)->count())->toBe(2);
});

it('refuses a slug that another provider uses and accepts its own', function () {
    OidcProvider::factory()->create(['slug' => 'taken']);

    $this->actingAs($this->admin)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider, ['slug' => 'taken']))
        ->assertSessionHasErrors('slug');

    $this->actingAs($this->admin)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider))
        ->assertSessionHasNoErrors();
});

it('refuses a token endpoint without TLS', function () {
    $this->actingAs($this->admin)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider, ['token_endpoint' => 'http://idp.test/token']))
        ->assertSessionHasErrors('token_endpoint');
});

it('forbids maintainers from editing', function () {
    $maint = User::factory()->for(Organization::factory())->create(['role' => UserRole::Maintainer]);

    $this->actingAs($maint)->get("/admin/oidc/{$this->provider->id}/edit")->assertForbidden();
    $this->actingAs($maint)->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider))->assertForbidden();
});

it('does not flash a typed secret into the old input when the save fails', function () {
    // A raw credential has no business in the sessions table (bootstrap/app.php dontFlash).
    OidcProvider::factory()->create(['slug' => 'taken']);

    $this->actingAs($this->admin)
        ->from("/admin/oidc/{$this->provider->id}/edit")
        ->put("/admin/oidc/{$this->provider->id}", oidcUpdatePayload($this->provider, [
            'name' => 'Renamed', 'slug' => 'taken', 'client_secret' => 'new-secret',
        ]))
        ->assertRedirect("/admin/oidc/{$this->provider->id}/edit")
        ->assertSessionHasErrors('slug');

    // `name` is flashed, so the old input exists and the missing secret is not vacuous.
    expect(session('_old_input'))->toHaveKey('name', 'Renamed')
        ->not->toHaveKey('client_secret');
    expect($this->provider->fresh()->client_secret)->toBe('stored-secret');
});
