<?php

namespace App\Http\Requests\Admin;

/**
 * The edit form of an outgoing webhook: the store rules, minus the organization (a webhook
 * never changes owner), with a write-only secret. A blank secret keeps the stored one,
 * `remove_secret` clears it, and sending both is refused rather than resolved either way
 * (V69): the operator meant one of the two, and guessing which would sign or stop signing
 * deliveries behind their back.
 */
class UpdateWebhookRequest extends StoreAdminWebhookRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $rules = parent::rules();
        unset($rules['organization_id']);

        $rules['secret'] = ['nullable', 'string', 'max:500', 'prohibited_if_accepted:remove_secret'];
        $rules['remove_secret'] = ['sometimes', 'boolean'];
        $rules['enabled'] = ['sometimes', 'boolean'];

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return parent::messages() + [
            'secret.prohibited_if_accepted' => 'Ein neues Secret und „Gespeichertes Secret entfernen“ schließen sich aus.',
        ];
    }
}
