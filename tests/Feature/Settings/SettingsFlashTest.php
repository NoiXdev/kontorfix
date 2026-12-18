<?php

use App\Models\User;
use Laravel\Passkeys\Passkey;

function flashPasskey(User $user): Passkey
{
    return Passkey::forceCreate([
        'user_id' => $user->getKey(),
        'name' => 'Key',
        'credential_id' => 'cred-flash-'.$user->getKey(),
        'credential' => ['aaguid' => '00000000-0000-0000-0000-000000000000'],
    ]);
}

it('flashes on a profile save', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->patch('/settings/profile', ['name' => 'Neuer Name', 'email' => $user->email])
        ->assertSessionHas('success', 'Profil gespeichert.');
});

it('flashes on a password change', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->put('/settings/password', [
        'current_password' => 'password',
        'password' => 'new-password',
        'password_confirmation' => 'new-password',
    ])->assertSessionHas('success', 'Passwort geändert. Andere Sitzungen wurden abgemeldet.');
});

it('flashes on a passkey removal', function () {
    $user = User::factory()->create();
    $passkey = flashPasskey($user);

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->withHeaders(['X-Inertia' => 'true'])
        ->delete("/user/passkeys/{$passkey->id}")
        ->assertSessionHas('success', 'Passkey entfernt.')
        ->assertSessionHas('status', 'passkey-deleted');

    expect(Passkey::find($passkey->id))->toBeNull();
});

it('keeps the json answer for a passkey removal', function () {
    $user = User::factory()->create();
    $passkey = flashPasskey($user);

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->deleteJson("/user/passkeys/{$passkey->id}")
        ->assertOk()
        ->assertExactJson(['status' => 'passkey-deleted']);
});
