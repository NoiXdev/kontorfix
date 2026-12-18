<?php

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\User;

// The mail and storage probes reach out to hosts the caller names (an SMTP relay, an S3
// endpoint). The budget is per account, so one operator cannot spend another's.

function settingsProbeAdmin(bool $operator = true): User
{
    return User::factory()
        ->for(Organization::factory()->create(['is_operator' => $operator]))
        ->create(['role' => UserRole::Admin]);
}

it('throttles the mail test at five a minute', function () {
    $this->actingAs(settingsProbeAdmin());

    foreach (range(1, 5) as $attempt) {
        $this->postJson('/admin/mail/test', ['mailer' => 'log', 'recipient' => 'probe@example.com'])
            ->assertOk();
    }

    $this->postJson('/admin/mail/test', ['mailer' => 'log', 'recipient' => 'probe@example.com'])
        ->assertStatus(429);
});

it('throttles the storage test at ten a minute', function () {
    $this->actingAs(settingsProbeAdmin());

    foreach (range(1, 10) as $attempt) {
        $this->postJson('/admin/storage/test', ['driver' => 'local'])->assertOk();
    }

    $this->postJson('/admin/storage/test', ['driver' => 'local'])->assertStatus(429);
});

it('keeps the mail and storage budgets apart', function () {
    $this->actingAs(settingsProbeAdmin());

    foreach (range(1, 10) as $attempt) {
        $this->postJson('/admin/storage/test', ['driver' => 'local'])->assertOk();
    }

    $this->postJson('/admin/mail/test', ['mailer' => 'log', 'recipient' => 'probe@example.com'])
        ->assertOk();
});

it('keeps the storage budget when the mail budget is spent', function () {
    $this->actingAs(settingsProbeAdmin());

    foreach (range(1, 5) as $attempt) {
        $this->postJson('/admin/mail/test', ['mailer' => 'log', 'recipient' => 'probe@example.com'])
            ->assertOk();
    }

    $this->postJson('/admin/storage/test', ['driver' => 'local'])->assertOk();
});

it('refuses the mail test to an organization admin', function () {
    $this->actingAs(settingsProbeAdmin(operator: false))
        ->postJson('/admin/mail/test', ['mailer' => 'log', 'recipient' => 'probe@example.com'])
        ->assertForbidden();
});
