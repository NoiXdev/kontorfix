<?php

namespace Tests\Feature\Auth;

use App\Models\OidcProvider;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered(): void
    {
        $this->instanceAlreadySetUp();

        $response = $this->get('/login');

        $response->assertStatus(200);
    }

    public function test_users_can_authenticate_using_the_login_screen(): void
    {
        $user = User::factory()->create();

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_users_can_not_authenticate_with_invalid_password(): void
    {
        $user = User::factory()->create();

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post('/logout');

        $this->assertGuest();
        $response->assertRedirect('/');
    }

    public function test_login_page_contract_without_oidc_providers(): void
    {
        $this->instanceAlreadySetUp();

        $this->get('/login')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('auth/Login')
            ->where('canResetPassword', true)
            ->where('status', null)
            ->where('oidcProviders', [])
            ->where('registrationEnabled', false));
    }

    public function test_login_page_contract_lists_only_enabled_oidc_providers_by_name(): void
    {
        $this->instanceAlreadySetUp();
        OidcProvider::factory()->create(['name' => 'Zitadel', 'slug' => 'zitadel', 'enabled' => true]);
        OidcProvider::factory()->create(['name' => 'Authentik', 'slug' => 'authentik', 'enabled' => true]);
        OidcProvider::factory()->create(['name' => 'Disabled', 'slug' => 'disabled', 'enabled' => false]);

        $this->get('/login')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('auth/Login')
            ->where('oidcProviders', [
                ['slug' => 'authentik', 'name' => 'Authentik'],
                ['slug' => 'zitadel', 'name' => 'Zitadel'],
            ]));
    }

    public function test_login_page_contract_carries_the_status_flash_and_the_registration_flag(): void
    {
        $this->instanceAlreadySetUp();
        SystemSetting::current()->update(['registration_enabled' => true]);

        $this->withSession(['status' => 'Ihr Passwort wurde zurückgesetzt.'])->get('/login')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('auth/Login')
                ->where('status', 'Ihr Passwort wurde zurückgesetzt.')
                ->where('registrationEnabled', true));
    }
}
