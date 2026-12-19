<?php

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\SystemSetting;
use App\Models\User;

function systemAdmin(): User
{
    return User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
}

it('shows the system settings to an operator admin', function () {
    $this->actingAs(systemAdmin())->get('/admin/system')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/system/Index')->has('settings.registration_enabled'));
});

it('toggles self-registration', function () {
    expect(SystemSetting::current()->registration_enabled)->toBeFalse();

    $this->actingAs(systemAdmin())->put('/admin/system', ['registration_enabled' => true])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect(SystemSetting::current()->registration_enabled)->toBeTrue();
});

it('denies system settings to non-operator admins', function () {
    $outsider = User::factory()->for(Organization::factory()->create(['is_operator' => false]))->create(['role' => UserRole::Admin]);

    $this->actingAs($outsider)->get('/admin/system')->assertForbidden();
    $this->actingAs($outsider)->put('/admin/system', ['registration_enabled' => true])->assertForbidden();
});

it('exposes the registration flag to the frontend for the login page', function () {
    SystemSetting::current()->update(['registration_enabled' => true]);
    User::factory()->create();

    $this->get('/login')->assertInertia(fn ($page) => $page->where('registrationEnabled', true));
});

it('exposes push-time repository creation to the settings page, off by default', function () {
    $this->actingAs(systemAdmin())->get('/admin/system')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('settings.oci_auto_create_repositories', false));
});

it('toggles push-time repository creation', function () {
    expect(SystemSetting::current()->oci_auto_create_repositories)->toBeFalse();

    $this->actingAs(systemAdmin())
        ->put('/admin/system', ['registration_enabled' => false, 'oci_auto_create_repositories' => true])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect(SystemSetting::current()->oci_auto_create_repositories)->toBeTrue();
});

it('leaves push-time repository creation alone for a payload that never mentions it', function () {
    // The `sometimes` rule, which is why three partial callers of this endpoint are not
    // 422s: an omitted field must neither fail validation nor be written as false.
    SystemSetting::current()->update(['oci_auto_create_repositories' => true]);

    $this->actingAs(systemAdmin())->put('/admin/system', ['registration_enabled' => true])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect(SystemSetting::current()->oci_auto_create_repositories)->toBeTrue();
});

it('names the refused general setting by its page label', function () {
    $response = $this->actingAs(systemAdmin())
        ->putJson(route('admin.system.update'), [
            'registration_enabled' => false,
            'oci_blob_grace_hours' => 0,
        ])
        ->assertUnprocessable();

    expect($response->json('errors.oci_blob_grace_hours.0'))->toContain('Schonfrist');
});

it('names the registry types by their row label', function () {
    $response = $this->actingAs(systemAdmin())
        ->putJson(route('admin.system.update'), [
            'registration_enabled' => false,
            'enabled_registry_types' => ['nope'],
        ])
        ->assertUnprocessable();

    expect($response->json('errors')['enabled_registry_types.0'][0])->toContain('Erlaubte Typen');
});
