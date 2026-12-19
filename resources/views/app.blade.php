<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" data-brix-theme="kontorfix">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title data-inertia>{{ config('app.name', 'Laravel') }}</title>

        <link rel="icon" href="/favicon.svg" type="image/svg+xml">

        {{-- The two inline scripts in the layout. Both need the CSP nonce, otherwise enforcing
             the policy (SECURITY_CSP=enforce) blocks them. The first applies the stored
             appearance before first paint (no light flash for dark users); the second, Ziggy's
             routes, blanks the whole SPA without it. --}}
        @include('partials.appearance-boot')
        @routes(nonce: \Illuminate\Support\Facades\Vite::cspNonce())
        @vite(['resources/js/app.ts'])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
