<?php

namespace App\Support;

use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Encrypts the Inertia history only where the browser can do it.
 *
 * Inertia's client needs `crypto.subtle` to create a history key, and the browser only
 * exposes it in a secure context. Without it the encrypt path throws inside a promise that
 * never settles, so the page never swaps in. The server therefore mirrors the browser's rule.
 */
final class HistoryEncryption
{
    public static function applyFor(Request $request): void
    {
        if (self::isSecureContext($request)) {
            Inertia::encryptHistory();
        }
    }

    /**
     * True for HTTPS (also behind a trusted proxy) and for the hosts browsers treat as
     * potentially trustworthy: localhost, the loopback addresses and `*.localhost`.
     */
    public static function isSecureContext(Request $request): bool
    {
        if ($request->secure()) {
            return true;
        }

        $host = strtolower(trim($request->getHost(), '[]'));

        return in_array($host, ['localhost', '127.0.0.1', '::1'], true)
            || str_ends_with($host, '.localhost');
    }
}
