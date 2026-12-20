<?php

use App\Models\User;

it('redirects /settings to the profile', function () {
    $this->actingAs(User::factory()->create())->get('/settings')
        ->assertRedirect('settings/profile');
});

it('renders the appearance page without props', function () {
    $this->actingAs(User::factory()->create())->get('/settings/appearance')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('settings/Appearance'));
});

it('rejects a seven-character password', function () {
    $this->actingAs(User::factory()->create())->put('/settings/password', [
        'current_password' => 'password',
        'password' => 'abcdefg',
        'password_confirmation' => 'abcdefg',
    ])->assertSessionHasErrors(['password' => 'Das Feld Passwort muss mindestens 8 Zeichen lang sein.']);
});

it('answers in German', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->put('/settings/password', [
        'current_password' => 'not-my-password',
        'password' => 'new-password',
        'password_confirmation' => 'new-password',
    ])->assertSessionHasErrors(['current_password' => 'Das eingegebene Passwort ist nicht korrekt.']);

    $response = $this->actingAs($user)->put('/settings/password', [
        'current_password' => 'password',
        'password' => 'new-password',
        'password_confirmation' => 'different-password',
    ]);
    $response->assertSessionHasErrors('password');
    expect(session('errors')->first('password'))->toStartWith('Die Bestätigung des Felds');
});
