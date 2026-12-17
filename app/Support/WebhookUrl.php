<?php

namespace App\Support;

/**
 * Display redaction for an outgoing webhook's target URL.
 *
 * Chat hooks (Slack, Mattermost, Teams, …) carry their credential in the path, not in a
 * header: whoever reads `https://chat.example/hooks/T04/B07/x9Lm…` can post into that
 * channel. The admin index and the delivery audit only need to recognise a target, so they
 * show the scheme, the host, the port and the first path segment; everything after it — more
 * segments, a query, a fragment — becomes one marker, and userinfo is dropped outright. The
 * full value reaches the browser only on the webhook's edit page (V66).
 */
final class WebhookUrl
{
    /** What everything after the first path segment is replaced by. */
    public const MARKER = '••••';

    public static function redact(string $url): string
    {
        $parts = parse_url($url);

        // A value without a readable scheme and host could be anything, the credential
        // included, so nothing of it is shown.
        if ($parts === false || ! isset($parts['scheme'], $parts['host'])) {
            return self::MARKER;
        }

        $origin = $parts['scheme'].'://'.$parts['host'].(isset($parts['port']) ? ':'.$parts['port'] : '');

        $path = ltrim($parts['path'] ?? '', '/');
        [$first, $rest] = array_pad(explode('/', $path, 2), 2, '');

        $hidden = $rest !== '' || isset($parts['query']) || isset($parts['fragment']);

        $shown = $first === '' ? $origin : $origin.'/'.$first;

        return $hidden ? $shown.'/'.self::MARKER : $shown;
    }
}
