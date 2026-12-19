<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\ConfirmablePasswordController;
use App\Http\Controllers\Auth\EmailVerificationNotificationController;
use App\Http\Controllers\Auth\EmailVerificationPromptController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\OidcController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\Auth\TwoFactorChallengeController;
use App\Http\Controllers\Auth\VerifyEmailController;
use App\Http\Middleware\EnsureRegistrationEnabled;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function () {
    Route::get('register', [RegisteredUserController::class, 'create'])
        ->middleware(EnsureRegistrationEnabled::class)->name('register');

    // The only unauthenticated endpoint on the instance that had no limit at all, and one
    // of the most expensive: a bcrypt-12 hash, a row insert and a `Registered` event that
    // sends mail, per request. Five a minute matches the neighbouring auth routes and is
    // far above what a human ever needs; keyed on the source address, so it costs an
    // abuser addresses and never denies an account that does not exist yet.
    Route::post('register', [RegisteredUserController::class, 'store'])
        ->middleware([EnsureRegistrationEnabled::class, 'throttle:5,1,register-store']);

    Route::get('login', [AuthenticatedSessionController::class, 'create'])
        ->name('login');

    Route::post('login', [AuthenticatedSessionController::class, 'store']);

    Route::get('two-factor-challenge', [TwoFactorChallengeController::class, 'create'])
        ->name('two-factor.login');

    Route::post('two-factor-challenge', [TwoFactorChallengeController::class, 'store'])
        ->middleware('throttle:6,1,two-factor-login-store');

    Route::get('forgot-password', [PasswordResetLinkController::class, 'create'])
        ->name('password.request');

    Route::post('forgot-password', [PasswordResetLinkController::class, 'store'])
        ->middleware('throttle:password-reset')
        ->name('password.email');

    Route::get('reset-password/{token}', [NewPasswordController::class, 'create'])
        ->name('password.reset');

    Route::post('reset-password', [NewPasswordController::class, 'store'])
        ->middleware('throttle:password-reset-complete')
        ->name('password.store');

    Route::get('auth/oidc/{slug}/redirect', [OidcController::class, 'redirect'])
        ->name('oidc.redirect')->middleware('throttle:10,1,oidc-redirect');
    Route::get('auth/oidc/{slug}/callback', [OidcController::class, 'callback'])
        ->name('oidc.callback')->middleware('throttle:10,1,oidc-callback');
});

Route::middleware('auth')->group(function () {
    Route::get('verify-email', EmailVerificationPromptController::class)
        ->name('verification.notice');

    Route::get('verify-email/{id}/{hash}', VerifyEmailController::class)
        ->middleware(['signed', 'throttle:6,1,verification-verify'])
        ->name('verification.verify');

    Route::post('email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
        ->middleware('throttle:6,1,verification-send')
        ->name('verification.send');

    Route::get('confirm-password', [ConfirmablePasswordController::class, 'show'])
        ->name('password.confirm');

    Route::post('confirm-password', [ConfirmablePasswordController::class, 'store']);

    // The escape hatch out of the gate for accounts whose owner never knew a password
    // (OIDC-provisioned, admin-invited). Keyed on the session owner, so the throttle
    // protects that one mailbox and cannot be burned on anyone else's behalf.
    Route::post('confirm-password/set-link', [ConfirmablePasswordController::class, 'sendPasswordLink'])
        ->middleware('throttle:5,10,password-confirm-link')
        ->name('password.confirm.link');

    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])
        ->name('logout');
});
