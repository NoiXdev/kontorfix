<?php

use App\Enums\ApiKeyPermission;
use App\Enums\UserRole;
use App\Enums\WebhookEvent;
use App\Events\WebhookDeliveryFailed;
use App\Jobs\DeliverWebhook;
use App\Models\ApiKey;
use App\Models\IncomingWebhook;
use App\Models\IncomingWebhookEvent;
use App\Models\Organization;
use App\Models\User;
use App\Models\Webhook;
use App\Models\WebhookDelivery;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;

// An operator-org admin is isSuperAdmin(): it reaches the instance-wide webhook surface and
// may scope the console to any organization.
function lifecycleAdmin(): User
{
    return User::factory()->for(Organization::factory()->create(['is_operator' => true, 'name' => 'Betrieb']))
        ->create(['role' => UserRole::Admin]);
}

/** @param array<string, mixed> $attributes */
function failedDelivery(Webhook $webhook, array $attributes = []): WebhookDelivery
{
    return $webhook->deliveries()->create($attributes + [
        'event' => WebhookEvent::SyncFailed->value,
        'payload' => ['event' => 'sync.failed', 'package' => 'acme/tools'],
        'status_code' => 500,
        'success' => false,
        'attempts' => 3,
        'error' => 'HTTP 500',
        'delivered_at' => now(),
    ]);
}

it('switches an outgoing webhook off and on again', function () {
    $admin = lifecycleAdmin();
    $webhook = Webhook::factory()->create(['enabled' => true]);

    $this->actingAs($admin)
        ->from('/admin/webhooks?tab=ausgehend')
        ->patch(route('admin.webhooks.toggle', $webhook), ['enabled' => false])
        ->assertRedirect('/admin/webhooks?tab=ausgehend')
        ->assertSessionHas('success', 'Webhook aktualisiert.');
    expect($webhook->fresh()->enabled)->toBeFalse();

    $this->actingAs($admin)
        ->patch(route('admin.webhooks.toggle', $webhook), ['enabled' => true])
        ->assertSessionHas('success', 'Webhook aktualisiert.');
    expect($webhook->fresh()->enabled)->toBeTrue();
});

it('requires the enabled state on the toggle', function () {
    $webhook = Webhook::factory()->create(['enabled' => true]);

    $this->actingAs(lifecycleAdmin())
        ->patch(route('admin.webhooks.toggle', $webhook), [])
        ->assertSessionHasErrors('enabled');
    expect($webhook->fresh()->enabled)->toBeTrue();
});

it('switches an incoming webhook off, which closes its receiver, and on again', function () {
    $admin = lifecycleAdmin();
    $hook = IncomingWebhook::create(['name' => 'gh', 'provider' => 'github', 'secret' => 'sekrit', 'enabled' => true]);

    $this->actingAs($admin)
        ->from('/admin/webhooks?tab=eingehend')
        ->patch(route('admin.incoming-webhooks.toggle', $hook), ['enabled' => false])
        ->assertRedirect('/admin/webhooks?tab=eingehend')
        ->assertSessionHas('success', 'Eingehender Webhook aktualisiert.');
    expect($hook->fresh()->enabled)->toBeFalse();

    // The receiver already refuses a disabled record (IncomingWebhookController); this pins it.
    $this->postJson("/webhooks/github/{$hook->id}", [])->assertNotFound();

    $this->actingAs($admin)
        ->patch(route('admin.incoming-webhooks.toggle', $hook), ['enabled' => true])
        ->assertSessionHas('success', 'Eingehender Webhook aktualisiert.');
    expect($hook->fresh()->enabled)->toBeTrue();
});

