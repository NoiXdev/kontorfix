<?php

namespace App\Rules;

use App\Support\ExpiryDate;
use Carbon\Exceptions\InvalidFormatException;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Carbon;

/** A date-only value must be tomorrow or later; a timestamp must lie after now. */
class ExpiresInFuture implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        // A non-string or unparseable value is the `date` rule's to refuse; this rule must
        // never throw on it, or a malformed field answers 500 instead of 422.
        if (! is_string($value)) {
            return;
        }

        if (ExpiryDate::isDateOnly($value)) {
            if ($value < ExpiryDate::minDay()) {
                $fail('Das Ablaufdatum muss frühestens morgen sein.');
            }

            return;
        }

        try {
            $parsed = ExpiryDate::fromInput($value);
        } catch (InvalidFormatException) {
            return;
        }

        if (! $parsed instanceof Carbon || ! $parsed->isFuture()) {
            $fail('Das Ablaufdatum muss in der Zukunft liegen.');
        }
    }
}
