<?php

// "Confirm first": the client learns how long its confirmation still lasts, the confirmation
// screen can hand the user back to a safe same-origin page, and a success notice survives the
// detour through the confirmation screen instead of being eaten by it.

use App\Enums\ApiKeyPermission;
use App\Enums\UserRole;
use App\Http\Middleware\RequirePasswordHoldingSuccess;
use App\Models\ApiKey;
use App\Models\User;
use App\Support\ConfirmReturn;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->user = User::factory()->create();
});

it('shares the seconds left on the confirmation', function () {
    $this->actingAs($this->user)
        ->withSession(['auth.password_confirmed_at' => time() - 100])
        ->get(route('password.confirm'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.confirmSecondsLeft', fn ($left) => abs($left - 800) <= 1));

    $this->flushSession();

    $this->actingAs($this->user)
        ->get(route('password.confirm'))
        ->assertInertia(fn (Assert $page) => $page->where('auth.confirmSecondsLeft', 0));
});

it('reads the frozen clock, not the system one', function () {
    $this->travelTo('2026-12-19 12:00:00');

    $this->actingAs($this->user)
        ->withSession(['auth.password_confirmed_at' => now()->timestamp - 100])
        ->get(route('password.confirm'))
        ->assertInertia(fn (Assert $page) => $page->where('auth.confirmSecondsLeft', 800));
});

it('caps a confirmation stamped in the future at the timeout', function () {
    $this->travelTo('2026-12-19 12:00:00');

    $this->actingAs($this->user)
        ->withSession(['auth.password_confirmed_at' => now()->timestamp + 3600])
        ->get(route('password.confirm'))
        ->assertInertia(fn (Assert $page) => $page->where('auth.confirmSecondsLeft', (int) config('auth.password_timeout')));
});

it('returns to the given page after confirming', function () {
    $this->actingAs($this->user)
        ->get(route('password.confirm', ['return' => '/settings/api-keys?sort=name']))
        ->assertOk();

    $this->post('/confirm-password', ['password' => 'password'])
        ->assertRedirect(url('/settings/api-keys?sort=name'));
});

it('returns there after a passkey confirmation too', function () {
    $this->actingAs($this->user)
        ->get(route('password.confirm', ['return' => '/settings/api-keys?sort=name']))
        ->assertOk();

    expect(session('url.intended'))->toBe(url('/settings/api-keys?sort=name'));
});

it('refuses a foreign return', function (string $return) {
    $this->actingAs($this->user)
        ->get(route('password.confirm', ['return' => $return]))
        ->assertOk();

    expect(session('url.intended'))->toBeNull();

    $this->post('/confirm-password', ['password' => 'password'])
        ->assertRedirect(route('dashboard'));
})->with([
    'protocol-relative' => '//evil.example',
    'backslash' => '/\\evil.example',
    'absolute' => 'https://evil.example/x',
    'javascript' => 'javascript:alert(1)',
    'too long' => fn () => '/'.str_repeat('a', 3000),
]);

it('keeps the open-create flag through the confirmation', function () {
    // G9-9: RegistrySetup sends a stale opener here with `create=1` on the return, beside the
    // page's own query keys. The flag is an ordinary query key; ConfirmReturn is not loosened.
    $this->actingAs($this->user)
        ->get(route('password.confirm', ['return' => '/admin/groups/5?tab=tokens&create=1']))
        ->assertOk();

    expect(session('url.intended'))->toBe(url('/admin/groups/5?tab=tokens&create=1'));
    expect(ConfirmReturn::isSafe('/c/acme/setup?create=1'))->toBeTrue();
});

it('keeps an existing intended url when the return is refused', function () {
    $this->actingAs($this->user)
        ->withSession(['url.intended' => url('/settings/tokens')])
        ->get(route('password.confirm', ['return' => '//evil.example']))
        ->assertOk();

    expect(session('url.intended'))->toBe(url('/settings/tokens'));
});

it('judges return values by the documented rules', function (mixed $value, bool $safe) {
    expect(ConfirmReturn::isSafe($value))->toBe($safe);
})->with([
    'path' => ['/settings/api-keys', true],
    'path with query' => ['/a?b=c:d', true],
    'colon after the query starts' => ['/a#x:y', true],
    'colon in the path' => ['/a:b', true],
    'null' => [null, false],
    'array' => [['/a'], false],
    'empty' => ['', false],
    'relative' => ['settings', false],
    'control character' => ["/a\nb", false],
    'backslash inside' => ['/a\\b', false],
]);

it('keeps the revoke notice across the confirmation detour', function () {
    [$key] = ApiKey::issue($this->user, 'deploy', ApiKeyPermission::Read);

    $this->actingAs($this->user)
        ->withSession(['auth.password_confirmed_at' => 0])
        ->delete(route('api-keys.destroy', $key))
        ->assertSessionHas('success', 'API-Key widerrufen.');

    $this->get('/settings/api-keys')->assertRedirect(route('password.confirm'));

    $this->get(route('password.confirm'))
        ->assertInertia(fn (Assert $page) => $page->where('flash.success', null));

    $this->post('/confirm-password', ['password' => 'password'])
        ->assertRedirect(url('/settings/api-keys'));

    $this->get('/settings/api-keys')
        ->assertInertia(fn (Assert $page) => $page->where('flash.success', 'API-Key widerrufen.'));
});

it('shows a held notice once', function () {
    $this->actingAs($this->user)
        ->withSession(['kontorfix.heldSuccess' => 'API-Key widerrufen.'])
        ->get('/settings/profile')
        ->assertInertia(fn (Assert $page) => $page->where('flash.success', 'API-Key widerrufen.'));

    $this->get('/settings/profile')
        ->assertInertia(fn (Assert $page) => $page->where('flash.success', null));
});

it('drops a held notice when a fresh one arrives', function () {
    $this->actingAs($this->user)
        ->withSession([RequirePasswordHoldingSuccess::HELD_KEY => 'API-Key widerrufen.'])
        ->patch('/settings/profile', ['name' => 'Neuer Name', 'email' => $this->user->email])
        ->assertSessionHas('success', 'Profil gespeichert.');

    $this->get('/settings/profile')
        ->assertInertia(fn (Assert $page) => $page->where('flash.success', 'Profil gespeichert.'));

    $this->get('/settings/profile')
        ->assertInertia(fn (Assert $page) => $page->where('flash.success', null));
});

it('gates the console create page', function () {
    $admin = User::factory()->operator()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)
        ->withSession(['auth.password_confirmed_at' => 0])
        ->get(route('admin.tokens.create'))
        ->assertRedirect(route('password.confirm'));

    $this->actingAs($admin)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->get(route('admin.tokens.create'))
        ->assertOk();
});
