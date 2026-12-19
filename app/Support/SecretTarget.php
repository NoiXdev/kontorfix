<?php

namespace App\Support;

use App\Models\MailSetting;
use App\Models\StorageSetting;

/**
 * Decides whether a blank secret field may fall back to the stored secret.
 *
 * The admin forms never receive a stored mail password, Postal key or S3 secret, so an
 * empty field means "keep the stored one". That is only safe while the target stays the
 * one the secret was stored for: otherwise a changed host would let anyone with the form
 * send the stored secret to a server of their choosing (D8, D8b). When the target changes,
 * the secret has to be typed again, on the probe and on save alike.
 *
 * Cosmetic differences (case, surrounding blanks, a trailing slash, an explicit default
 * port) are not a change.
 */
final class SecretTarget
{
    public const MAIL_PASSWORD = 'Bitte das Passwort erneut eingeben, wenn sich der Server ändert.';

    public const POSTAL_KEY = 'Bitte den Schlüssel erneut eingeben, wenn sich der Server ändert.';

    public const STORAGE_SECRET = 'Bitte das Secret erneut eingeben, wenn sich der Endpunkt ändert.';

    /** Ports a URL without an explicit one connects to. */
    private const DEFAULT_PORTS = ['https' => 443, 'http' => 80];

    /**
     * Reduces a URL to `scheme://host:port`, lower-case. Path, query and user info are
     * dropped; the default port of http and https is made explicit.
     */
    public static function url(?string $value): ?string
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        $parts = parse_url($value);

        if ($parts === false || ! isset($parts['scheme'], $parts['host']) || $parts['host'] === '') {
            return null;
        }

        $scheme = strtolower($parts['scheme']);
        $port = $parts['port'] ?? self::DEFAULT_PORTS[$scheme] ?? null;

        return $scheme.'://'.strtolower($parts['host']).($port !== null ? ':'.$port : '');
    }

    /**
     * The field and message to refuse a mail input with, or null when the input may use
     * the stored secret (or brings its own).
     *
     * @param  array<string, mixed>  $input
     * @return array{0: string, 1: string}|null
     */
    public static function mailSecretRefusal(MailSetting $stored, array $input): ?array
    {
        $mailer = self::text($input['mailer'] ?? null);

        if ($mailer === 'smtp') {
            if (filled(self::text($input['smtp_password'] ?? null)) || blank($stored->smtp_password)) {
                return null;
            }

            $changed = strtolower(self::text($input['smtp_host'] ?? null)) !== strtolower(self::text($stored->smtp_host))
                || self::port($input['smtp_port'] ?? null) !== self::port($stored->smtp_port);

            return $changed ? ['smtp_password', self::MAIL_PASSWORD] : null;
        }

        if ($mailer === 'postal') {
            if (filled(self::text($input['postal_key'] ?? null)) || blank($stored->postal_key)) {
                return null;
            }

            // A key left over from an earlier postal setup is not reused by a switch to
            // postal: the mailer is part of the target.
            $changed = $stored->mailer !== 'postal'
                || self::url(self::text($input['postal_domain'] ?? null)) !== self::url($stored->postal_domain);

            return $changed ? ['postal_key', self::POSTAL_KEY] : null;
        }

        // `log` sends nothing anywhere, so it never needs a secret.
        return null;
    }

    /**
     * The field and message to refuse a storage input with, or null when the input may use
     * the stored secret (or brings its own). Bucket and key are not part of the target (D7).
     *
     * @param  array<string, mixed>  $input
     * @return array{0: string, 1: string}|null
     */
    public static function storageSecretRefusal(StorageSetting $stored, array $input): ?array
    {
        if (self::text($input['driver'] ?? null) !== 's3') {
            return null;
        }

        if (filled(self::text($input['secret'] ?? null)) || blank($stored->secret)) {
            return null;
        }

        $changed = self::url(self::text($input['endpoint'] ?? null)) !== self::url($stored->endpoint)
            || strtolower(self::text($input['region'] ?? null)) !== strtolower(self::text($stored->region));

        return $changed ? ['secret', self::STORAGE_SECRET] : null;
    }

    /** A trimmed string of a scalar input; anything else (null, arrays) is empty. */
    private static function text(mixed $value): string
    {
        return is_scalar($value) ? trim((string) $value) : '';
    }

    private static function port(mixed $value): int
    {
        return (int) self::text($value);
    }
}
