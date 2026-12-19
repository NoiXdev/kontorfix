<?php

namespace App\Services\Mail;

use App\Models\MailSetting;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Throwable;

class MailManager
{
    /** Whether the persisted settings have already been applied in this container. */
    private bool $applied = false;

    /**
     * Puts the operator's stored mail configuration in front of the one from .env.
     *
     * Runs on the first resolution of Laravel's mail manager rather than at boot (see
     * App\Providers\MailServiceProvider) and at most once per container, so that
     * sendTest() can install a probe configuration without this overwriting it.
     *
     * A missing table is not an error: until the first `migrate` there is nothing to
     * read, and the .env configuration has to stay in effect.
     */
    public function applyPersisted(): void
    {
        if ($this->applied) {
            return;
        }

        // Set before the first query: sending from inside this callback would otherwise
        // re-enter it, because the mail manager is not cached yet.
        $this->applied = true;

        try {
            if (! Schema::hasTable('mail_settings')) {
                return;
            }
        } catch (Throwable) {
            return;
        }

        $this->apply();
    }

    public function current(): MailSetting
    {
        return MailSetting::current();
    }

    /**
     * Builds the config overrides for a (possibly unsaved) setting. Returning a flat
     * config array — instead of writing straight to config() — is what lets the admin
     * UI test a planned configuration before persisting it.
     *
     * @return array<string,mixed>
     */
    public function configFor(MailSetting $s): array
    {
        $config = [];

        // Same rule as the sender below: a blank mailer must not override the
        // .env-configured default. Passing the blank through would put null into
        // `mail.default`, and Laravel resolves every mailer through that key — so a
        // single empty column takes down all mail with a TypeError from deep inside
        // the framework, naming neither this setting nor a way to fix it.
        if (filled($s->mailer)) {
            $config['mail.default'] = $s->mailer;
        }

        // Leave the .env-configured sender in place when the setting is blank,
        // otherwise Symfony rejects the message for lack of a From address.
        if (filled($s->from_address)) {
            $config['mail.from.address'] = $s->from_address;
        }

        if (filled($s->from_name)) {
            $config['mail.from.name'] = $s->from_name;
        }

        if ($s->mailer === 'smtp') {
            $config['mail.mailers.smtp.host'] = $s->smtp_host;
            $config['mail.mailers.smtp.port'] = $s->smtp_port;
            $config['mail.mailers.smtp.username'] = $s->smtp_username ?: null;
            $config['mail.mailers.smtp.password'] = $s->smtp_password ?: null;
            // Laravel derives TLS from the scheme: 'smtps' forces implicit TLS, null lets the
            // transport negotiate STARTTLS when the server offers it. 'tls' goes further:
            // Laravel hands this whole array to Symfony's DSN as options, and the factory
            // reads `require_tls` into EsmtpTransport::setRequireTls(), so the transport
            // throws instead of sending in clear when the server does not offer STARTTLS.
            $config['mail.mailers.smtp.scheme'] = $s->smtp_encryption === 'ssl' ? 'smtps' : null;
            $config['mail.mailers.smtp.require_tls'] = $s->smtp_encryption === 'tls';
        }

        if ($s->mailer === 'postal') {
            $config['postal.domain'] = $s->postal_domain;
            $config['postal.key'] = $s->postal_key;
        }

        return $config;
    }

    /** Applies the persisted settings to the running app. */
    public function apply(): void
    {
        config($this->configFor($this->current()));
    }

    /**
     * Whether the active transport can actually put a message in front of a recipient.
     *
     * `log` is the setup wizard's default ("kein Versand — später konfigurierbar") and
     * `array`/`null` are test and disabled transports: they all accept a message and
     * throw nothing while nobody ever receives it. Any flow that would take something
     * away from a user until they act on a mail has to know the difference, or it locks
     * the user out of a door that has no key.
     */
    public function canDeliver(): bool
    {
        // Read straight from the setting rather than from the running config. The check
        // happens before anything is sent, so the persisted settings may not have been
        // applied yet (they are applied when Laravel's mail manager is first resolved);
        // applying them here instead would make a question mutate the configuration and
        // overwrite a transport the caller deliberately selected.
        //
        // `first()`, not `current()`: an instance that has never opened the mail settings
        // has no row, and answering "can we deliver?" must not create one. A blank or
        // absent setting means the .env-configured transport is in effect — the same
        // fallback configFor() applies.
        $persisted = MailSetting::query()->first()?->mailer;

        $mailer = filled($persisted) ? (string) $persisted : (string) config('mail.default');

        return ! in_array($mailer, ['log', 'array', 'null', ''], true);
    }

    /**
     * Builds an unsaved setting from validated input so a configuration can be probed
     * before it is persisted. Blank secret fields fall back to the stored values, which
     * is what lets the admin form re-test without retyping the password. The request's
     * after() hook (SecretTarget) has already refused a blank secret for a changed server,
     * so a stored secret only ever reaches the target it was stored for.
     *
     * @param  array<string,mixed>  $data
     */
    public function fromInput(array $data): MailSetting
    {
        $current = $this->current();

        $setting = new MailSetting;
        $setting->fill(collect($data)->except(['smtp_password', 'postal_key', 'recipient'])->all());

        $setting->smtp_password = filled($data['smtp_password'] ?? null)
            ? (string) $data['smtp_password']
            : $current->smtp_password;

        $setting->postal_key = filled($data['postal_key'] ?? null)
            ? (string) $data['postal_key']
            : $current->postal_key;

        return $setting;
    }

    /**
     * Sends a probe mail through an arbitrary setting, restoring the persisted
     * config afterwards so a failed test cannot leak into subsequent requests.
     *
     * @return array{ok:bool,message:string}
     */
    public function sendTest(MailSetting $setting, string $recipient): array
    {
        // Claim the one-shot application first: Mail::forgetMailers() below resolves the
        // mail manager, which would otherwise apply the persisted settings on top of the
        // probe configuration.
        $this->applyPersisted();

        try {
            config($this->configFor($setting));
            // The mailer is resolved once per manager instance and caches the
            // transport, so it has to be rebuilt for the probe config to take effect.
            Mail::forgetMailers();

            Mail::raw(
                'Testnachricht von Kontorfix. Wenn sie angekommen ist, funktioniert der Mailversand.',
                fn ($message) => $message->to($recipient)->subject('Kontorfix — Testmail'),
            );

            return ['ok' => true, 'message' => "Testmail an {$recipient} versendet."];
        } catch (Throwable $e) {
            return ['ok' => false, 'message' => $e->getMessage()];
        } finally {
            $this->apply();
            Mail::forgetMailers();
        }
    }
}
