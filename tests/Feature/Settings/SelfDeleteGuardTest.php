<?php

use App\Models\User;

const LAST_SUPER_ADMIN_MESSAGE = 'Der letzte Super-Admin kann nicht gelöscht werden.';

function guardSuperAdmin(): User
{
    return User::factory()->create(['is_super_admin' => true]);
}

it('refuses to delete the only super-admin', function () {
    $user = guardSuperAdmin();

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasErrors(['user' => LAST_SUPER_ADMIN_MESSAGE]);

    expect(User::find($user->id))->not->toBeNull();
    $this->assertAuthenticated();
});

it('counts a global robot as no super-admin', function () {
    $user = guardSuperAdmin();
    User::factory()->robot()->create(['role' => 'member', 'is_super_admin' => true]);

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasErrors(['user' => LAST_SUPER_ADMIN_MESSAGE]);

    expect(User::find($user->id))->not->toBeNull();
});

it('lets one of two super-admins delete themselves', function () {
    $user = guardSuperAdmin();
    guardSuperAdmin();

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    expect(User::find($user->id))->toBeNull();
});

it('checks the password first', function () {
    $user = guardSuperAdmin();

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'wrong-password'])
        ->assertSessionHasErrors('password')
        ->assertSessionDoesntHaveErrors('user');
});
