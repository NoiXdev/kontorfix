<?php

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\RegistryToken;
use App\Models\User;

// Revoking keeps the row (settings, console), so the portal lists must filter it out.

it('lists only the live org-wide tokens on the setup page', function () {
    $org = Organization::factory()->create(['slug' => 'acme']);
    $user = User::factory()->for($org)->create(['role' => UserRole::Member]);
    RegistryToken::issue($org, 'live', null, owner: $user);
    [$gone] = RegistryToken::issue($org, 'gone', null, owner: $user);
    $gone->forceFill(['revoked_at' => now()])->save();

    $this->actingAs($user)->get(route('portal.setup', $org->slug))
        ->assertInertia(fn ($page) => $page
            ->has('tokens', 1)
            ->where('tokens.0.name', 'live'));
});

it('lists only the live group tokens on the registry page', function () {
    $org = Organization::factory()->create(['slug' => 'acme']);
    $group = Group::factory()->for($org)->create();
    $user = User::factory()->for($org)->create(['role' => UserRole::Member]);
    RegistryToken::issue($org, 'live', $group, owner: $user);
    [$gone] = RegistryToken::issue($org, 'gone', $group, owner: $user);
    $gone->forceFill(['revoked_at' => now()])->save();

    $this->actingAs($user)->get("/c/acme/registries/{$group->id}")
        ->assertInertia(fn ($page) => $page
            ->has('tokens', 1)
            ->where('tokens.0.name', 'live'));
});
