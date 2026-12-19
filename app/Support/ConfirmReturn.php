<?php

namespace App\Support;

/**
 * Decides whether a `return` value may become the post-confirmation destination.
 *
 * The value arrives in a query string, so it is attacker-controlled: a link to the
 * confirmation screen must never be able to bounce a user to another origin once they have
 * proved the password. Only a plain same-origin path (with optional query and fragment) is
 * accepted; anything else is ignored by the caller.
 */
final class ConfirmReturn
{
    public const MAX_LENGTH = 2048;

    public static function isSafe(mixed $value): bool
    {
        if (! is_string($value) || $value === '' || strlen($value) > self::MAX_LENGTH) {
            return false;
        }

        if (! str_starts_with($value, '/') || str_starts_with($value, '//') || str_starts_with($value, '/\\')) {
            return false;
        }

        if (str_contains($value, '\\') || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            return false;
        }

        // A colon before the first `/`, `?` or `#` would make the value read as a scheme.
        $head = substr($value, 0, strcspn($value, '/?#'));

        if (str_contains($head, ':')) {
            return false;
        }

        $parts = parse_url($value);

        return $parts !== false && ! isset($parts['scheme']) && ! isset($parts['host']);
    }
}
