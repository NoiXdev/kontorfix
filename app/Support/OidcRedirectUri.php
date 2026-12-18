<?php

namespace App\Support;

/**
 * The address an identity provider has to be told to send the browser back to.
 *
 * It is the `oidc.callback` route, nothing else: the console states it so an operator can
 * paste it into the provider's settings, and never assembles the path itself. template()
 * leaves the slug open for a provider that is not saved yet, the way
 * Services\Portal\PortalUrl::template() does for the portal.
 */
final class OidcRedirectUri
{
    /** The placeholder template() leaves the provider slug open as. */
    public const PLACEHOLDER = '{slug}';

    /**
     * A slug-shaped stand-in that template() swaps for the placeholder afterwards.
     *
     * The placeholder cannot be handed to route() directly: UrlGenerator scans the result
     * for unfilled parameters and throws on the one it has just written in.
     */
    private const SENTINEL = 'provider-slug-placeholder';

    /** The absolute callback address for a provider slug. */
    public static function for(string $slug): string
    {
        return route('oidc.callback', $slug);
    }

    /** The same address with the slug left open. */
    public static function template(): string
    {
        return str_replace(self::SENTINEL, self::PLACEHOLDER, self::for(self::SENTINEL));
    }
}