it('opens the edit page with the full url and never the secret', function () {
    $org = Organization::factory()->create(['name' => 'Kunde']);
    $webhook = Webhook::factory()->create([
        'organization_id' => $org->id,
        'url' => 'https://chat.example/hooks/T04/B07/secretpart',
        'secret' => 'topsecret',
        'events' => ['package.synced', 'sync.failed'],
        'enabled' => false,
    ]);

    $this->actingAs(lifecycleAdmin())
        ->get(route('admin.webhooks.edit', $webhook))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/webhooks/Edit')
            ->where('webhook.id', $webhook->id)
            ->where('webhook.url', 'https://chat.example/hooks/T04/B07/secretpart')
            ->where('webhook.events', ['package.synced', 'sync.failed'])
            ->where('webhook.enabled', false)
            ->where('webhook.has_secret', true)
            ->where('webhook.organization', 'Kunde')
            ->missing('webhook.secret'));
});

it('forbids the edit page of a webhook outside the active scope', function () {
    $admin = lifecycleAdmin();
    $ownOrg = Organization::factory()->create();
    $foreign = Webhook::factory()->create(['organization_id' => Organization::factory()->create()->id]);

    $this->actingAs($admin)
        ->withSession(['admin.scope_org_id' => $ownOrg->id])
        ->get(route('admin.webhooks.edit', $foreign))
        ->assertForbidden();
});

