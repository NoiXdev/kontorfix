<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreOidcProviderRequest;
use App\Http\Requests\Admin\UpdateOidcProviderRequest;
use App\Models\OidcProvider;
use App\Models\Organization;
use App\Services\Auth\Oidc\OidcDiscovery;
use App\Support\OidcRedirectUri;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

class OidcProviderController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/oidc/Index', [
            'providers' => OidcProvider::withCount('identities')->latest()->get()
                ->map(fn (OidcProvider $p) => [
                    'id' => $p->id,
                    'name' => $p->name,
                    'slug' => $p->slug,
                    'issuer' => $p->issuer,
                    'enabled' => $p->enabled,
                    'allow_registration' => $p->allow_registration,
                    'trusts_email_claim' => $p->trusts_email_claim,
                    'has_secret' => $p->hasSecret(),
                    'default_role' => $p->default_role,
                    'default_organization_id' => $p->default_organization_id,
                    'redirect_uri' => OidcRedirectUri::for($p->slug),
                    'identities_count' => $p->identities_count,
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/oidc/Create', [
            'organizations' => Organization::orderBy('name')->get(['id', 'name']),
            'redirectUriTemplate' => OidcRedirectUri::template(),
        ]);
    }

    public function edit(OidcProvider $provider): Response
    {
        return Inertia::render('admin/oidc/Edit', [
            // Never the client secret: the page only learns whether one is stored.
            'provider' => [
                'id' => $provider->id,
                'name' => $provider->name,
                'slug' => $provider->slug,
                'client_id' => $provider->client_id,
                'issuer' => $provider->issuer,
                'authorization_endpoint' => $provider->authorization_endpoint,
                'token_endpoint' => $provider->token_endpoint,
                'userinfo_endpoint' => $provider->userinfo_endpoint,
                'jwks_uri' => $provider->jwks_uri,
                'scopes' => $provider->scopes,
                'enabled' => $provider->enabled,
                'allow_registration' => $provider->allow_registration,
                'trusts_email_claim' => $provider->trusts_email_claim,
                'default_organization_id' => $provider->default_organization_id,
                'default_role' => $provider->default_role,
                'has_secret' => $provider->hasSecret(),
            ],
            'organizations' => Organization::orderBy('name')->get(['id', 'name']),
            'redirectUriTemplate' => OidcRedirectUri::template(),
        ]);
    }

    public function update(UpdateOidcProviderRequest $request, OidcProvider $provider): RedirectResponse
    {
        $data = $request->validated();
        $data['enabled'] = $request->boolean('enabled');
        $data['allow_registration'] = $request->boolean('allow_registration');
        $data['trusts_email_claim'] = $request->boolean('trusts_email_claim');

        // Blank means "leave as is" (V70): the stored secret is never echoed to the page,
        // so the form cannot send it back.
        if (blank($data['client_secret'] ?? null)) {
            unset($data['client_secret']);
        }

        $provider->update($data);

        return back()->with('success', 'OIDC-Provider aktualisiert.');
    }

    public function store(StoreOidcProviderRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['enabled'] = $request->boolean('enabled');
        $data['allow_registration'] = $request->boolean('allow_registration');
        $data['trusts_email_claim'] = $request->boolean('trusts_email_claim');

        OidcProvider::create($data);

        // Explicitly to the index, not back(): the form now lives on its own
        // `admin/oidc/create` page, and back() would return there — to a freshly emptied
        // form that renders no `flash.success`. The index shows the new row and the flash.
        return redirect()->route('admin.oidc.index')->with('success', 'OIDC-Provider erstellt.');
    }

    public function destroy(OidcProvider $provider): RedirectResponse
    {
        $provider->delete();

        return back()->with('success', 'OIDC-Provider gelöscht.');
    }

    /**
     * Single-purpose toggle for `trusts_email_claim` (see OidcUserResolver): the only way,
     * short of hand-written SQL, to turn the flag off on a provider that predates it — the
     * migration backfilled every existing row to `true`. Deliberately narrow: it is
     * a single flag with its own consequence for account linking, so it keeps its own route
     * beside the full edit ({@see update()}).
     */
    public function trust(Request $request, OidcProvider $provider): RedirectResponse
    {
        $validated = $request->validate([
            'trusts_email_claim' => ['required', 'boolean'],
        ]);

        $provider->update(['trusts_email_claim' => $validated['trusts_email_claim']]);

        return back()->with('success', $provider->trusts_email_claim
            ? 'Provider als vertrauenswürdig für E-Mail-Zusicherungen markiert.'
            : 'Provider als nicht vertrauenswürdig für E-Mail-Zusicherungen markiert.');
    }

    /**
     * Rotates the client secret in place.
     *
     * The edit page keeps an optional secret field („leer lassen = unverändert“, V70 ruling),
     * but rotation stays its own act: it is the one change that is not a configuration edit.
     * A leaked secret has to be replaced without touching anything else, and without the
     * cascade a delete-and-recreate would cost: every OidcIdentity linked to the provider.
     */
    public function rotateSecret(Request $request, OidcProvider $provider): RedirectResponse
    {
        $validated = $request->validate([
            // `required` rather than `nullable`: an empty value would leave the provider
            // present but unable to authenticate, which looks like a working configuration
            // and fails only at the next login.
            'client_secret' => ['required', 'string', 'max:500'],
        ]);

        $provider->update(['client_secret' => $validated['client_secret']]);

        return back()->with('success', 'Client-Secret rotiert. Bestehende SSO-Verknüpfungen bleiben erhalten.');
    }

    public function discover(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'issuer' => ['required', 'url'],
        ]);

        try {
            $endpoints = app(OidcDiscovery::class)->discover($validated['issuer']);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json($endpoints);
    }
}
