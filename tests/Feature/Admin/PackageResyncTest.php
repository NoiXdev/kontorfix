<?php

use App\Enums\PackageSourceMode;
use App\Enums\PackageType;
use App\Enums\SyncStatus;
use App\Enums\UserRole;
use App\Jobs\SyncMirrorPackage;
use App\Jobs\SyncPackage;
use App\Models\Group;
use App\Models\MirrorSource;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;
use Illuminate\Support\Facades\Queue;

/**
 * A super-admin-equivalent operator: Admin of the operator organization. Named
 * differently from PythonPackageCreateTest's file-local `operatorAdmin()` (and from
 * PackageAbandonmentUpdateTest's `abandonmentOperator()`) — all three files load in the
 * same test process, and a same-named top-level function would fatal on redeclaration.
 */
function resyncOperator(): User
{
    return User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
}

it('queues a sync for a git-sourced package', function () {
    Queue::fake();
    $package = Package::factory()->create(['type' => PackageType::Composer, 'source_mode' => PackageSourceMode::Git]);

    $this->actingAs(resyncOperator())
        ->post(route('admin.packages.resync', $package))
        ->assertRedirect()
        ->assertSessionHasNoErrors()
        // Show.vue reads flash.success to render the toast the operator relies on
        // instead of clicking the button again — see Show.vue's flashSuccess computed.
        ->assertSessionHas('success', 'Synchronisierung wurde eingereiht.');

    Queue::assertPushed(SyncPackage::class, fn (SyncPackage $job): bool => $job->package->is($package));
});

it('puts a finished package back to pending so the page follows the new run', function () {
    Queue::fake();
    $package = Package::factory()->create([
        'type' => PackageType::Composer,
        'source_mode' => PackageSourceMode::Git,
        'sync_status' => SyncStatus::Failed,
        'sync_error' => 'Repository nicht erreichbar.',
    ]);

    $this->actingAs(resyncOperator())
        ->post(route('admin.packages.resync', $package))
        ->assertRedirect();

    // The page re-renders with this status; a terminal one would leave its polling asleep.
    $package->refresh();
    expect($package->sync_status)->toBe(SyncStatus::Pending)
        ->and($package->sync_error)->toBeNull();
});

