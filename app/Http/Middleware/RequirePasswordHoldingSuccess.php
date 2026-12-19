<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Contracts\Routing\ResponseFactory;
use Illuminate\Contracts\Routing\UrlGenerator;
use Illuminate\Http\Request;

/**
 * `password.confirm`, except that it does not swallow a success notice on its way out.
 *
 * A write that flashes `success` and redirects to a gated page sends the user through the
 * confirmation screen, and that extra hop would age the flash away unseen. When this
 * middleware is about to redirect, it parks the notice under `kontorfix.heldSuccess`;
 * HandleInertiaRequests shows it on the first page that is not the confirmation screen.
 */
class RequirePasswordHoldingSuccess extends RequirePassword
{
    public const HELD_KEY = 'kontorfix.heldSuccess';

    /**
     * Laravel binds `RequirePassword` itself with `auth.password_timeout`, but that binding
     * does not reach a subclass: without this the window would fall back to three hours.
     */
    public function __construct(ResponseFactory $responseFactory, UrlGenerator $urlGenerator)
    {
        parent::__construct($responseFactory, $urlGenerator, config('auth.password_timeout'));
    }

    /**
     * @param  Request  $request
     * @param  string|null  $redirectToRoute
     * @param  string|int|null  $passwordTimeoutSeconds
     * @return mixed
     */
    public function handle($request, Closure $next, $redirectToRoute = null, $passwordTimeoutSeconds = null)
    {
        if (
            $this->shouldConfirmPassword($request, $passwordTimeoutSeconds)
            && ! $request->expectsJson()
            && is_string($success = $request->session()->get('success'))
        ) {
            $request->session()->put(self::HELD_KEY, $success);
        }

        return parent::handle($request, $next, $redirectToRoute, $passwordTimeoutSeconds);
    }
}
