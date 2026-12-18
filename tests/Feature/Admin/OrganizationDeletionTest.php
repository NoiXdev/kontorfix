<?php

use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;

it('refuses to delete an organization that still owns packages', function () {
    // V75: the refusal names the parts that are left, in the order Registries, Nutzer, Pakete.
    $org = Organization::factory()->create(['name' => 'Wendt & Söhne']);
    Package::factory()->for($org)->count(3)->create();

    $this->actingAs(superAdmin())
        ->delete(route('admin.organizations.destroy', $org))
        ->assertSessionHasErrors(['organization' => 'Wendt & Söhne lässt sich nicht löschen. Es gehören noch 3 Pakete dazu. Entfernen Sie diese zuerst.']);

    expect(Organization::whereKey($org->id)->exists())->toBeTrue();
});

it('names all three leftovers with their singular and plural forms', function () {
    $org = Organization::factory()->create(['name' => 'Wendt & Söhne']);
    Group::factory()->for($org)->count(2)->create();
    User::factory()->for($org)->create();
    Package::factory()->for($org)->create();

    $this->actingAs(superAdmin())
        ->delete(route('admin.organizations.destroy', $org))
        ->assertSessionHasErrors(['organization' => 'Wendt & Söhne lässt sich nicht löschen. Es gehören noch 2 Registries, 1 Nutzer und 1 Paket dazu. Entfernen Sie diese zuerst.']);
});

it('names a robot as a robot, not as a Nutzer, when it is all that is left', function () {
    // V71: robots are not people. A customer whose only account is a robot must not tell the
    // operator to remove a „Nutzer“ the customer page does not show.
    $org = Organization::factory()->create(['name' => 'Wendt & Söhne']);
    User::factory()->robot()->for($org)->create();

    $this->actingAs(superAdmin())
        ->delete(route('admin.organizations.destroy', $org))
        ->assertSessionHasErrors(['organization' => 'Wendt & Söhne lässt sich nicht löschen. Es gehören noch 1 Robot dazu. Entfernen Sie diese zuerst.']);

    expect(Organization::whereKey($org->id)->exists())->toBeTrue();
});

it('counts people and robots apart, in the order Registries, Nutzer, Robots, Pakete', function () {
    $org = Organization::factory()->create(['name' => 'Wendt & Söhne']);
    Group::factory()->for($org)->create();
    User::factory()->for($org)->create();
    User::factory()->robot()->for($org)->count(2)->create();
    Package::factory()->for($org)->count(2)->create();

    $this->actingAs(superAdmin())
        ->delete(route('admin.organizations.destroy', $org))
        ->assertSessionHasErrors(['organization' => 'Wendt & Söhne lässt sich nicht löschen. Es gehören noch 1 Registry, 1 Nutzer, 2 Robots und 2 Pakete dazu. Entfernen Sie diese zuerst.']);
});
