<?php

use App\Enums\ApiKeyPermission;
use App\Models\ApiKey;
use App\Models\Group;
use App\Models\Organization;
use App\Models\RegistryToken;
use App\Models\User;
use App\Support\ExpiryDate;

// A date-only expiry is the END of that day, the earliest day is tomorrow, and API-key
// ceilings compare by day. The clock is frozen at 23:30 UTC, where a day-rollover bug bites.
beforeEach(function () {
    $this->travelTo('2026-12-19 23:30:00');
    $this->withSession(['auth.password_confirmed_at' => now()->timestamp]);
});

it('refuses today and accepts tomorrow as end of day on a settings token', function () {
    $me = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $this->actingAs($me)->post('/settings/tokens', ['name' => 'a', 'ability' => 'read', 'expires_at' => '2026-12-19'])
        ->assertSessionHasErrors(['expires_at' => 'Das Ablaufdatum muss frühestens morgen sein.']);

    $this->actingAs($me)->post('/settings/tokens', ['name' => 'b', 'ability' => 'read', 'expires_at' => '2026-12-20'])
        ->assertSessionHasNoErrors();
    expect(RegistryToken::firstWhere('name', 'b')->expires_at->format('Y-m-d H:i:s'))->toBe('2026-12-20 23:59:59');
});

it('refuses today and accepts tomorrow as end of day on a console token', function () {
    $operator = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $operator->id, 'role' => 'admin']);
    $org = Organization::factory()->create();
    $group = Group::factory()->for($org)->create();
    $body = ['organization_id' => $org->id, 'group_id' => $group->id];

    $this->actingAs($admin)->post('/admin/tokens', ['name' => 'a', ...$body, 'expires_at' => '2026-12-19'])
        ->assertSessionHasErrors(['expires_at' => 'Das Ablaufdatum muss frühestens morgen sein.']);

    $this->actingAs($admin)->post('/admin/tokens', ['name' => 'b', ...$body, 'expires_at' => '2026-12-20'])
        ->assertSessionHasNoErrors();
    expect(RegistryToken::firstWhere('name', 'b')->expires_at->format('Y-m-d H:i:s'))->toBe('2026-12-20 23:59:59');
});

it('refuses today and accepts tomorrow as end of day on a portal token', function () {
    $org = Organization::factory()->create(['slug' => 'acme']);
    $group = Group::factory()->for($org)->create();
    $member = User::factory()->for($org)->create(['role' => 'member']);
    $url = route('portal.tokens.store', ['orgSlug' => $org->slug]);
    $body = ['group_id' => $group->id];

    $this->actingAs($member)->post($url, ['name' => 'a', ...$body, 'expires_at' => '2026-12-19'])
        ->assertSessionHasErrors(['expires_at' => 'Das Ablaufdatum muss frühestens morgen sein.']);

    $this->actingAs($member)->post($url, ['name' => 'b', ...$body, 'expires_at' => '2026-12-20'])
        ->assertSessionHasNoErrors();
    expect(RegistryToken::firstWhere('name', 'b')->expires_at->format('Y-m-d H:i:s'))->toBe('2026-12-20 23:59:59');
});

it('takes a full timestamp one hour ahead as given', function () {
    $me = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $this->actingAs($me)->post('/settings/tokens', [
        'name' => 'c', 'ability' => 'read', 'expires_at' => '2026-12-20T00:30:00+00:00',
    ])->assertSessionHasNoErrors();
    expect(RegistryToken::firstWhere('name', 'c')->expires_at->format('Y-m-d H:i:s'))->toBe('2026-12-20 00:30:00');

    $this->actingAs($me)->post('/settings/tokens', [
        'name' => 'd', 'ability' => 'read', 'expires_at' => '2026-12-19T22:00:00+00:00',
    ])->assertSessionHasErrors(['expires_at' => 'Das Ablaufdatum muss in der Zukunft liegen.']);
});

it('applies the same rule through the REST API key route', function () {
    [, $plain] = ApiKey::issue($me = User::factory()->create(), 'parent', ApiKeyPermission::Write);

    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'x', 'permission' => 'read', 'expires_at' => '2026-12-19',
    ])->assertStatus(422)->assertJsonValidationErrors('expires_at');

    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'y', 'permission' => 'read', 'expires_at' => '2026-12-20',
    ])->assertCreated();
    expect($me->apiKeys()->firstWhere('name', 'y')->expires_at->format('Y-m-d H:i:s'))->toBe('2026-12-20 23:59:59');
});

