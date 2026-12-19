<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\DisableTwoFactorRequest;
use App\Services\Auth\TwoFactorAuthenticator;
use App\Support\HistoryEncryption;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorController extends Controller
{
    public function __construct(private TwoFactorAuthenticator $tfa) {}

    public function show(Request $request): Response
    {
        $user = $request->user();

        $setup = null;
        if ($user->hasEnabledTwoFactor() && ! $user->hasConfirmedTwoFactor()) {
            $setup = [
                'otpauthUrl' => $this->tfa->otpauthUrl(config('app.name'), $user->email, $user->two_factor_secret),
                'secret' => $user->two_factor_secret,
                'recoveryCodes' => $user->recoveryCodes(),
            ];
        }

        // The page carries the secret and recovery codes: keep its history entry encrypted.
        HistoryEncryption::applyFor($request);

        return Inertia::render('settings/TwoFactor', [
            'enabled' => $user->hasEnabledTwoFactor(),
            'confirmed' => $user->hasConfirmedTwoFactor(),
            'setup' => $setup,
        ]);
    }

    public function enable(Request $request): RedirectResponse
    {
        $user = $request->user();

        // Don't silently re-roll an already active 2FA — that would reset it to an
        // unconfirmed (effectively factor-less) intermediate state.
        if ($user->hasConfirmedTwoFactor()) {
            throw ValidationException::withMessages([
                'two_factor' => __('Zwei-Faktor ist bereits aktiv. Bitte zuerst deaktivieren.'),
            ]);
        }

        $user->forceFill([
            'two_factor_secret' => $this->tfa->generateSecret(),
            'two_factor_recovery_codes' => $this->tfa->generateRecoveryCodes(),
            'two_factor_confirmed_at' => null,
            'two_factor_last_timestamp' => null,
        ])->save();

        return back();
    }

    public function confirm(Request $request): RedirectResponse
    {
        $request->validate(['code' => ['required', 'string']]);
        $user = $request->user();

        if (! $user->hasEnabledTwoFactor() || ! $this->tfa->verify($user->two_factor_secret, (string) $request->string('code'))) {
            throw ValidationException::withMessages(['code' => __('Der Code ist ungültig.')]);
        }

        // The time step is deliberately NOT recorded here: otherwise a login immediately
        // after confirming (same time window) would be wrongly rejected as a replay. The
        // replay protection applies in the login challenge, where it is security-relevant.
        $user->forceFill(['two_factor_confirmed_at' => now()])->save();

        return back()->with('success', 'Zwei-Faktor-Authentifizierung aktiviert.');
    }

    public function disable(DisableTwoFactorRequest $request): RedirectResponse
    {
        $user = $request->user();
        $wasConfirmed = $user->hasConfirmedTwoFactor();

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
            'two_factor_last_timestamp' => null,
        ])->save();

        return back()->with(
            'success',
            $wasConfirmed ? 'Zwei-Faktor-Authentifizierung deaktiviert.' : 'Einrichtung abgebrochen.',
        );
    }
}
