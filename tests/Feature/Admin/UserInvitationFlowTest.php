<?php

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;
use App\Notifications\UserInvitation;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

it('onboards an invited user who sets their own password and logs in', function () {
    $operator = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->for($operator)->create(['role' => UserRole::Admin]);
    $cust = Organization::factory()->create();

    // Invite (without a password)
    $this->actingAs($admin)->post('/admin/users', [
        'name' => 'Kunde', 'email' => 'invite@kunde.test', 'organization_id' => $cust->id, 'role' => 'member',
    ])->assertRedirect();
    $user = User::where('email', 'invite@kunde.test')->firstOrFail();

    // Generate a token as in the invitation and set the password (uses NewPasswordController)
    $token = Password::broker()->createToken($user);
    $this->post('/logout');
    $this->post('/reset-password', [
        'token' => $token, 'email' => 'invite@kunde.test',
        'password' => 'neues-geheim-1234', 'password_confirmation' => 'neues-geheim-1234',
    ])->assertSessionHasNoErrors();

    // Log in with the self-set password
    $this->post('/logout');
    $this->post('/login', ['email' => 'invite@kunde.test', 'password' => 'neues-geheim-1234'])
        ->assertRedirect();
    $this->assertAuthenticatedAs($user->fresh());
});

it('clears the open invitation when the password is set', function () {
    Notification::fake();
    $operator = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->for($operator)->create(['role' => UserRole::Admin]);
    $user = User::factory()->for(Organization::factory())->create(['email' => 'offen@kunde.test']);

    $this->actingAs($admin)->post("/admin/users/{$user->id}/invite")->assertRedirect();
    expect($user->fresh()->invitation_sent_at)->not->toBeNull();

    // The token is minted while the mail renders, so render the faked notification.
    $token = null;
    Notification::assertSentTo($user, UserInvitation::class, function (UserInvitation $n) use ($user, &$token) {
        $url = $n->toMail($user)->actionUrl;
        $token = basename(parse_url($url, PHP_URL_PATH));

        return true;
    });
    $this->post('/logout');
    $this->post('/reset-password', [
        'token' => $token, 'email' => 'offen@kunde.test',
        'password' => 'neues-geheim-1234', 'password_confirmation' => 'neues-geheim-1234',
    ])->assertSessionHasNoErrors();

    expect($user->fresh()->invitation_sent_at)->toBeNull();
});

it('clears the open invitation when the user signs in with their password', function () {
    $user = User::factory()->for(Organization::factory())->create([
        'email' => 'aktiv@kunde.test', 'invitation_sent_at' => now()->subDay(),
    ]);

    $this->post('/login', ['email' => 'aktiv@kunde.test', 'password' => 'password'])->assertRedirect();

    $this->assertAuthenticatedAs($user);
    expect($user->fresh()->invitation_sent_at)->toBeNull();
});

it('does not write the user when a sign-in finds no open invitation', function () {
    $user = User::factory()->for(Organization::factory())->create(['invitation_sent_at' => null]);

    $saves = 0;
    User::saving(function () use (&$saves) {
        $saves++;
    });

    event(new Login('web', $user, false));

    expect($saves)->toBe(0);
});
