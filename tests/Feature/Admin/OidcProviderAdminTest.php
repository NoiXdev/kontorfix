<?php

use App\Enums\UserRole;
use App\Models\OidcIdentity;
use App\Models\OidcProvider;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    $this->admin = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
});

it('lists providers without exposing the secret', function () {
    OidcProvider::factory()->create(['name' => 'Authentik', 'client_secret' => 'shh']);
    $this->actingAs($this->admin)->get('/admin/oidc')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/oidc/Index')->has('providers', 1)
            ->where('providers.0.has_secret', true)->missing('providers.0.client_secret'));
});

it('forbids maintainers from managing providers', function () {
    $maint = User::factory()->for(Organization::factory())->create(['role' => UserRole::Maintainer]);
    $this->actingAs($maint)->get('/admin/oidc')->assertForbidden();
});

it('creates a provider', function () {
    $this->actingAs($this->admin)->post('/admin/oidc', [
        'name' => 'Keycloak', 'slug' => 'keycloak', 'client_id' => 'cid', 'client_secret' => 'sec',
        'issuer' => 'https://idp.test', 'authorization_endpoint' => 'https://idp.test/a',
        'token_endpoint' => 'https://idp.test/t', 'jwks_uri' => 'https://idp.test/j',
        'scopes' => 'openid email profile',
    ])->assertRedirect();
    expect(OidcProvider::where('slug', 'keycloak')->exists())->toBeTrue();
});

it('stores the default scopes when the field is blank', function () {
    $this->actingAs($this->admin)->post('/admin/oidc', [
        'name' => 'Keycloak', 'slug' => 'keycloak', 'client_id' => 'cid', 'client_secret' => 'sec',
        'issuer' => 'https://idp.test', 'authorization_endpoint' => 'https://idp.test/a',
        'token_endpoint' => 'https://idp.test/t', 'jwks_uri' => 'https://idp.test/j',
        'scopes' => '',
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect(OidcProvider::where('slug', 'keycloak')->value('scopes'))->toBe('openid email profile');
});

it('fills endpoints from discovery', function () {
    Http::fake(['https://idp.test/.well-known/openid-configuration' => Http::response([
        'issuer' => 'https://idp.test', 'authorization_endpoint' => 'https://idp.test/authorize',
        'token_endpoint' => 'https://idp.test/token', 'userinfo_endpoint' => 'https://idp.test/userinfo', 'jwks_uri' => 'https://idp.test/jwks',
    ])]);

    $this->actingAs($this->admin)->postJson('/admin/oidc/discover', ['issuer' => 'https://idp.test'])
        ->assertOk()->assertJsonPath('authorization_endpoint', 'https://idp.test/authorize');
});

it('states the redirect address and the identity count per provider', function () {
    $provider = OidcProvider::factory()->create(['slug' => 'authentik']);
    OidcIdentity::factory()->count(2)->create(['oidc_provider_id' => $provider->id]);

    $this->actingAs($this->admin)->get('/admin/oidc')
        ->assertInertia(fn ($p) => $p->where('providers.0.identities_count', 2)
            ->where('providers.0.redirect_uri', fn ($u) => str_ends_with($u, '/auth/oidc/authentik/callback')));
});

it('throttles discovery', function () {
    Http::fake(['*' => Http::response([
        'issuer' => 'https://idp.test', 'authorization_endpoint' => 'https://idp.test/authorize',
        'token_endpoint' => 'https://idp.test/token', 'jwks_uri' => 'https://idp.test/jwks',
    ])]);

    foreach (range(1, 10) as $i) {
        $this->actingAs($this->admin)->postJson('/admin/oidc/discover', ['issuer' => 'https://idp.test'])->assertOk();
    }
    $this->actingAs($this->admin)->postJson('/admin/oidc/discover', ['issuer' => 'https://idp.test'])->assertStatus(429);
});
