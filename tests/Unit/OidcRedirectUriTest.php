<?php

use App\Support\OidcRedirectUri;

it('builds the absolute callback address for a slug', function () {
    $uri = OidcRedirectUri::for('keycloak');

    expect($uri)->toStartWith(config('app.url'))
        ->and($uri)->toEndWith('/auth/oidc/keycloak/callback');
});

it('leaves the slug open in the template', function () {
    expect(OidcRedirectUri::template())->toEndWith('/auth/oidc/{slug}/callback');
});
