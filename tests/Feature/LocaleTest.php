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

    public function test_the_wizard_validation_messages_use_german_field_names(): void
    {
        $messages = $this->postJson('/setup', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['admin_password', 'registry_slug'])
            ->json('errors');

        foreach ($messages as $field => $list) {
            foreach ($list as $message) {
                // Without an attribute name Laravel prints the key with spaces.
                $this->assertStringNotContainsString(str_replace('_', ' ', $field), $message, "{$field}: {$message}");
            }
        }
    }

    public function test_the_mail_test_validation_messages_use_german_field_names(): void
    {
        $message = $this->postJson('/setup/mail-test', ['mailer' => 'smtp'])
            ->assertStatus(422)
            ->json('errors.recipient.0');

        $this->assertStringContainsString('Empfänger', $message);
        $this->assertStringNotContainsString('recipient', $message);
    }

    public function test_a_json_validation_summary_is_german(): void
    {
        $message = $this->postJson('/setup', [])->assertStatus(422)->json('message');

        $this->assertStringContainsString('weitere Fehler', $message);
        $this->assertStringNotContainsString('more error', $message);
    }

    public function test_the_framework_error_titles_are_german(): void
    {
        foreach (['Too Many Requests', 'Page Expired', 'Server Error', 'Not Found', 'Forbidden', 'Unauthorized', 'Service Unavailable', 'Payment Required'] as $key) {
            $this->assertNotSame($key, __($key), $key);
        }
    }

    public function test_the_reset_link_messages_match_the_approved_copy(): void
    {
        $this->assertSame('Dieser Link ist ungültig oder abgelaufen.', trans('passwords.token'));
        $this->assertSame('Wenn ein Konto zu dieser Adresse existiert, ist der Link unterwegs.', __('A reset link will be sent if the account exists.'));
    }
}
