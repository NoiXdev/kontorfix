<?php

namespace App\Listeners;

use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;

/**
 * Setting a password (via the invitation link or a normal reset) ends an open invitation.
 */
class ClearOpenInvitation
{
    public function handle(PasswordReset $event): void
    {
        if ($event->user instanceof User && $event->user->invitation_sent_at !== null) {
            $event->user->forceFill(['invitation_sent_at' => null])->save();
        }
    }
}
