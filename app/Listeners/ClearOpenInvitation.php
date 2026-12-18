<?php

namespace App\Listeners;

use App\Models\User;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\PasswordReset;

/**
 * Ends an open invitation (users.invitation_sent_at).
 *
 * Setting a password (via the invitation link or a normal reset) does, and so does a
 * successful sign-in: it proves the person has access, so the invitation is no longer open.
 * Without the second case an active user who keeps their password would show "Einladung
 * offen" forever once an admin resends the invitation. `Login` is raised by every
 * `Auth::login()` call, so password, two-factor, passkey and SSO sign-ins are all covered.
 */
class ClearOpenInvitation
{
    public function handle(PasswordReset|Login $event): void
    {
        if ($event->user instanceof User && $event->user->invitation_sent_at !== null) {
            $event->user->forceFill(['invitation_sent_at' => null])->save();
        }
    }
}
