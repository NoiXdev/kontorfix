<?php

use App\Models\User;

// The settings pages sit behind `password.confirm`; start from a confirmed session.
beforeEach(fn () => $this->withSession(['auth.password_confirmed_at' => time()]));

it('encrypts history over https', function () {
    $response = $this->actingAs(User::factory()->create())->get('https://kontorfix.test/settings/api-keys')->assertOk();

    expect($response->viewData('page'))->toHaveKey('encryptHistory', true);
});

it('encrypts history on plain localhost', function (string $url) {
    $response = $this->actingAs(User::factory()->create())->get($url)->assertOk();

    expect($response->viewData('page'))->toHaveKey('encryptHistory', true);
})->with([
    'localhost' => 'http://localhost/settings/api-keys',
    'loopback v4' => 'http://127.0.0.1/settings/api-keys',
]);

it('does not encrypt history over plain http on another host', function () {
    $response = $this->actingAs(User::factory()->create())->get('http://kontorfix.example/settings/api-keys')->assertOk();

    expect($response->viewData('page')['encryptHistory'] ?? false)->toBeFalse();
});
