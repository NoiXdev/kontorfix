<?php

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Support\Collection;

beforeEach(function () {
    $this->operator = Organization::factory()->create(['is_operator' => true]);
    $this->admin = User::factory()->for($this->operator)->create(['role' => UserRole::Admin]);
});

it('lists organizations with counts', function () {
    $cust = Organization::factory()->create(['name' => 'Kadenz GmbH']);
    User::factory()->for($cust)->create(['role' => UserRole::Member]);
    Group::factory()->for($cust)->create();

    $this->actingAs($this->admin)->get('/admin/organizations')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/organizations/Index')
            ->has('organizations', 2)
            ->where('organizations', fn (Collection $orgs) => $orgs->firstWhere('name', 'Kadenz GmbH')['users_count'] === 1));
});

it('counts a customer\'s robots apart from its people on the list', function () {
    // V71: users_count counts people only, so a robot-only customer does not read „Nutzer 1“;
    // robots_count lets the list lock the delete button for it.
    $cust = Organization::factory()->create(['name' => 'Kadenz GmbH']);
    User::factory()->robot()->for($cust)->create();

    $this->actingAs($this->admin)->get('/admin/organizations')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/organizations/Index')
            ->where('organizations', function (Collection $orgs) {
                $row = $orgs->firstWhere('name', 'Kadenz GmbH');

                return $row['users_count'] === 0 && $row['robots_count'] === 1;
            }));
});

it('forbids maintainers', function () {
    $m = User::factory()->for(Organization::factory())->create(['role' => UserRole::Maintainer]);
    $this->actingAs($m)->get('/admin/organizations')->assertForbidden();
});

it('creates a customer organization (never an operator org from the gui)', function () {
    $this->actingAs($this->admin)->post('/admin/organizations', ['name' => 'Neu GmbH', 'slug' => 'neu'])
        ->assertRedirect();
    $org = Organization::where('slug', 'neu')->first();
    expect($org)->not->toBeNull()->and($org->is_operator)->toBeFalse();
});

it('shows a vendor detail page with registries, users and tokens', function () {
    $cust = Organization::factory()->create(['name' => 'Kadenz GmbH']);
    Group::factory()->for($cust)->create(['name' => 'Kadenz Registry']);
    User::factory()->for($cust)->create();

    $this->actingAs($this->admin)->get("/admin/organizations/{$cust->id}")
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/organizations/Show')
            ->where('organization.name', 'Kadenz GmbH')->has('registries', 1)->has('users', 1)->has('tokens'));
});

it('lists every organization whatever the scope', function () {
    // V90: a customer list narrowed to one customer answers nothing.
    $org = Organization::factory()->create();
    Organization::factory()->count(2)->create();

    $this->actingAs($this->admin)->withSession(['admin.scope_org_id' => $org->id])
        ->get('/admin/organizations')
        ->assertInertia(fn ($p) => $p->component('admin/organizations/Index')
            ->has('organizations', Organization::count()));
});

it('refuses to delete the operator org, deletes an empty customer org', function () {
    // V75: the refusal carries its own sentence for the operator.
    $this->actingAs($this->admin)->delete("/admin/organizations/{$this->operator->id}")
        ->assertSessionHasErrors(['organization' => "{$this->operator->name} ist der Betreiber und lässt sich nicht löschen."]);
    expect(Organization::find($this->operator->id))->not->toBeNull();

    $empty = Organization::factory()->create();
    $this->actingAs($this->admin)->delete("/admin/organizations/{$empty->id}")->assertRedirect();
    expect(Organization::find($empty->id))->toBeNull();
});

it('refuses to delete a customer org that still has users or registries', function () {
    $cust = Organization::factory()->create(['name' => 'Wendt & Söhne']);
    Group::factory()->for($cust)->create();
    User::factory()->for($cust)->count(2)->create();
    // V75: the refusal names what is left, so the operator knows what to remove first.
    $this->actingAs($this->admin)->delete("/admin/organizations/{$cust->id}")
        ->assertSessionHasErrors(['organization' => 'Wendt & Söhne lässt sich nicht löschen. Es gehören noch 1 Registry und 2 Nutzer dazu. Entfernen Sie diese zuerst.']);
    expect(Organization::find($cust->id))->not->toBeNull();
});

it('flags an operator-org admin without the flag as effective super-admin on the members tab', function () {
    $plain = User::factory()->for($this->operator)->create(['role' => UserRole::Member, 'is_super_admin' => false]);

    $rows = $this->actingAs($this->admin)->get("/admin/organizations/{$this->operator->id}")
        ->viewData('page')['props']['users'];
    $users = [];
    foreach ($rows as $row) {
        $users[$row['id']] = $row;
    }

    expect($users[$this->admin->id]['is_super_admin'])->toBeFalse()
        ->and($users[$this->admin->id]['is_effective_super_admin'])->toBeTrue()
        ->and($users[$plain->id]['is_effective_super_admin'])->toBeFalse();
});
