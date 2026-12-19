<?php

use App\Models\User;

it('clears the browser history on logout', function () {
    $this->actingAs(User::factory()->create())->post('/logout');

    expect($this->get('/')->viewData('page'))->toHaveKey('clearHistory', true);
    expect($this->get('/')->viewData('page'))->not->toHaveKey('clearHistory');
});

it('clears the browser history after deleting the account', function () {
    // A second user keeps the instance out of first-run setup, which redirects `/`.
    User::factory()->create();
    $user = User::factory()->create();

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->delete('/settings/profile', ['password' => 'password'])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');
    expect(User::find($user->id))->toBeNull();

    // actingAs() keeps the deleted user on the test's guard; a real browser is a guest now.
    $this->app['auth']->forgetGuards();

    expect($this->get('/')->viewData('page'))->toHaveKey('clearHistory', true);
});
