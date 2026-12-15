<?php

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;

/**
 * V32: a package can be deleted from its own page. Going back() from there would land on the
 * deleted package's 404, so a delete sent from the package page goes to the index instead. Every
 * other place (the index with its filters and page) still gets back().
 */
function destroyRedirectOperator(): User
{
    return User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
}

it('sends a delete from the package page to the index', function () {
    $package = Package::factory()->create();

    $this->actingAs(destroyRedirectOperator())
        ->withHeader('Referer', url("/admin/packages/{$package->id}?tab=verwaltung"))
        ->delete("/admin/packages/{$package->id}")
        ->assertRedirect('/admin/packages')
        ->assertSessionHas('success', 'Paket gelöscht.');

    expect(Package::find($package->id))->toBeNull();
});

it('sends a delete from the index back to the same filters and page', function () {
    $package = Package::factory()->create();
    $from = url('/admin/packages?page=2&type=npm');

    $this->actingAs(destroyRedirectOperator())
        ->withHeader('Referer', $from)
        ->delete("/admin/packages/{$package->id}")
        ->assertRedirect($from)
        ->assertSessionHas('success', 'Paket gelöscht.');

    expect(Package::find($package->id))->toBeNull();
});

it('falls back to back() when the request carries no Referer', function () {
    $package = Package::factory()->create();

    // No Referer and no previous URL in the session: url()->previous() is the app root, which
    // is not the package page, so the redirect is back()'s own fallback.
    $this->actingAs(destroyRedirectOperator())
        ->delete("/admin/packages/{$package->id}")
        ->assertRedirect(url('/'))
        ->assertSessionHas('success', 'Paket gelöscht.');

    expect(Package::find($package->id))->toBeNull();
});

it('still forbids deleting a foreign package from its page', function () {
    $orgA = Organization::factory()->create();
    $orgB = Organization::factory()->create();
    $adminA = User::factory()->for($orgA)->create(['role' => UserRole::Admin]);
    $groupB = Group::factory()->for($orgB)->create();
    $package = Package::factory()->inOrgOf($groupB)->create();
    $groupB->packages()->attach($package->id);

    $this->actingAs($adminA)
        ->withHeader('Referer', url("/admin/packages/{$package->id}?tab=verwaltung"))
        ->delete("/admin/packages/{$package->id}")
        ->assertForbidden();

    expect(Package::find($package->id))->not->toBeNull();
});
