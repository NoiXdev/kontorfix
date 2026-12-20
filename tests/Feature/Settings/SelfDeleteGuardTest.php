<?php

use App\Models\User;

beforeEach(function () {
    $this->message = 'Der letzte Super-Admin kann nicht gelöscht werden.';
});

it('refuses to delete the only super-admin', function () {
    $user = User::factory()->create(['is_super_admin' => true]);

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasErrors(['user' => $this->message]);

    expect(User::find($user->id))->not->toBeNull();
    $this->assertAuthenticated();
});

it('counts a global robot as no super-admin', function () {
    $user = User::factory()->create(['is_super_admin' => true]);
    User::factory()->robot()->create(['role' => 'member', 'is_super_admin' => true]);

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasErrors(['user' => $this->message]);

    expect(User::find($user->id))->not->toBeNull();
});

it('lets one of two super-admins delete themselves', function () {
    $user = User::factory()->create(['is_super_admin' => true]);
    User::factory()->create(['is_super_admin' => true]);

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    expect(User::find($user->id))->toBeNull();
});

it('checks the password first', function () {
    $user = User::factory()->create(['is_super_admin' => true]);

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'wrong-password'])
        ->assertSessionHasErrors('password')
        ->assertSessionDoesntHaveErrors('user');
});

it('tells the profile page that the user is the last super-admin', function () {
    $user = User::factory()->create(['is_super_admin' => true]);

    $this->actingAs($user)->get('/settings/profile')
        ->assertInertia(fn ($page) => $page->where('isLastSuperAdmin', true));
});

it('does not for a plain user or one of two super-admins', function () {
    $plain = User::factory()->create();
    $this->actingAs($plain)->get('/settings/profile')
        ->assertInertia(fn ($page) => $page->where('isLastSuperAdmin', false));

    $user = User::factory()->create(['is_super_admin' => true]);
    User::factory()->create(['is_super_admin' => true]);
    $this->actingAs($user)->get('/settings/profile')
        ->assertInertia(fn ($page) => $page->where('isLastSuperAdmin', false));
});

it('counts a robot super-admin out of the prop too', function () {
    $user = User::factory()->create(['is_super_admin' => true]);
    User::factory()->robot()->create(['role' => 'member', 'is_super_admin' => true]);

    $this->actingAs($user)->get('/settings/profile')
        ->assertInertia(fn ($page) => $page->where('isLastSuperAdmin', true));

    $this->actingAs($user)->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasErrors(['user' => $this->message]);
});
