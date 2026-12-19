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
