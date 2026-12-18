<?php

use App\Services\Auth\TwoFactorAuthenticator;

it('generates a secret, verifies its current code and rejects a wrong one', function () {
    $svc = app(TwoFactorAuthenticator::class);
    $secret = $svc->generateSecret();

    expect($secret)->not->toBeEmpty();

    $current = $svc->currentCode($secret);
    expect($svc->verify($secret, $current))->toBeTrue();
    expect($svc->verify($secret, '000000'))->toBeFalse();
});

it('builds the otpauth uri', function () {
    $svc = app(TwoFactorAuthenticator::class);
    $secret = $svc->generateSecret();

    $uri = $svc->otpauthUrl('Kontorfix', 'user@example.test', $secret);

    expect($uri)->toStartWith('otpauth://totp/Kontorfix:user%40example.test?secret=')
        ->toContain($secret)
        ->toContain('issuer=Kontorfix');
});

it('generates eight unique recovery codes', function () {
    $codes = app(TwoFactorAuthenticator::class)->generateRecoveryCodes();
    expect($codes)->toHaveCount(8);
    expect(array_unique($codes))->toHaveCount(8);
});
