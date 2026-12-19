<?php

use App\Enums\ApiKeyPermission;
use App\Models\ApiKey;
use App\Models\User;

// The whole `settings/api-keys` area sits behind `password.confirm`; these tests cover the
// API-key mechanics, so they start from a confirmed-password session. The gate itself is
// covered in CredentialPasswordConfirmationTest.
beforeEach(fn () => $this->withSession(['auth.password_confirmed_at' => time()]));

it('lists only own keys and creates one with a flashed plaintext', function () {
    $me = User::factory()->create();
    $other = User::factory()->create();
    ApiKey::issue($me, 'mine', ApiKeyPermission::Read);
    ApiKey::issue($other, 'theirs', ApiKeyPermission::Read);

    $this->actingAs($me)->get('/settings/api-keys')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('settings/ApiKeys')->has('apiKeys', 1));

    $this->actingAs($me)->post('/settings/api-keys', ['name' => 'deploy', 'permission' => 'write'])
        ->assertRedirect()->assertSessionHas('plainApiKey');
});

it('forbids deleting a foreign key', function () {
    $me = User::factory()->create();
    [$foreign] = ApiKey::issue(User::factory()->create(), 'x', ApiKeyPermission::Read);
    $this->actingAs($me)->delete("/settings/api-keys/{$foreign->id}")->assertForbidden();
});

it("marks each key's status", function () {
    $me = User::factory()->create();
    [$revoked] = ApiKey::issue($me, 'revoked', ApiKeyPermission::Read);
    $revoked->forceFill(['revoked_at' => now(), 'created_at' => now()->subMinutes(2)])->save();
    [$expired] = ApiKey::issue($me, 'expired', ApiKeyPermission::Read, now()->subDay());
    $expired->forceFill(['created_at' => now()->subMinute()])->save();
    ApiKey::issue($me, 'active', ApiKeyPermission::Read);

    // Newest first: active, expired, revoked.
    $this->actingAs($me)->get('/settings/api-keys')
        ->assertInertia(fn ($p) => $p
            ->where('apiKeys.0.status', 'active')
            ->where('apiKeys.1.status', 'expired')
            ->where('apiKeys.2.status', 'revoked'));
});

// The clock is frozen at 23:30 UTC so the ceiling's last day is the one a day-rollover bug
// would get wrong. The confirmation stamp is set after travelTo(), or it is outside the window.
it('passes the lifetime ceiling', function () {
    $this->travelTo('2026-12-19 23:30:00');
    config(['kontorfix.api_key_max_ttl_days' => 90]);

    $this->actingAs(User::factory()->create())->withSession(['auth.password_confirmed_at' => now()->timestamp])
        ->get('/settings/api-keys')
        ->assertInertia(fn ($p) => $p->where('maxTtlDays', 90)->where('maxExpiresOn', '2027-03-19'));
});

it('passes no last day without a ceiling', function () {
    $this->travelTo('2026-12-19 23:30:00');
    config(['kontorfix.api_key_max_ttl_days' => 0]);

    $this->actingAs(User::factory()->create())->withSession(['auth.password_confirmed_at' => now()->timestamp])
        ->get('/settings/api-keys')
        ->assertInertia(fn ($p) => $p->where('maxTtlDays', 0)->where('maxExpiresOn', null));
});

it('accepts the preset last day', function () {
    $this->travelTo('2026-12-19 23:30:00');
    config(['kontorfix.api_key_max_ttl_days' => 90]);

    $this->actingAs(User::factory()->create())->withSession(['auth.password_confirmed_at' => now()->timestamp])
        ->post('/settings/api-keys', [
            'name' => 'deploy',
            'permission' => 'read',
            'expires_at' => '2027-03-19',
        ])->assertSessionHasNoErrors();
});

it('encrypts the api key page in the history', function () {
    $response = $this->actingAs(User::factory()->create())->get('/settings/api-keys');

    expect($response->viewData('page'))->toHaveKey('encryptHistory', true);
});
