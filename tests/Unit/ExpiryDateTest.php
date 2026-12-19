<?php

use App\Support\ExpiryDate;

it('detects a date-only value', function () {
    expect(ExpiryDate::isDateOnly('2027-01-05'))->toBeTrue()
        ->and(ExpiryDate::isDateOnly('2027-01-05T10:00:00Z'))->toBeFalse()
        ->and(ExpiryDate::isDateOnly(''))->toBeFalse()
        ->and(ExpiryDate::isDateOnly(null))->toBeFalse()
        ->and(ExpiryDate::isDateOnly("2027-01-05\n"))->toBeFalse()
        ->and(ExpiryDate::isDateOnly(20270105))->toBeFalse();
});

it('resolves a date-only value to the end of that day', function () {
    expect(ExpiryDate::fromInput('2027-01-05')->format('Y-m-d H:i:s'))->toBe('2027-01-05 23:59:59');
});

it('takes a timestamp as given', function () {
    expect(ExpiryDate::fromInput('2027-01-05T10:00:00Z')->toIso8601String())
        ->toBe('2027-01-05T10:00:00+00:00');
});

it('resolves an empty value to null', function () {
    expect(ExpiryDate::fromInput(''))->toBeNull()
        ->and(ExpiryDate::fromInput(null))->toBeNull();
});

it('names tomorrow as the earliest day', function () {
    $this->travelTo('2026-12-19 23:30:00');
    expect(ExpiryDate::minDay())->toBe('2026-12-20')->and(ExpiryDate::today())->toBe('2026-12-19');

    $this->travelTo('2026-12-20 00:30:00');
    expect(ExpiryDate::minDay())->toBe('2026-12-21');
});
