<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * A date-only expiry (`YYYY-MM-DD`) means the END of that day in the app timezone, so a
 * token "valid until 20.12." lives through the 20th instead of dying at its first second.
 * Anything else (a full ISO 8601 timestamp) is taken as given.
 */
final class ExpiryDate
{
    public static function isDateOnly(mixed $value): bool
    {
        return is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}\z/', $value) === 1;
    }

    public static function fromInput(mixed $value): ?Carbon
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (self::isDateOnly($value)) {
            return Carbon::createFromFormat('!Y-m-d', $value, config('app.timezone'))->endOfDay();
        }

        return Carbon::parse($value);
    }

    /** Tomorrow, the earliest day a date-only expiry may name. */
    public static function minDay(): string
    {
        return now(config('app.timezone'))->addDay()->toDateString();
    }

    public static function today(): string
    {
        return now(config('app.timezone'))->toDateString();
    }
}
