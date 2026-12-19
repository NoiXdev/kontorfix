<?php

use App\Enums\ApiKeyPermission;
use App\Models\ApiKey;
use App\Models\Organization;
use App\Models\RegistryToken;
use App\Models\User;

// Deliberately no `auth.password_confirmed_at` in the session: revoking a credential is
// never gated, minting one is (see CredentialPasswordConfirmationTest).

it('revokes an own token without a fresh password', function () {
    $org = Organization::factory()->create();
    $me = User::factory()->create(['organization_id' => $org->id]);
    [$token] = RegistryToken::issue($org, 'meins', null, owner: $me);

    $this->actingAs($me)->from('/settings/tokens')
        ->delete("/settings/tokens/{$token->id}")
        ->assertRedirect('/settings/tokens');

    expect($token->fresh()->revoked_at)->not->toBeNull();
});

it('revokes an own api key without a fresh password', function () {
    $me = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);
    [$key] = ApiKey::issue($me, 'deploy', ApiKeyPermission::Read);

    $this->actingAs($me)->from('/settings/api-keys')
        ->delete("/settings/api-keys/{$key->id}")
        ->assertRedirect('/settings/api-keys');

    expect($key->fresh()->revoked_at)->not->toBeNull();
});

it('still asks for the password before minting', function () {
    $me = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $this->actingAs($me)->post('/settings/tokens', ['name' => 'x', 'ability' => 'read'])
        ->assertRedirect(route('password.confirm'));
});
