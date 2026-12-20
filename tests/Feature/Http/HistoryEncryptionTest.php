<?php

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Organization;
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
    'loopback v6' => 'http://[::1]/settings/api-keys',
    'localhost subdomain' => 'http://foo.localhost/settings/api-keys',
]);

it('does not encrypt history over plain http on another host', function (string $url) {
    $response = $this->actingAs(User::factory()->create())->get($url)->assertOk();

    expect($response->viewData('page')['encryptHistory'] ?? false)->toBeFalse();
})->with([
    'another host' => 'http://kontorfix.example/settings/api-keys',
    // Ends in "localhost" but is not a `.localhost` name.
    'lookalike' => 'http://evil-localhost.com/settings/api-keys',
]);

it('encrypts history on every page that flashes a secret', function (string $page) {
    $operator = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $operator->id, 'role' => UserRole::Admin]);
    $org = Organization::factory()->create(['slug' => 'acme']);
    $group = Group::factory()->for($org)->create();
    $member = User::factory()->for($org)->create(['role' => UserRole::Member]);

    // No fallback: a page missing from here fails with an undefined key instead of testing a default.
    $targets = [
        'admin tokens' => [$admin, '/admin/tokens'],
        'admin robots' => [$admin, '/admin/robots'],
        'admin webhooks' => [$admin, '/admin/webhooks'],
        'admin group' => [$admin, "/admin/groups/{$group->id}"],
        'portal registry' => [$member, "/c/acme/registries/{$group->id}"],
        'portal setup' => [$member, '/c/acme/setup'],
    ];

    [$user, $url] = $targets[$page];

    $response = $this->actingAs($user)->get('https://kontorfix.test'.$url)->assertOk();

    expect($response->viewData('page'))->toHaveKey('encryptHistory', true);
})->with(['admin tokens', 'admin robots', 'admin webhooks', 'admin group', 'portal registry', 'portal setup']);
