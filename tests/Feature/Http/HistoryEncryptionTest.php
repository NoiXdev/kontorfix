<?php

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
]);

it('does not encrypt history over plain http on another host', function () {
    $response = $this->actingAs(User::factory()->create())->get('http://kontorfix.example/settings/api-keys')->assertOk();

    expect($response->viewData('page')['encryptHistory'] ?? false)->toBeFalse();
});

it('encrypts history on every page that flashes a secret', function (string $page) {
    $operator = Organization::factory()->create(['is_operator' => true]);
    $admin = User::factory()->create(['organization_id' => $operator->id, 'role' => 'admin']);
    $org = Organization::factory()->create(['slug' => 'acme']);
    $group = Group::factory()->for($org)->create();
    $member = User::factory()->for($org)->create(['role' => 'member']);

    [$user, $url] = match ($page) {
        'admin tokens' => [$admin, '/admin/tokens'],
        'admin robots' => [$admin, '/admin/robots'],
        'admin webhooks' => [$admin, '/admin/webhooks'],
        'admin group' => [$admin, "/admin/groups/{$group->id}"],
        'portal registry' => [$member, "/c/acme/registries/{$group->id}"],
        default => [$member, '/c/acme/setup'],
    };

    $response = $this->actingAs($user)->get('https://kontorfix.test'.$url)->assertOk();

    expect($response->viewData('page'))->toHaveKey('encryptHistory', true);
})->with(['admin tokens', 'admin robots', 'admin webhooks', 'admin group', 'portal registry', 'portal setup']);
