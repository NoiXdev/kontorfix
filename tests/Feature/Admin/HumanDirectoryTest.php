<?php

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->operator = Organization::factory()->create(['is_operator' => true]);
    $this->admin = User::factory()->for($this->operator)->create(['role' => UserRole::Admin]);
});

it('lists only people in the user directory', function () {
    $robot = User::factory()->robot()->for($this->operator)->create();

    $this->actingAs($this->admin)->get('/admin/users')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/users/Index')
            ->where('users', fn ($users) => ! in_array($robot->id, array_column($users->all(), 'id'), true)
                && in_array($this->admin->id, array_column($users->all(), 'id'), true)));
});

it("keeps robots off the customer page's people lists", function () {
    $org = Organization::factory()->create();
    $homeRobot = User::factory()->robot()->for($org)->create();
    $memberRobot = User::factory()->robot()->for($this->operator)->create();
    $org->members()->attach($memberRobot->id, ['role' => UserRole::Member->value]);
    $otherRobot = User::factory()->robot()->for(Organization::factory())->create();

    $this->actingAs($this->admin)->get("/admin/organizations/{$org->id}")
        ->assertOk()
        ->assertInertia(function (Assert $page) use ($homeRobot, $memberRobot, $otherRobot) {
            foreach (['users', 'members', 'assignableUsers'] as $prop) {
                $page->where($prop, function ($rows) use ($homeRobot, $memberRobot, $otherRobot) {
                    return array_intersect(array_column($rows->all(), 'id'), [$homeRobot->id, $memberRobot->id, $otherRobot->id]) === [];
                });
            }
        });
});

it('answers 404 for a robot on the user pages', function () {
    $robot = User::factory()->robot()->for($this->operator)->create();

    $this->actingAs($this->admin)->get("/admin/users/{$robot->id}/edit")->assertNotFound();
    $this->actingAs($this->admin)->put("/admin/users/{$robot->id}", ['name' => 'x'])->assertNotFound();
    $this->actingAs($this->admin)->post("/admin/users/{$robot->id}/invite")->assertNotFound();
});

it('answers 404 for a robot on the user membership routes', function () {
    // V71: the user routes are people's routes. A robot's memberships are not written here.
    $robot = User::factory()->robot()->for($this->operator)->create();
    $org = Organization::factory()->create();
    $held = Organization::factory()->create();
    $robot->organizations()->attach($held->id, ['role' => UserRole::Member->value]);

    $this->actingAs($this->admin)
        ->post("/admin/users/{$robot->id}/organizations", ['organization_id' => $org->id, 'role' => 'member'])
        ->assertNotFound();
    $this->actingAs($this->admin)
        ->put("/admin/users/{$robot->id}/organizations/{$held->id}", ['role' => 'admin'])
        ->assertNotFound();
    $this->actingAs($this->admin)
        ->delete("/admin/users/{$robot->id}/organizations/{$held->id}")
        ->assertNotFound();

    expect($robot->organizations()->pluck('organizations.id')->all())->toBe([$held->id]);
    expect($robot->organizations()->wherePivot('role', UserRole::Member->value)->exists())->toBeTrue();
});

it('refuses a robot on the customer member routes', function () {
    $robot = User::factory()->robot()->for($this->operator)->create();
    $org = Organization::factory()->create();

    $this->actingAs($this->admin)
        ->post("/admin/organizations/{$org->id}/members", ['user_id' => $robot->id, 'role' => 'member'])
        ->assertSessionHasErrors('user_id');
    expect($org->members()->whereKey($robot->id)->exists())->toBeFalse();

    $org->members()->attach($robot->id, ['role' => UserRole::Member->value]);

    $this->actingAs($this->admin)
        ->put("/admin/organizations/{$org->id}/members/{$robot->id}", ['role' => 'admin'])
        ->assertNotFound();
    expect($org->members()->whereKey($robot->id)->wherePivot('role', UserRole::Member->value)->exists())->toBeTrue();
});
