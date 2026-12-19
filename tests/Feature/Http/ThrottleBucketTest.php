<?php

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;

it('keeps the probe and the mirror probe in separate buckets', function () {
    $admin = User::factory()
        ->for(Organization::factory()->create(['is_operator' => true]))
        ->create(['role' => UserRole::Admin]);

    $this->actingAs($admin);

    // 422 (empty payload) still counts against the limit, so it is fine here.
    foreach (range(1, 10) as $_) {
        expect($this->postJson(route('admin.packages.probe'))->status())->not->toBe(429);
    }

    $this->postJson(route('admin.packages.probe'))->assertStatus(429);

    expect($this->postJson(route('admin.packages.probe-mirror'))->status())->not->toBe(429);
});

it('gives every passkey route its own bucket', function () {
    // An installation without a user sends every request to the setup wizard first.
    User::factory()->create();

    foreach (range(1, 6) as $_) {
        expect($this->getJson(route('passkey.login-options'))->status())->not->toBe(429);
    }

    $this->getJson(route('passkey.login-options'))->assertStatus(429);

    // An empty payload is refused with a 422, which is fine: only a 429 would be wrong.
    expect($this->postJson(route('passkey.login'), [])->status())->not->toBe(429);
});
