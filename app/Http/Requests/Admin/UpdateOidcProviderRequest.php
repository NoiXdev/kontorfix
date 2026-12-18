<?php

namespace App\Http\Requests\Admin;

use App\Models\OidcProvider;
use Illuminate\Validation\Rule;

class UpdateOidcProviderRequest extends StoreOidcProviderRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        /** @var OidcProvider $provider */
        $provider = $this->route('provider');

        return array_merge(parent::rules(), [
            'slug' => ['required', 'string', 'regex:/^[a-z0-9-]+$/', Rule::unique('oidc_providers', 'slug')->ignore($provider)],
            // Blank keeps the stored secret; rotating stays possible here as well.
            'client_secret' => ['nullable', 'string', 'max:500'],
        ]);
    }
}
