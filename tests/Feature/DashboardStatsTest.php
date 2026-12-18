<?php

use App\Enums\SyncStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

it('shows real operational stats to an operator', function () {
    $admin = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    Package::factory()->create(['type' => 'composer', 'sync_status' => SyncStatus::Synced, 'synced_at' => now()]);
    Package::factory()->create(['type' => 'npm', 'sync_status' => SyncStatus::Failed]);

    $this->actingAs($admin)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('Dashboard')
            ->where('stats.packages', 2)
            ->where('stats.composer', 1)
            ->where('stats.npm', 1)
            ->where('stats.sync.synced', 1)
            ->where('stats.sync.failed', 1)
            ->has('recent', 1) // only the synced package has synced_at
            ->where('recent.0.status', 'synced'));
});

it('redirects members away from the dashboard to the portal', function () {
    $member = User::factory()->for(Organization::factory())->create(['role' => UserRole::Member]);

    $this->actingAs($member)->get('/dashboard')->assertRedirect(route('portal.packages.index', $member->organization->slug));
});

it('surfaces failed packages in the dashboard widget with their error', function () {
    $admin = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    Package::factory()->create(['name' => 'acme/broken', 'sync_status' => SyncStatus::Failed, 'sync_error' => 'clone failed', 'synced_at' => now()]);
    Package::factory()->create(['name' => 'acme/ok', 'sync_status' => SyncStatus::Synced, 'synced_at' => now()]);

    $this->actingAs($admin)->get('/dashboard')
        ->assertInertia(fn ($p) => $p
            ->has('failedPackages', 1)
            ->where('failedPackages.0.name', 'acme/broken')
            ->where('failedPackages.0.error', 'clone failed'));
});

it('scopes the failed-packages widget to the admins own organizations', function () {
    $orgA = Organization::factory()->create();
    $adminA = User::factory()->for($orgA)->create(['role' => UserRole::Admin]);
    $groupA = Group::factory()->for($orgA)->create();

    $mine = Package::factory()->inOrgOf($groupA)->create(['name' => 'a/broken', 'sync_status' => SyncStatus::Failed, 'sync_error' => 'x', 'synced_at' => now()]);
    $groupA->packages()->attach($mine->id);

    // A failed package in a foreign org must not leak into the widget.
    $foreignGroup = Group::factory()->create();
    $foreign = Package::factory()->inOrgOf($foreignGroup)->create(['name' => 'b/broken', 'sync_status' => SyncStatus::Failed, 'synced_at' => now()]);
    $foreignGroup->packages()->attach($foreign->id);

    $this->actingAs($adminA)->get('/dashboard')
        ->assertInertia(fn ($p) => $p->has('failedPackages', 1)->where('failedPackages.0.name', 'a/broken'));
});

function insertFailedJob(): void
{
    DB::table('failed_jobs')->insert([
        'uuid' => (string) Str::uuid(),
        'connection' => 'redis',
        'queue' => 'default',
        'payload' => '{}',
        'exception' => 'boom',
        'failed_at' => now(),
    ]);
}

it('hides the failed-jobs figure from an org admin', function () {
    $admin = User::factory()->for(Organization::factory())->create(['role' => UserRole::Admin]);
    insertFailedJob();

    $this->actingAs($admin)->get('/dashboard')
        ->assertInertia(fn ($p) => $p->where('stats.failedJobs', null));
});

it('hides it from a super-admin scoped to one customer', function () {
    $super = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    $customer = Organization::factory()->create(['name' => 'Solo GmbH']);
    insertFailedJob();

    $this->actingAs($super)->post('/admin/scope', ['organization_id' => $customer->id])->assertRedirect();

    $this->actingAs($super)->get('/dashboard')
        ->assertInertia(fn ($p) => $p
            ->where('stats.failedJobs', null)
            ->where('scopeSummary.all', false)
            ->where('scopeSummary.count', 1)
            ->where('scopeSummary.names', ['Solo GmbH']));
});

it('shows it to a super-admin on all organizations, zero included', function () {
    $super = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);

    $this->actingAs($super)->get('/dashboard')
        ->assertInertia(fn ($p) => $p->where('stats.failedJobs', 0));

    insertFailedJob();

    $this->actingAs($super)->get('/dashboard')
        ->assertInertia(fn ($p) => $p->where('stats.failedJobs', 1));
});

it('lists every package type with packages', function () {
    $super = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    // Created out of enum order to prove the output follows the enum, not insertion.
    Package::factory()->create(['type' => 'docker']);
    Package::factory()->count(2)->create(['type' => 'composer']);

    $this->actingAs($super)->get('/dashboard')
        ->assertInertia(function ($p) {
            $p->where('stats.byType', ['composer' => 2, 'docker' => 1]);
            expect(array_keys($p->toArray()['props']['stats']['byType']))->toBe(['composer', 'docker']);
        });
});

it('names the scope', function () {
    $super = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    Organization::factory()->count(2)->create();
    $expected = Organization::count();

    $this->actingAs($super)->get('/dashboard')
        ->assertInertia(fn ($p) => $p
            ->where('scopeSummary.all', true)
            ->where('scopeSummary.count', $expected)
            ->where('scopeSummary.names', [])
            ->where('scope.canSelectAll', true));

    $org = Organization::factory()->create(['name' => 'Kadenz GmbH']);
    $admin = User::factory()->for($org)->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)->get('/dashboard')
        ->assertInertia(fn ($p) => $p
            ->where('scopeSummary.all', false)
            ->where('scopeSummary.count', 1)
            ->where('scopeSummary.names', ['Kadenz GmbH']));
});

it('gives recent rows an id and exact time', function () {
    $super = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
    $package = Package::factory()->create(['sync_status' => SyncStatus::Synced, 'synced_at' => now()]);

    $this->actingAs($super)->get('/dashboard')
        ->assertInertia(function ($p) use ($package) {
            $p->where('recent.0.id', $package->id);
            expect($p->toArray()['props']['recent'][0]['synced_at_exact'])
                ->toBe($package->synced_at->toIso8601String());
        });
});
