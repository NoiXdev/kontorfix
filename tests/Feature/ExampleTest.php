<?php

namespace Tests\Feature;

use App\Models\SystemSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_returns_a_successful_response(): void
    {
        $this->instanceAlreadySetUp();

        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_welcome_page_contract_for_guests(): void
    {
        $this->instanceAlreadySetUp();

        $this->get('/')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Welcome')
            ->where('registrationEnabled', false)
            ->where('auth.user', null));
    }

    public function test_welcome_page_offers_registration_only_when_enabled(): void
    {
        $this->instanceAlreadySetUp();
        SystemSetting::current()->update(['registration_enabled' => true]);

        $this->get('/')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Welcome')
            ->where('registrationEnabled', true));
    }

    public function test_logged_in_users_never_see_the_welcome_page(): void
    {
        $this->actingAs($this->instanceAlreadySetUp())->get('/')->assertRedirect(route('dashboard'));
    }
}
