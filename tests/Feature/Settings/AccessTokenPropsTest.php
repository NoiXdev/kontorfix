<?php

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\RegistryToken;
use App\Models\User;

// The settings pages sit behind `password.confirm`; this file covers the page props.
beforeEach(fn () => $this->withSession(['auth.password_confirmed_at' => time()]));

it('names the organization of each token and group', function () {
    $home = Organization::factory()->create(['name' => 'Kontor Nord']);
    $other = Organization::factory()->create(['name' => 'Hafen Süd']);
    $user = User::factory()->create(['organization_id' => $home->id, 'role' => UserRole::Member]);
    $user->organizations()->attach($other->id, ['role' => UserRole::Member->value]);
    Group::factory()->for($other)->create(['name' => 'Fracht']);
    RegistryToken::issue($home, 'meins', null, owner: $user);

    $this->actingAs($user)->get('/settings/tokens')
        ->assertInertia(fn ($page) => $page
            ->where('groups.0.organization', 'Hafen Süd')
            ->where('tokens.0.organization', 'Kontor Nord'));
});

it('allows publishing only where the user administers', function () {
    $home = Organization::factory()->create(['name' => 'Kontor Nord']);
    $other = Organization::factory()->create(['name' => 'Hafen Süd']);
    $user = User::factory()->create(['organization_id' => $home->id, 'role' => UserRole::Maintainer]);
    $user->organizations()->attach($other->id, ['role' => UserRole::Member->value]);
    Group::factory()->for($home)->create(['name' => 'Eigene']);
    Group::factory()->for($other)->create(['name' => 'Fremde']);

    $this->actingAs($user)->get('/settings/tokens')
        ->assertInertia(fn ($page) => $page
            ->where('groups.0.name', 'Fremde')
            ->where('groups.0.may_publish', false)
            ->where('groups.1.name', 'Eigene')
            ->where('groups.1.may_publish', true)
            ->where('home.name', 'Kontor Nord')
            ->where('home.may_publish', true));
});

it('marks an expired token', function () {
    $org = Organization::factory()->create();
    $user = User::factory()->create(['organization_id' => $org->id]);
    [$old] = RegistryToken::issue($org, 'alt', null, expiresAt: now()->subDay(), owner: $user);
    // latest() orders by created_at; pin the order so equal timestamps cannot flip it.
    $old->forceFill(['created_at' => now()->subHour()])->save();
    RegistryToken::issue($org, 'frisch', null, owner: $user);

    $this->actingAs($user)->get('/settings/tokens')
        ->assertInertia(fn ($page) => $page
            ->has('tokens', 2)
            ->where('tokens.0.name', 'frisch')
            ->where('tokens.0.status', 'active')
            ->where('tokens.1.name', 'alt')
            ->where('tokens.1.status', 'expired'));
});

it('has no home for a user without an organization', function () {
    $user = User::factory()->create(['organization_id' => null]);

    $this->actingAs($user)->get('/settings/tokens')
        ->assertInertia(fn ($page) => $page->where('home', null));
});

it('passes the default token lifetime', function () {
    $user = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $this->actingAs($user)->get('/settings/tokens')
        ->assertInertia(fn ($page) => $page->where('tokenTtlDays', 0));

    config(['kontorfix.registry_token_ttl_days' => 30]);

    $this->actingAs($user)->get('/settings/tokens')
        ->assertInertia(fn ($page) => $page->where('tokenTtlDays', 30));
});

it('encrypts the tokens page in the history', function () {
    $user = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $response = $this->actingAs($user)->get('/settings/tokens');

    expect($response->viewData('page'))->toHaveKey('encryptHistory', true);
});

// Separate on purpose: ResponseFactory is a singleton, so the flag set by index() would
// leak into a later request made in the same test.
it('leaves other settings pages unencrypted', function () {
    $user = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $response = $this->actingAs($user)->get('/settings/profile');

    expect($response->viewData('page'))->not->toHaveKey('encryptHistory');
});
