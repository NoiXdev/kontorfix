<?php

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\StorageSetting;
use App\Models\User;

beforeEach(function () {
    $this->admin = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
});

it('shows the current storage settings without exposing the secret', function () {
    StorageSetting::current()->update(['driver' => 's3', 'secret' => 'shh', 'bucket' => 'b']);
    $this->actingAs($this->admin)->get('/admin/storage')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/storage/Index')
            ->where('settings.driver', 's3')->where('settings.has_secret', true)->missing('settings.secret'));
});

it('forbids maintainers', function () {
    $m = User::factory()->for(Organization::factory())->create(['role' => UserRole::Maintainer]);
    $this->actingAs($m)->get('/admin/storage')->assertForbidden();
});

it('updates to s3 and keeps the existing secret when left blank', function () {
    // Same endpoint and region, so only the bucket changes: a blank secret for a new
    // target is refused (see SecretTargetTest).
    StorageSetting::current()->update([
        'driver' => 's3', 'secret' => 'keep-me', 'endpoint' => 'https://minio.test', 'region' => 'eu',
    ]);

    $this->actingAs($this->admin)->put('/admin/storage', [
        'driver' => 's3', 'key' => 'AKIA', 'region' => 'eu', 'bucket' => 'kontorfix',
        'endpoint' => 'https://minio.test', 'use_path_style' => true,
    ])->assertRedirect()->assertSessionHas('success', 'Speicher-Einstellungen gespeichert.');

    $s = StorageSetting::current();
    expect($s->bucket)->toBe('kontorfix')->and($s->secret)->toBe('keep-me');
});

it('runs a connection test for the local driver', function () {
    $this->actingAs($this->admin)->postJson('/admin/storage/test', ['driver' => 'local'])
        ->assertOk()->assertJsonPath('ok', true);
});

it('does not flash the storage secret into the old input when the save fails', function () {
    $this->actingAs($this->admin)->from('/admin/storage')->put('/admin/storage', [
        'driver' => 's3', 'key' => 'AKIA', 'region' => 'eu', 'bucket' => 'kontorfix',
        'endpoint' => 'not-a-url', 'secret' => 's3-secret',
    ])->assertRedirect('/admin/storage')->assertSessionHasErrors('endpoint');

    expect(session('_old_input'))->toHaveKey('bucket', 'kontorfix')->not->toHaveKey('secret');
});
