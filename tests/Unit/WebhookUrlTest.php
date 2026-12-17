<?php

use App\Support\WebhookUrl;

it('redacts an outgoing webhook url down to its first path segment', function (string $url, string $expected) {
    expect(WebhookUrl::redact($url))->toBe($expected);
})->with([
    'chat token path' => ['https://chat.kadenz.example/hooks/T04QK2B/B07ZP1R/x9Lm2Qv8sKd3', 'https://chat.kadenz.example/hooks/••••'],
    'single segment' => ['https://alt.example/hook', 'https://alt.example/hook'],
    'query after the segment' => ['https://ci.acme.example/kontorfix/abc?token=x', 'https://ci.acme.example/kontorfix/••••'],
    'query without a path' => ['https://hooks.example.com?key=abc', 'https://hooks.example.com/••••'],
    'userinfo' => ['https://user:pw@h.example/a', 'https://h.example/a'],
    'port and two segments' => ['http://h.example:8080/a/b', 'http://h.example:8080/a/••••'],
]);

it('answers only the marker for a value parse_url cannot read', function () {
    expect(WebhookUrl::redact('http:///nope'))->toBe(WebhookUrl::MARKER)
        ->and(WebhookUrl::redact('not a url'))->toBe(WebhookUrl::MARKER);
});
