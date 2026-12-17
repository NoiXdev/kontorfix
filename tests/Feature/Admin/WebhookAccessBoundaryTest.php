<?php

use App\Enums\UserRole;
use App\Models\IncomingWebhook;
use App\Models\Organization;
use App\Models\User;
use App\Models\Webhook;
use Illuminate\Support\Facades\Queue;

beforeEach(function () {
    // A customer-org admin: reaches the scoped registry console, but never the
    // instance-wide webhook management.
    $this->custAdmin = User::factory()->for(Organization::factory()->create(['is_operator' => false]))->create(['role' => UserRole::Admin]);
    $this->super = User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
});

it('denies a customer-org admin the outgoing webhook surface', function () {
    $webhook = Webhook::factory()->create();

    $this->actingAs($this->custAdmin)->get('/admin/webhooks')->assertForbidden();
    $this->actingAs($this->custAdmin)->post('/admin/webhooks', [
        'url' => 'https://hook.example.test', 'events' => ['package.synced'],
    ])->assertForbidden();
    $this->actingAs($this->custAdmin)->delete("/admin/webhooks/{$webhook->id}")->assertForbidden();
    expect(Webhook::find($webhook->id))->not->toBeNull();
});

it('denies a customer-org admin the outgoing webhook lifecycle routes', function () {
    Queue::fake();
    $webhook = Webhook::factory()->create(['enabled' => true, 'secret' => 'kept']);
    $delivery = $webhook->deliveries()->create([
        'event' => 'sync.failed', 'payload' => [], 'status_code' => 500, 'success' => false,
        'attempts' => 3, 'error' => 'HTTP 500', 'delivered_at' => now(),
    ]);

    $this->actingAs($this->custAdmin)->get("/admin/webhooks/{$webhook->id}/edit")->assertForbidden();
    $this->actingAs($this->custAdmin)->put("/admin/webhooks/{$webhook->id}", [
        'url' => 'https://hook.example.test', 'events' => ['package.synced'], 'remove_secret' => true,
    ])->assertForbidden();
    $this->actingAs($this->custAdmin)->patch("/admin/webhooks/{$webhook->id}/enabled", ['enabled' => false])
        ->assertForbidden();
    $this->actingAs($this->custAdmin)->post("/admin/webhooks/{$webhook->id}/test")->assertForbidden();
    $this->actingAs($this->custAdmin)->post("/admin/webhook-deliveries/{$delivery->id}/redeliver")->assertForbidden();

    Queue::assertNothingPushed();
    expect($webhook->fresh()->enabled)->toBeTrue()
        ->and($webhook->fresh()->secret)->toBe('kept');
});

it('denies a customer-org admin the incoming webhook surface', function () {
    $hook = IncomingWebhook::create(['name' => 'gh', 'provider' => 'github', 'secret' => 'seekrit', 'enabled' => true]);

    $this->actingAs($this->custAdmin)->post('/admin/incoming-webhooks', ['name' => 'x', 'provider' => 'github'])->assertForbidden();
    $this->actingAs($this->custAdmin)->post("/admin/incoming-webhooks/{$hook->id}/regenerate")->assertForbidden();
    $this->actingAs($this->custAdmin)->delete("/admin/incoming-webhooks/{$hook->id}")->assertForbidden();
    $this->actingAs($this->custAdmin)->patch("/admin/incoming-webhooks/{$hook->id}/enabled", ['enabled' => false])
        ->assertForbidden();
    expect(IncomingWebhook::find($hook->id))->not->toBeNull()
        ->and($hook->fresh()->enabled)->toBeTrue();
});

it('allows the super-admin through the webhook surface', function () {
    $this->actingAs($this->super)->get('/admin/webhooks')->assertOk();
});
