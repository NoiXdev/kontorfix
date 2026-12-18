<?php

use App\Enums\AccountType;
use App\Enums\ApiKeyPermission;
use App\Models\ApiKey;
use App\Models\Organization;
use App\Models\User;

it('lets an operator admin create a robot and issue a key', function () {
    $op = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $op->id, 'role' => 'admin']);

    $this->actingAs($admin)->post('/admin/robots', [
        'name' => 'CI', 'organization_id' => $op->id, 'role' => 'maintainer',
    ])->assertRedirect();

    // Robots are service accounts and carry no email.
    $robot = User::firstWhere('name', 'CI');
    expect($robot->account_type)->toBe(AccountType::Robot);
    expect($robot->email)->toBeNull();

    // Issuing the key is behind `password.confirm` (see routes/web.php); the flow under
    // test here is robot creation plus key issuance, not the gate.
    $this->withSession(['auth.password_confirmed_at' => time()]);

    $this->actingAs($admin)->post("/admin/robots/{$robot->id}/keys", ['name' => 'k', 'permission' => 'write'])
        ->assertRedirect()->assertSessionHas('plainApiKey');
});

it('denies non-operator members', function () {
    $customer = Organization::factory()->create(['is_operator' => false]);
    $member = User::factory()->create(['organization_id' => $customer->id, 'role' => 'member']);
    $this->actingAs($member)->get('/admin/robots')->assertForbidden();
});

it('creates a global (super-admin) robot', function () {
    $op = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $op->id, 'role' => 'admin']);

    $this->actingAs($admin)->post('/admin/robots', [
        'name' => 'Global Bot', 'organization_id' => $op->id, 'role' => 'member', 'is_super_admin' => true,
    ])->assertRedirect()->assertSessionHasNoErrors();

    $robot = User::firstWhere('name', 'Global Bot');
    expect($robot->is_super_admin)->toBeTrue()
        ->and($robot->isSuperAdmin())->toBeTrue()
        ->and($robot->account_type)->toBe(AccountType::Robot);
});

it('creates an org-scoped robot with a privileged role in a customer org', function () {
    $op = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $op->id, 'role' => 'admin']);
    $customer = Organization::factory()->create(['is_operator' => false]);

    // Per-org roles: a maintainer robot in a customer org is now valid and stays scoped
    // (not a global super-admin).
    $this->actingAs($admin)->post('/admin/robots', [
        'name' => 'Scoped Bot', 'organization_id' => $customer->id, 'role' => 'maintainer',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $robot = User::firstWhere('name', 'Scoped Bot');
    expect($robot->is_super_admin)->toBeFalse()
        ->and($robot->isSuperAdmin())->toBeFalse()
        ->and($robot->administers($customer->id))->toBeTrue()
        ->and($robot->administers($op->id))->toBeFalse();
});

/** @return array{0: User, 1: User} */
function keyAdmin(): array
{
    $op = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $op->id, 'role' => 'admin', 'is_super_admin' => true]);
    $robot = User::factory()->robot()->create(['organization_id' => $op->id, 'name' => 'Deploy Bot']);

    return [$admin, $robot];
}

it("lists a robot's keys with their state", function () {
    [$admin, $robot] = keyAdmin();
    ApiKey::factory()->for($robot)->create(['name' => 'live']);
    ApiKey::factory()->for($robot)->create(['name' => 'old', 'expires_at' => now()->subDay()]);
    ApiKey::factory()->for($robot)->create([
        'name' => 'gone', 'revoked_at' => now()->subHour(), 'expires_at' => now()->subDay(),
    ]);

    $response = $this->actingAs($admin)->get('/admin/robots');

    $response->assertInertia(fn ($page) => $page
        ->component('admin/robots/Index')
        ->where('robots.0.keys_count', 3)
        ->where('robots.0.active_keys_count', 1)
        ->has('robots.0.keys', 3)
        ->where('robots.0.keys', fn ($keys) => array_column($keys->toArray(), 'status', 'name') == [
            'gone' => 'revoked', 'live' => 'active', 'old' => 'expired',
        ])
        ->where('apiKeyMaxTtlDays', 0));

    expect($response->getContent())->not->toContain('key_hash');
});

it('revokes a robot key and keeps the row', function () {
    [$admin, $robot] = keyAdmin();
    [$key, $plain] = ApiKey::issue($robot, 'ci', ApiKeyPermission::Read);

    $this->actingAs($admin)->delete("/admin/robots/{$robot->id}/keys/{$key->id}")
        ->assertRedirect()->assertSessionHas('success', 'API-Key widerrufen.');

    $first = $key->fresh()->revoked_at;
    expect($first)->not->toBeNull()
        ->and(ApiKey::findByPlainText($plain))->toBeNull();

    $this->travel(5)->minutes();
    $this->actingAs($admin)->delete("/admin/robots/{$robot->id}/keys/{$key->id}")->assertRedirect();

    expect($key->fresh()->revoked_at->equalTo($first))->toBeTrue();
});

it("refuses to revoke another account's key", function () {
    [$admin, $robot] = keyAdmin();
    $other = User::factory()->robot()->create(['organization_id' => $robot->organization_id]);
    $human = User::factory()->create(['organization_id' => $robot->organization_id]);
    $otherKey = ApiKey::factory()->for($other)->create();
    $humanKey = ApiKey::factory()->for($human)->create();

    $this->actingAs($admin)->delete("/admin/robots/{$robot->id}/keys/{$otherKey->id}")->assertNotFound();
    $this->actingAs($admin)->delete("/admin/robots/{$robot->id}/keys/{$humanKey->id}")->assertNotFound();
    $this->actingAs($admin)->delete("/admin/robots/{$human->id}/keys/{$humanKey->id}")->assertNotFound();

    expect($otherKey->fresh()->revoked_at)->toBeNull()
        ->and($humanKey->fresh()->revoked_at)->toBeNull();
});

it('applies the instance ceiling to a robot key', function () {
    [$admin, $robot] = keyAdmin();
    config(['kontorfix.api_key_max_ttl_days' => 90]);
    $this->travelTo('2026-12-18');

    $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()])
        ->post("/admin/robots/{$robot->id}/keys", ['name' => 'k', 'permission' => 'read'])
        ->assertSessionHas('apiKeyIssued', ['owner' => 'Deploy Bot', 'expires_at' => '2027-03-18']);

    expect(ApiKey::firstWhere('user_id', $robot->id)->expires_at->toDateString())->toBe('2027-03-18');

    $this->actingAs($admin)->get('/admin/robots')
        ->assertInertia(fn ($page) => $page->where('apiKeyMaxTtlDays', 90));
});

it('leaves a robot key without expiry when no ceiling is set', function () {
    [$admin, $robot] = keyAdmin();
    config(['kontorfix.api_key_max_ttl_days' => 0]);

    $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()])
        ->post("/admin/robots/{$robot->id}/keys", ['name' => 'k', 'permission' => 'read'])
        ->assertSessionHas('apiKeyIssued', ['owner' => 'Deploy Bot', 'expires_at' => null]);

    expect(ApiKey::firstWhere('user_id', $robot->id)->expires_at)->toBeNull();
});
