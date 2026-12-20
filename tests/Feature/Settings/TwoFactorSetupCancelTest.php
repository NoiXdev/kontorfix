<?php

use App\Models\User;
use App\Services\Auth\TwoFactorAuthenticator;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->withSession(['auth.password_confirmed_at' => time()]);
    // Every case starts with an unconfirmed setup.
    $this->actingAs($this->user)->post('/settings/two-factor/enable');
    expect($this->user->fresh()->hasEnabledTwoFactor())->toBeTrue()
        ->and($this->user->fresh()->hasConfirmedTwoFactor())->toBeFalse();
});

it('cancels with the password', function () {
    // A stale confirmation proves the typed password carries the request, not the session.
    $this->withSession(['auth.password_confirmed_at' => time() - 301])
        ->actingAs($this->user)->delete('/settings/two-factor', ['password' => 'password'])
        ->assertRedirect()->assertSessionHasNoErrors()
        ->assertSessionHas('success', 'Einrichtung abgebrochen.');

    expect($this->user->fresh()->hasEnabledTwoFactor())->toBeFalse();
});

it('cancels with no password right after the gate', function () {
    $this->withSession(['auth.password_confirmed_at' => time()])
        ->actingAs($this->user)->delete('/settings/two-factor', ['password' => ''])
        ->assertSessionHas('success', 'Einrichtung abgebrochen.');

    expect($this->user->fresh()->hasEnabledTwoFactor())->toBeFalse();
});

it('sends a stale cancel to the confirmation screen', function () {
    $this->withSession(['auth.password_confirmed_at' => time() - 301])
        ->actingAs($this->user)->delete('/settings/two-factor', ['password' => ''])
        ->assertRedirect(route('password.confirm'));

    expect($this->user->fresh()->hasEnabledTwoFactor())->toBeTrue();
});

it('still says deactivated for an active factor', function () {
    $code = app(TwoFactorAuthenticator::class)->currentCode($this->user->fresh()->two_factor_secret);
    $this->actingAs($this->user)->post('/settings/two-factor/confirm', ['code' => $code]);

    $this->actingAs($this->user)->delete('/settings/two-factor', ['password' => 'password'])
        ->assertSessionHas('success', 'Zwei-Faktor-Authentifizierung deaktiviert.');
});