it('updates the url and events and keeps the secret when it is left blank', function () {
    $org = Organization::factory()->create();
    $webhook = Webhook::factory()->create(['organization_id' => $org->id, 'secret' => 'keepme']);

    $this->actingAs(lifecycleAdmin())
        ->from(route('admin.webhooks.edit', $webhook))
        ->put(route('admin.webhooks.update', $webhook), [
            'url' => 'https://hooks.example.com/changed',
            'events' => ['sync.failed'],
            'secret' => '',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('admin.webhooks.edit', $webhook))
        ->assertSessionHas('success', 'Webhook aktualisiert.');

    $fresh = $webhook->fresh();
    expect($fresh->url)->toBe('https://hooks.example.com/changed')
        ->and($fresh->events)->toBe(['sync.failed'])
        ->and($fresh->secret)->toBe('keepme')
        ->and($fresh->organization_id)->toBe($org->id)
        ->and($fresh->enabled)->toBeTrue();
});

it('replaces the secret with a new one and sets enabled when sent', function () {
    $webhook = Webhook::factory()->create(['secret' => 'old', 'enabled' => true]);

    $this->actingAs(lifecycleAdmin())
        ->put(route('admin.webhooks.update', $webhook), [
            'url' => $webhook->url,
            'events' => ['package.synced'],
            'secret' => 'brandnew',
            'enabled' => false,
        ])
        ->assertSessionHasNoErrors();

    expect($webhook->fresh()->secret)->toBe('brandnew')
        ->and($webhook->fresh()->enabled)->toBeFalse();
});

it('never moves a webhook to another organization on update', function () {
    $org = Organization::factory()->create();
    $other = Organization::factory()->create();
    $webhook = Webhook::factory()->create(['organization_id' => $org->id]);

    $this->actingAs(lifecycleAdmin())
        ->put(route('admin.webhooks.update', $webhook), [
            'url' => $webhook->url,
            'events' => ['package.synced'],
            'organization_id' => $other->id,
        ])
        ->assertSessionHasNoErrors();

    expect($webhook->fresh()->organization_id)->toBe($org->id);
});

it('removes the stored secret, so the index reports none', function () {
    $admin = lifecycleAdmin();
    $webhook = Webhook::factory()->create(['secret' => 'gone-soon']);

    $this->actingAs($admin)
        ->put(route('admin.webhooks.update', $webhook), [
            'url' => $webhook->url,
            'events' => ['package.synced'],
            'secret' => '',
            'remove_secret' => true,
        ])
        ->assertSessionHasNoErrors();

    expect($webhook->fresh()->secret)->toBeNull();

    $this->actingAs($admin)
        ->get(route('admin.webhooks.index'))
        ->assertInertia(fn ($page) => $page->where('webhooks.0.has_secret', false));
});

it('refuses a new secret together with the removal and changes nothing', function () {
    $webhook = Webhook::factory()->create(['secret' => 'stays', 'url' => 'https://hooks.example.com/before']);

    $this->actingAs(lifecycleAdmin())
        ->put(route('admin.webhooks.update', $webhook), [
            'url' => 'https://hooks.example.com/after',
            'events' => ['package.synced'],
            'secret' => 'competing',
            'remove_secret' => true,
        ])
        ->assertSessionHasErrors([
            'secret' => 'Ein neues Secret und „Gespeichertes Secret entfernen“ schließen sich aus.',
        ]);

    expect($webhook->fresh()->secret)->toBe('stays')
        ->and($webhook->fresh()->url)->toBe('https://hooks.example.com/before');
});

it('refuses an update without an event', function () {
    $webhook = Webhook::factory()->create();

    $this->actingAs(lifecycleAdmin())
        ->put(route('admin.webhooks.update', $webhook), ['url' => $webhook->url, 'events' => []])
        ->assertSessionHasErrors(['events' => 'Wählen Sie mindestens ein Event.']);
});

it('refuses a new webhook without an event in German', function () {
    $this->actingAs(lifecycleAdmin())
        ->post(route('admin.webhooks.store'), ['url' => 'https://hooks.example.com/x'])
        ->assertSessionHasErrors(['events' => 'Wählen Sie mindestens ein Event.']);
});

it('keeps the API store validation text as it was', function () {
    $admin = lifecycleAdmin();
    [, $plain] = ApiKey::issue($admin, 'w', ApiKeyPermission::Write);

    $response = $this->withToken($plain)
        ->postJson('/api/v1/webhooks', ['url' => 'https://hooks.example.com/x'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('events');

    expect($response->json('errors.events.0'))->not->toBe('Wählen Sie mindestens ein Event.');
    $response->assertDontSee('Wählen Sie mindestens ein Event.', false);
});

it('queues a test ping for an enabled webhook', function () {
    Queue::fake();
    $webhook = Webhook::factory()->create(['enabled' => true]);

    $this->actingAs(lifecycleAdmin())
        ->from('/admin/webhooks?tab=ausgehend')
        ->post(route('admin.webhooks.test', $webhook))
        ->assertRedirect('/admin/webhooks?tab=ausgehend')
        ->assertSessionHas('success', 'Test-Ping eingereiht.');

    Queue::assertPushed(DeliverWebhook::class, fn (DeliverWebhook $job) => $job->webhook->is($webhook)
        && $job->event === 'ping'
        && $job->payload['event'] === 'ping'
        && $job->payload['webhook_id'] === $webhook->id
        && is_string($job->payload['occurred_at']));
});

it('refuses a test ping for a disabled webhook with 409', function () {
    Queue::fake();
    $webhook = Webhook::factory()->create(['enabled' => false]);

    $this->actingAs(lifecycleAdmin())
        ->postJson(route('admin.webhooks.test', $webhook))
        ->assertStatus(409)
        ->assertJson(['message' => 'Der Webhook ist ausgeschaltet. Schalten Sie ihn unter „Ausgehend“ ein und versuchen Sie es erneut.']);

    Queue::assertNothingPushed();
});

it('redelivers a failed delivery with its event and payload', function () {
    Queue::fake();
    $webhook = Webhook::factory()->create(['enabled' => true]);
    $delivery = failedDelivery($webhook);

    $this->actingAs(lifecycleAdmin())
        ->from('/admin/webhooks?tab=audit')
        ->post(route('admin.webhook-deliveries.redeliver', $delivery))
        ->assertRedirect('/admin/webhooks?tab=audit')
        ->assertSessionHas('success', 'Zustellung eingereiht.');

    Queue::assertPushed(DeliverWebhook::class, fn (DeliverWebhook $job) => $job->webhook->is($webhook)
        && $job->event === 'sync.failed'
        && $job->payload === ['event' => 'sync.failed', 'package' => 'acme/tools']);
});

it('refuses to redeliver a successful delivery with 422', function () {
    Queue::fake();
    $webhook = Webhook::factory()->create(['enabled' => true]);
    $delivery = failedDelivery($webhook, ['success' => true, 'status_code' => 200, 'error' => null]);

    $this->actingAs(lifecycleAdmin())
        ->postJson(route('admin.webhook-deliveries.redeliver', $delivery))
        ->assertStatus(422)
        ->assertJson(['message' => 'Nur eine fehlgeschlagene Zustellung lässt sich erneut senden.']);

    Queue::assertNothingPushed();
});

it('refuses to redeliver for a disabled webhook with 409', function () {
    Queue::fake();
    $webhook = Webhook::factory()->create(['enabled' => false]);
    $delivery = failedDelivery($webhook);

    $this->actingAs(lifecycleAdmin())
        ->postJson(route('admin.webhook-deliveries.redeliver', $delivery))
        ->assertStatus(409)
        ->assertJson(['message' => 'Der Webhook ist ausgeschaltet. Schalten Sie ihn unter „Ausgehend“ ein und versuchen Sie es erneut.']);

    Queue::assertNothingPushed();
});

it('forbids test and redelivery outside the active scope', function () {
    Queue::fake();
    $admin = lifecycleAdmin();
    $ownOrg = Organization::factory()->create();
    $foreign = Webhook::factory()->create(['organization_id' => Organization::factory()->create()->id]);
    $delivery = failedDelivery($foreign);

    $this->actingAs($admin)->withSession(['admin.scope_org_id' => $ownOrg->id])
        ->post(route('admin.webhooks.test', $foreign))->assertForbidden();
    $this->actingAs($admin)->withSession(['admin.scope_org_id' => $ownOrg->id])
        ->post(route('admin.webhook-deliveries.redeliver', $delivery))->assertForbidden();
    $this->actingAs($admin)->withSession(['admin.scope_org_id' => $ownOrg->id])
        ->patch(route('admin.webhooks.toggle', $foreign), ['enabled' => false])->assertForbidden();
    $this->actingAs($admin)->withSession(['admin.scope_org_id' => $ownOrg->id])
        ->put(route('admin.webhooks.update', $foreign), ['url' => $foreign->url, 'events' => ['package.synced']])
        ->assertForbidden();

    Queue::assertNothingPushed();
    expect($foreign->fresh()->enabled)->toBeTrue();
});

it('keeps a failed test ping out of the failure digest', function () {
    Event::fake([WebhookDeliveryFailed::class]);
    $webhook = Webhook::factory()->create();

    (new DeliverWebhook($webhook, DeliverWebhook::PING, ['event' => 'ping']))->failed(new RuntimeException('down'));
    Event::assertNotDispatched(WebhookDeliveryFailed::class);

    (new DeliverWebhook($webhook, 'sync.failed', ['event' => 'sync.failed']))->failed(new RuntimeException('down'));
    Event::assertDispatchedTimes(WebhookDeliveryFailed::class, 1);
});

it('redacts urls and ships ids and ISO twins on the index', function () {
    $webhook = Webhook::factory()->create(['url' => 'https://chat.example/hooks/T04/B07/secretpart']);
    $delivery = failedDelivery($webhook);
    $hook = IncomingWebhook::create(['name' => 'gh', 'provider' => 'github', 'secret' => 's', 'enabled' => true]);
    IncomingWebhookEvent::create([
        'incoming_webhook_id' => $hook->id,
        'provider' => 'github',
        'signature_valid' => true,
        'matched_packages' => 0,
        'status_code' => 200,
        'payload' => [],
    ]);

    $this->actingAs(lifecycleAdmin())
        ->get(route('admin.webhooks.index'))
        ->assertInertia(fn ($page) => $page
            ->where('webhooks.0.url', 'https://chat.example/hooks/••••')
            ->where('webhooks.0.recent_deliveries.0.id', $delivery->id)
            ->where('webhooks.0.recent_deliveries.0.delivered_at_iso', $delivery->delivered_at->toIso8601String())
            ->where('audit.outgoing.0.url', 'https://chat.example/hooks/••••')
            ->where('audit.outgoing.0.webhook_id', $webhook->id)
            ->where('audit.outgoing.0.delivered_at_iso', $delivery->delivered_at->toIso8601String())
            ->where('audit.incoming.0.incoming_webhook_id', $hook->id)
            ->has('audit.incoming.0.received_at_iso'));
});

it('returns a delete to the tab it was sent from', function () {
    $webhook = Webhook::factory()->create();

    $this->actingAs(lifecycleAdmin())
        ->from('/admin/webhooks?tab=ausgehend')
        ->delete(route('admin.webhooks.destroy', $webhook))
        ->assertRedirect('/admin/webhooks?tab=ausgehend');
});

it('names the creation target organization on the create page', function () {
    $admin = lifecycleAdmin();
    $otherOrg = Organization::factory()->create(['name' => 'Other Org']);

    $this->actingAs($admin)
        ->get(route('admin.webhooks.create'))
        ->assertInertia(fn ($page) => $page
            ->where('target_organization.name', 'Betrieb')
            ->where('target_organization.from_scope', false));

    $this->actingAs($admin)
        ->withSession(['admin.scope_org_id' => $otherOrg->id])
        ->get(route('admin.webhooks.create'))
        ->assertInertia(fn ($page) => $page
            ->where('target_organization.name', 'Other Org')
            ->where('target_organization.from_scope', true));
});

// `version.released` was selectable but nothing ever dispatched it: a subscriber waited for
// deliveries that could not come. It is no longer offered; rows that already store it keep
// loading, and the edit form drops it instead of failing on a field the admin cannot see.
it('refuses the never-dispatched version.released event on create, in the console and the API', function () {
    $admin = lifecycleAdmin();

    $this->actingAs($admin)
        ->post(route('admin.webhooks.store'), ['url' => 'https://hooks.example.com/x', 'events' => ['version.released']])
        ->assertSessionHasErrors('events.0');

    [, $plain] = ApiKey::issue($admin, 'w', ApiKeyPermission::Write);
    $this->withToken($plain)
        ->postJson('/api/v1/webhooks', ['url' => 'https://hooks.example.com/x', 'events' => ['version.released']])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('events.0');

    expect(Webhook::count())->toBe(0);
});

it('drops a stored version.released from the edit form and saves without it', function () {
    $webhook = Webhook::factory()->create(['events' => ['package.synced', 'version.released']]);
    expect($webhook->fresh()->subscribesTo(WebhookEvent::PackageSynced))->toBeTrue();

    $this->actingAs(lifecycleAdmin())
        ->get(route('admin.webhooks.edit', $webhook))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('webhook.events', ['package.synced'])
            ->where('webhook.retired_events', ['version.released']));

    $this->actingAs(lifecycleAdmin())
        ->put(route('admin.webhooks.update', $webhook), ['url' => $webhook->url, 'events' => ['package.synced', 'version.released']])
        ->assertSessionHasErrors('events.1');

    $this->actingAs(lifecycleAdmin())
        ->put(route('admin.webhooks.update', $webhook), ['url' => $webhook->url, 'events' => ['package.synced']])
        ->assertSessionHasNoErrors();
    expect($webhook->fresh()->events)->toBe(['package.synced']);
});

it('reports no retired events for a webhook that stores none', function () {
    $webhook = Webhook::factory()->create(['events' => ['sync.failed']]);

    $this->actingAs(lifecycleAdmin())
        ->get(route('admin.webhooks.edit', $webhook))
        ->assertInertia(fn ($page) => $page->where('webhook.events', ['sync.failed'])
            ->where('webhook.retired_events', []));
});
