<?php

namespace App\Http\Requests\Admin;

/**
 * The admin console's webhook form: the shared rules of {@see StoreWebhookRequest}, plus the
 * console's own German messages. Kept apart because `/api/v1/webhooks` validates with the
 * shared request, and the API's validation text does not change with the console's copy.
 */
class StoreAdminWebhookRequest extends StoreWebhookRequest
{
    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'events.required' => 'Wählen Sie mindestens ein Event.',
            'events.min' => 'Wählen Sie mindestens ein Event.',
        ];
    }
}
