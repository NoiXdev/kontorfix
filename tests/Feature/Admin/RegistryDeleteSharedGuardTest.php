<?php

/*
 * Deleting a registry is refused to a caller who may not detach one of its shared
 * assignments (V36). The foreign key cascades the pivot rows away, so without this guard a
 * customer admin who may not detach a single shared package could drop all of them at once
 * and release the suppressed names back to the upstream. Same 403 as detachPackage.
 *
 * Both directions are asserted: a guard that refused every delete would satisfy the refusals
 * alone, so the operator and a customer admin with only own packages must still delete.
 */

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->operator = Organization::factory()->create(['is_operator' => true]);
    $this->customer = Organization::factory()->create(['is_operator' => false]);
    $this->registry = Group::factory()->for($this->customer)->create();
    $this->customerAdmin = User::factory()->for($this->customer)->create(['role' => UserRole::Admin]);
    $this->shared = Package::factory()->for($this->operator)
        ->create(['type' => 'composer', 'name' => 'betrieb/geteilt', 'shared' => true]);
    $this->own = Package::factory()->for($this->customer)
        ->create(['type' => 'composer', 'name' => 'kunde/eigen']);
});

it('refuses a customer admin deleting a registry that carries a shared package', function () {
    $this->registry->packages()->attach($this->shared->id);

    $this->actingAs($this->customerAdmin)
        ->delete(route('admin.groups.destroy', $this->registry))
        ->assertForbidden();

    expect(Group::find($this->registry->id))->not->toBeNull();
});

it('refuses a customer admin deleting a registry that only carries a lapsed shared assignment', function () {
    $this->registry->packages()->attach($this->shared->id, ['available_until' => now()->subDay()]);

    $this->actingAs($this->customerAdmin)
        ->delete(route('admin.groups.destroy', $this->registry))
        ->assertForbidden();

    expect(Group::find($this->registry->id))->not->toBeNull();
});

it('lets an operator delete a registry that carries a shared package', function () {
    $this->registry->packages()->attach($this->shared->id);

    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->delete(route('admin.groups.destroy', $this->registry))
        ->assertRedirect();

    expect(Group::find($this->registry->id))->toBeNull();
});

it('lets a customer admin delete a registry that carries only their own packages', function () {
    $this->registry->packages()->attach($this->own->id);

    $this->actingAs($this->customerAdmin)
        ->delete(route('admin.groups.destroy', $this->registry))
        ->assertRedirect();

    expect(Group::find($this->registry->id))->toBeNull();
});

it('flashes the registry wording after a delete', function () {
    $this->actingAs($this->customerAdmin)
        ->delete(route('admin.groups.destroy', $this->registry))
        ->assertSessionHas('success', 'Registry gelöscht.');
});

// ---------------------------------------------------------------------------------------
// shared_locked_count on the index rows.
// ---------------------------------------------------------------------------------------

it('counts the shared assignments the viewer may not shrink on each index row', function () {
    $otherShared = Package::factory()->for($this->operator)
        ->create(['type' => 'composer', 'name' => 'betrieb/zweit', 'shared' => true]);
    $this->registry->packages()->attach([$this->shared->id, $this->own->id]);
    $this->registry->packages()->attach($otherShared->id, ['available_until' => now()->subDay()]);

    $this->actingAs($this->customerAdmin)->get(route('admin.groups.index'))
        ->assertInertia(fn ($p) => $p->where('groups.0.shared_locked_count', 2));
});

it('reports zero locked shared assignments to the operator', function () {
    $this->registry->packages()->attach($this->shared->id);

    $this->actingAs(User::factory()->operator()->create(['role' => UserRole::Admin]))
        ->get(route('admin.groups.index'))
        ->assertInertia(fn ($p) => $p->where('groups.0.shared_locked_count', 0));
});

it('computes shared_locked_count in a number of queries that does not grow with the rows', function () {
    $count = function (int $rows): int {
        $org = Organization::factory()->create(['is_operator' => false]);
        $admin = User::factory()->for($org)->create(['role' => UserRole::Admin]);
        foreach (range(1, $rows) as $i) {
            $group = Group::factory()->for($org)->create();
            $group->packages()->attach($this->shared->id);
        }
        $queries = 0;
        DB::listen(function () use (&$queries): void {
            $queries++;
        });
        $this->actingAs($admin)->get(route('admin.groups.index'))->assertOk();

        return $queries;
    };

    // The first request pays one-off costs (resolved config, cached lookups) that the second
    // does not, so a warm-up keeps them out of the comparison.
    $count(1);

    expect($count(6))->toBe($count(2));
});