it('puts a git package back to pending when a source save queues a sync', function () {
    Queue::fake();
    $admin = resyncOperator();
    $group = Group::factory()->create(['organization_id' => $admin->organization_id]);
    $package = Package::factory()->inOrgOf($group)->create([
        'organization_id' => $admin->organization_id,
        'type' => PackageType::Composer,
        'source_mode' => PackageSourceMode::Git,
        'repository_url' => 'https://github.com/acme/widget.git',
        'sync_status' => SyncStatus::Synced,
    ]);

    // „Speichern & neu synchronisieren“: the re-render must carry a status that re-arms polling.
    $this->actingAs($admin)->put(route('admin.packages.update', $package), [
        'repository_url' => 'https://github.com/acme/renamed.git',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect($package->fresh()->sync_status)->toBe(SyncStatus::Pending);
    Queue::assertPushed(SyncPackage::class, fn (SyncPackage $job): bool => $job->package->is($package));
});

it('puts a mirror package back to pending when a changed mirror save queues a sync', function () {
    Queue::fake();
    $admin = resyncOperator();
    $group = Group::factory()->create(['organization_id' => $admin->organization_id]);
    $source = MirrorSource::factory()->create(['organization_id' => $admin->organization_id, 'type' => PackageType::Composer]);
    $package = Package::factory()->inOrgOf($group)->create([
        'organization_id' => $admin->organization_id,
        'type' => PackageType::Composer,
        'source_mode' => PackageSourceMode::Mirror,
        'mirror_source_id' => $source->id,
        'mirror_name' => 'acme/old',
        'repository_url' => null,
        'sync_status' => SyncStatus::Failed,
        'sync_error' => 'Paket bei der Quelle nicht gefunden.',
    ]);

    $this->actingAs($admin)->put(route('admin.packages.update', $package), [
        'mirror_source_id' => $source->id,
        'mirror_name' => 'acme/new',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $package->refresh();
    expect($package->sync_status)->toBe(SyncStatus::Pending)
        ->and($package->sync_error)->toBeNull();
    Queue::assertPushed(SyncMirrorPackage::class, fn (SyncMirrorPackage $job): bool => $job->package->is($package));
});

it('leaves the status alone and queues nothing when a mirror save changes nothing', function () {
    Queue::fake();
    $admin = resyncOperator();
    $group = Group::factory()->create(['organization_id' => $admin->organization_id]);
    $source = MirrorSource::factory()->create(['organization_id' => $admin->organization_id, 'type' => PackageType::Composer]);
    $package = Package::factory()->inOrgOf($group)->create([
        'organization_id' => $admin->organization_id,
        'type' => PackageType::Composer,
        'source_mode' => PackageSourceMode::Mirror,
        'mirror_source_id' => $source->id,
        'mirror_name' => 'acme/same',
        'repository_url' => null,
        'sync_status' => SyncStatus::Failed,
        'sync_error' => 'Paket bei der Quelle nicht gefunden.',
    ]);

    $this->actingAs($admin)->put(route('admin.packages.update', $package), [
        'mirror_source_id' => $source->id,
        'mirror_name' => 'acme/same',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $package->refresh();
    expect($package->sync_status)->toBe(SyncStatus::Failed)
        ->and($package->sync_error)->toBe('Paket bei der Quelle nicht gefunden.');
    Queue::assertNothingPushed();
});

it('refuses a publish-based package and queues nothing', function () {
    Queue::fake();
    $package = Package::factory()->create(['type' => PackageType::Npm, 'source_mode' => PackageSourceMode::Publish]);

    $this->actingAs(resyncOperator())
        ->post(route('admin.packages.resync', $package))
        ->assertStatus(409);

    Queue::assertNothingPushed();
});

it('queues a mirror sync for a mirror-sourced package', function () {
    Queue::fake();
    $admin = resyncOperator();
    $source = MirrorSource::factory()->create(['organization_id' => $admin->organization_id, 'type' => PackageType::Composer]);
    $package = Package::factory()->create([
        'organization_id' => $admin->organization_id,
        'type' => PackageType::Composer,
        'source_mode' => PackageSourceMode::Mirror,
        'mirror_source_id' => $source->id,
        'mirror_name' => 'acme/demo',
    ]);

    $this->actingAs($admin)
        ->post(route('admin.packages.resync', $package))
        ->assertRedirect()
        ->assertSessionHasNoErrors()
        ->assertSessionHas('success', 'Synchronisierung wurde eingereiht.');

    Queue::assertPushed(SyncMirrorPackage::class, fn (SyncMirrorPackage $job): bool => $job->package->is($package));
    Queue::assertNotPushed(SyncPackage::class);
});

it('forbids resyncing a package outside the administered org', function () {
    Queue::fake();
    $orgA = Organization::factory()->create();
    $orgB = Organization::factory()->create();
    // A plain org admin, not an operator: passes the `operator` middleware (admin of at
    // least one org is enough to reach the console) but is not reachable outside orgA, so
    // this exercises assertCanTouchPackage() itself rather than the middleware in front of
    // it. A Member here would be rejected by the middleware before the controller ever
    // runs, which would prove nothing about assertCanTouchPackage().
    $adminA = User::factory()->for($orgA)->create(['role' => UserRole::Admin]);
    $groupB = Group::factory()->for($orgB)->create();
    $package = Package::factory()->for($orgB)->create(['type' => PackageType::Composer, 'source_mode' => PackageSourceMode::Git]);
    $package->groups()->attach($groupB);

    $this->actingAs($adminA)
        ->post(route('admin.packages.resync', $package))
        ->assertForbidden();

    Queue::assertNothingPushed();
});

it('forbids a member from resyncing a package', function () {
    Queue::fake();
    $package = Package::factory()->create(['type' => PackageType::Composer, 'source_mode' => PackageSourceMode::Git]);

    $this->actingAs(User::factory()->create(['role' => UserRole::Member]))
        ->post(route('admin.packages.resync', $package))
        ->assertForbidden();

    Queue::assertNothingPushed();
});
