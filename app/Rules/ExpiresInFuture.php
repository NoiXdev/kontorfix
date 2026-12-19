<?php

namespace App\Rules;

use App\Support\ExpiryDate;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Carbon;

/** A date-only value must be tomorrow or later; a timestamp must lie after now. */
class ExpiresInFuture implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (ExpiryDate::isDateOnly($value)) {
            if ($value < ExpiryDate::minDay()) {
                $fail('Das Ablaufdatum muss frühestens morgen sein.');
            }

            return;
        }

        $parsed = ExpiryDate::fromInput($value);

        if (! $parsed instanceof Carbon || ! $parsed->isFuture()) {
            $fail('Das Ablaufdatum muss in der Zukunft liegen.');
        }
    }
}
