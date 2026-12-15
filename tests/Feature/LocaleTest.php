<?php

namespace Tests\Feature;

use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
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

    public function test_the_reset_password_mail_is_german(): void
    {
        $user = User::factory()->create();

        $mail = (new ResetPassword('token'))->toMail($user);

        $this->assertSame('Passwort zurücksetzen', $mail->subject);
        $this->assertContains(
            'Wenn Sie das Zurücksetzen nicht angefordert haben, ist nichts weiter zu tun.',
            $mail->outroLines,
        );
        $this->assertStringContainsString('Minuten ab', $mail->outroLines[0]);
        $this->assertSame('Passwort zurücksetzen', $mail->actionText);
    }

    public function test_the_mail_layout_is_german(): void
    {
        $user = User::factory()->create();

        $html = (string) (new ResetPassword('token'))->toMail($user)->render();

        $this->assertStringContainsString('Guten Tag!', $html);
        $this->assertStringContainsString('Mit freundlichen Grüßen', $html);
        $this->assertStringContainsString('Alle Rechte vorbehalten.', $html);
        $this->assertStringContainsString('Falls die Schaltfläche', $html);
        $this->assertStringNotContainsString('Regards', $html);
    }
}
