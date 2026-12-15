<?php

namespace Tests\Feature;

use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LocaleTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_default_locale_is_german(): void
    {
        $this->assertSame('de', config('app.locale'));
    }

    public function test_a_failed_login_answers_in_german(): void
    {
        $this->instanceAlreadySetUp();
        $user = User::factory()->create();

        $this->post('/login', ['email' => $user->email, 'password' => 'wrong-password'])
            ->assertSessionHasErrors(['email' => trans('auth.failed')]);

        $this->assertSame('Diese Zugangsdaten sind uns nicht bekannt.', trans('auth.failed'));
    }

    public function test_a_required_field_error_is_german(): void
    {
        $this->instanceAlreadySetUp();
        SystemSetting::current()->update(['registration_enabled' => true]);

        $response = $this->post('/register', []);

        $response->assertSessionHasErrors('name');
        $this->assertStringContainsString(
            'muss ausgefüllt werden',
            session('errors')->first('name'),
        );
    }
}
