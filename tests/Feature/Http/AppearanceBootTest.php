<?php

// G1-10: the stored appearance is applied by an inline script in <head>, before the bundle
// and before first paint, so a dark-mode user sees no light flash on load.

function appearanceBootScriptOf(string $html, string $openTag): string
{
    $start = strpos($html, $openTag);
    expect($start)->not->toBeFalse("{$openTag} is missing from the layout");

    $end = strpos($html, '</script>', (int) $start);

    return substr($html, (int) $start, (int) $end - (int) $start);
}

it('boots the appearance inline with the csp nonce', function () {
    config(['security.csp' => 'enforce']);
    $this->instanceAlreadySetUp();

    $res = $this->get('/login')->assertOk();

    preg_match("/'nonce-([A-Za-z0-9+\/=]+)'/", (string) $res->headers->get('Content-Security-Policy'), $m);
    expect($m)->toHaveKey(1);

    $html = (string) $res->getContent();
    $openTag = '<script nonce="'.$m[1].'">';
    expect(appearanceBootScriptOf($html, $openTag))->toContain('kontorfix.mode');

    // Blade consumed the directives instead of printing them.
    expect($html)->not->toContain('@verbatim')->not->toContain('@endverbatim');

    // It runs before the bundle does.
    $module = strpos($html, '<script type="module"');
    expect($module)->not->toBeFalse();
    expect(strpos($html, $openTag))->toBeLessThan($module);
});

it('boots without a nonce when csp is off', function () {
    config(['security.csp' => 'off']);
    $this->instanceAlreadySetUp();

    $html = (string) $this->get('/login')->assertOk()->getContent();

    expect(appearanceBootScriptOf($html, '<script nonce="">'))->toContain('kontorfix.mode');
});