it('accepts the ceiling day and refuses the day after', function () {
    config(['kontorfix.api_key_max_ttl_days' => 30]);
    $me = User::factory()->create();

    $this->actingAs($me)->post('/settings/api-keys', ['name' => 'ok', 'permission' => 'read', 'expires_at' => '2027-01-18'])
        ->assertSessionHasNoErrors();
    $this->actingAs($me)->post('/settings/api-keys', ['name' => 'no', 'permission' => 'read', 'expires_at' => '2027-01-19'])
        ->assertSessionHasErrors('expires_at');
});

it('lets a successor pick its parents last shown day, stored at 00:00, and no later', function () {
    [, $plain] = ApiKey::issue(User::factory()->create(), 'parent', ApiKeyPermission::Write, now()->addDays(7)->startOfDay());

    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'ok', 'permission' => 'write', 'expires_at' => '2026-12-26',
    ])->assertCreated();
    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'no', 'permission' => 'write', 'expires_at' => '2026-12-27',
    ])->assertStatus(422)->assertJsonValidationErrors('expires_at');
});

it('compares the 90-day successor fallback by day', function () {
    [, $plain] = ApiKey::issue(User::factory()->create(), 'parent', ApiKeyPermission::Write);

    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'ok', 'permission' => 'write', 'expires_at' => '2027-03-19',
    ])->assertCreated();
    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'no', 'permission' => 'write', 'expires_at' => '2027-03-20',
    ])->assertStatus(422);
});

it('ends a robot key issued under a ceiling at the end of the ceiling day', function () {
    config(['kontorfix.api_key_max_ttl_days' => 30]);
    $op = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $op->id, 'role' => 'admin']);
    $robot = User::factory()->create(['organization_id' => $op->id, 'account_type' => 'robot', 'email' => null]);

    $this->actingAs($admin)->post("/admin/robots/{$robot->id}/keys", ['name' => 'k', 'permission' => 'read'])
        ->assertSessionHasNoErrors();
    expect($robot->apiKeys()->first()->expires_at->format('Y-m-d H:i:s'))
        ->toBe(now()->addDays(30)->endOfDay()->format('Y-m-d H:i:s'));
});

it('leaves an old row stored at midnight untouched', function () {
    $me = User::factory()->create();
    [$key] = ApiKey::issue($me, 'old', ApiKeyPermission::Read, now()->addDays(3)->startOfDay());

    expect($key->fresh()->expires_at->format('H:i:s'))->toBe('00:00:00');
});

it('passes minExpiresOn and serverToday', function () {
    $me = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    foreach (['/settings/tokens', '/settings/api-keys'] as $url) {
        $this->actingAs($me)->get($url)->assertInertia(fn ($p) => $p
            ->where('minExpiresOn', ExpiryDate::minDay())
            ->where('serverToday', ExpiryDate::today()));
    }
    expect(ExpiryDate::minDay())->toBe('2026-12-20');
});

// A malformed expiry is a validation error, never a 500.
dataset('malformed expiry', [
    'text' => 'foo',
    'impossible month' => '2027-13-01T00:00',
    'array' => [['x']],
    // JSON integers: `date` alone reads them as Unix timestamps (1970) or hands Carbon a
    // year it cannot trim, so `string` must refuse them first.
    'eight-digit integer' => 20271201,
    'twelve-digit integer' => 300001011200,
]);

it('answers a malformed expiry with a validation error on every create route', function (mixed $bad) {
    $me = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $this->actingAs($me)->postJson('/settings/tokens', ['name' => 'm', 'ability' => 'read', 'expires_at' => $bad])
        ->assertStatus(422)->assertJsonValidationErrors('expires_at');

    [, $plain] = ApiKey::issue($me, 'parent', ApiKeyPermission::Write);
    $this->withToken($plain)->postJson('/api/v1/me/api-keys', [
        'name' => 'm', 'permission' => 'read', 'expires_at' => $bad,
    ])->assertStatus(422)->assertJsonValidationErrors('expires_at');

    [, $adminKey] = ApiKey::issue(superAdmin(), 'admin', ApiKeyPermission::Write);
    $this->withToken($adminKey)->postJson('/api/v1/registry-tokens', [
        'name' => 'm', 'organization_id' => Organization::factory()->create()->id,
        'ability' => 'read', 'expires_at' => $bad,
    ])->assertStatus(422)->assertJsonValidationErrors('expires_at');
})->with('malformed expiry');
