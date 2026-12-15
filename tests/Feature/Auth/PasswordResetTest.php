<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_reset_password_link_screen_can_be_rendered(): void
    {
        $this->instanceAlreadySetUp();

        $response = $this->get('/forgot-password');

        $response->assertStatus(200);
    }

    public function test_reset_password_link_can_be_requested(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->post('/forgot-password', ['email' => $user->email]);

        Notification::assertSentTo($user, ResetPassword::class);
    }

    public function test_reset_password_screen_can_be_rendered(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->post('/forgot-password', ['email' => $user->email]);

        Notification::assertSentTo($user, ResetPassword::class, function ($notification) {
            $response = $this->get('/reset-password/'.$notification->token);

            $response->assertStatus(200);

            return true;
        });
    }

    public function test_password_can_be_reset_with_valid_token(): void
    {
        Notification::fake();

        $user = User::factory()->create();

        $this->post('/forgot-password', ['email' => $user->email]);

        Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
            $response = $this->post('/reset-password', [
                'token' => $notification->token,
                'email' => $user->email,
                'password' => 'password',
                'password_confirmation' => 'password',
            ]);

            $response
                ->assertSessionHasNoErrors()
                ->assertRedirect(route('login'));

            return true;
        });
    }

    public function test_forgot_password_page_contract(): void
    {
        $this->instanceAlreadySetUp();

        $this->get('/forgot-password')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('auth/ForgotPassword')
            ->where('status', null));

        $this->withSession(['status' => 'Link verschickt.'])->get('/forgot-password')
            ->assertInertia(fn (AssertableInertia $page) => $page->where('status', 'Link verschickt.'));
    }

    public function test_reset_password_page_contract_carries_token_and_email(): void
    {
        $this->instanceAlreadySetUp();

        $this->get('/reset-password/the-token?email=ada@example.com')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('auth/ResetPassword')
                ->where('token', 'the-token')
                ->where('email', 'ada@example.com'));
    }

    public function test_reset_password_page_contract_email_is_null_without_the_query_string(): void
    {
        $this->instanceAlreadySetUp();

        $this->get('/reset-password/the-token')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('auth/ResetPassword')
            ->where('token', 'the-token')
            ->where('email', null));
    }
}
