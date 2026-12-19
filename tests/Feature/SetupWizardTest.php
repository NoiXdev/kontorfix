<?php

use App\Enums\UserRole;
use App\Models\Group;
use App\Models\MailSetting;
use App\Models\Organization;
use App\Models\StorageSetting;
use App\Models\User;
use App\Rules\AddressableSlug;
use App\Services\Registry\RegistryUrl;
use App\Services\Setup\SetupToken;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia;

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string,mixed>
 */
function setupPayload(array $overrides = []): array
{
    return array_merge([
        'admin_name' => 'Ada Admin',
        'admin_email' => 'ada@example.com',
        'admin_password' => 'correct-horse-battery-staple',
        'admin_password_confirmation' => 'correct-horse-battery-staple',
        'organization_name' => 'Acme GmbH',
        'registry_name' => 'Interne Pakete',
        'registry_slug' => 'interne-pakete',
        'registry_public' => false,
        'mailer' => 'log',
        'storage_driver' => 'local',
    ], $overrides);
}

it('keeps the derived organization slug clear of the registry slug', function () {
    // The wizard is the one place that mints an organization slug and a registry slug in
    // one transaction, and the two share a namespace in the registry URL — so the wizard is
    // also the one place that could create, on a brand-new instance, exactly the collision
    // the migration refuses to upgrade past. The organization yields: its slug is derived,
    // the registry's is what the installer typed.
    $this->post('/setup', setupPayload([
        'organization_name' => 'Interne Pakete',
        'registry_slug' => 'interne-pakete',
    ]))->assertRedirect(route('dashboard'));

    expect(Organization::sole()->slug)->not->toBe('interne-pakete')
        ->and(Group::sole()->slug)->toBe('interne-pakete');
});

it('keeps the derived organization slug clear of a registry that already exists', function () {
    // The wizard reopens whenever the instance holds no users, and an instance can reach
    // that state with registries still in place — purged users, a dump restored without
    // them. The derivation used to consult only `organizations` and the registry it is
    // about to create alongside, so it could settle on the slug of a registry that was
    // already there: the exact organization/registry collision App\Rules\UnclaimedSlug
    // refuses at write time and 2026_09_03_100000 refuses to upgrade past, minted by the
    // one path that consulted neither — and silently, since the wizard reports success.
    Group::factory()->create(['slug' => 'acme-gmbh']);

    $this->post('/setup', setupPayload())->assertRedirect(route('dashboard'));

    // 'Acme GmbH' derives to 'acme-gmbh', which is taken; the wizard has to move on.
    $operator = Organization::query()->where('is_operator', true)->sole();

    expect($operator->slug)->toBe('acme-gmbh-2')
        ->and(Group::query()->where('slug', $operator->slug)->exists())->toBeFalse();
});

it('shows the wizard while no user exists', function () {
    $this->get('/setup')->assertOk();
});

it('creates the operator organization, admin and first registry', function () {
    $this->post('/setup', setupPayload())->assertRedirect(route('dashboard'));

    $org = Organization::sole();
    expect($org->name)->toBe('Acme GmbH');
    expect($org->is_operator)->toBeTrue();

    $user = User::sole();
    expect($user->email)->toBe('ada@example.com');
    expect($user->role)->toBe(UserRole::Admin);
    expect($user->organization_id)->toBe($org->id);
    // Nothing may gate the only admin behind a mail that cannot be delivered yet.
    expect($user->email_verified_at)->not->toBeNull();

    $group = Group::sole();
    expect($group->slug)->toBe('interne-pakete');
    expect($group->organization_id)->toBe($org->id);

    $this->assertAuthenticatedAs($user);
});

it('persists the chosen mail and storage settings', function () {
    $this->post('/setup', setupPayload([
        'mailer' => 'postal',
        'postal_domain' => 'https://postal.example.com',
        'postal_key' => 'secret-credential',
        'from_address' => 'noreply@acme.test',
        'from_name' => 'Acme',
        'storage_driver' => 's3',
        'storage_key' => 'AKIA',
        'storage_secret' => 's3cret',
        'storage_region' => 'eu-central-1',
        'storage_bucket' => 'artifacts',
    ]))->assertRedirect(route('dashboard'));

    $mail = MailSetting::sole();
    expect($mail->mailer)->toBe('postal');
    expect($mail->postal_domain)->toBe('https://postal.example.com');
    expect($mail->postal_key)->toBe('secret-credential');
    expect($mail->from_address)->toBe('noreply@acme.test');

    $storage = StorageSetting::sole();
    expect($storage->driver)->toBe('s3');
    expect($storage->bucket)->toBe('artifacts');
    expect($storage->secret)->toBe('s3cret');
});

it('stores the postal key encrypted rather than in plaintext', function () {
    $this->post('/setup', setupPayload([
        'mailer' => 'postal',
        'postal_domain' => 'https://postal.example.com',
        'postal_key' => 'secret-credential',
    ]))->assertRedirect(route('dashboard'));

    $raw = DB::table('mail_settings')->value('postal_key');
    expect($raw)->not->toContain('secret-credential');
});

it('redirects every web route to the wizard while no user exists', function () {
    $this->get('/')->assertRedirect(route('setup.show'));
    $this->get('/login')->assertRedirect(route('setup.show'));
    $this->get('/dashboard')->assertRedirect(route('setup.show'));
});

it('blocks the register POST so the first account cannot bypass the wizard', function () {
    // The dangerous case: registering would create a member with no organization,
    // which then counts as "setup complete" and seals the wizard for good — leaving
    // the instance with zero admins.
    $this->post('/register', [
        'name' => 'Squatter',
        'email' => 'squatter@example.com',
        'password' => 'correct-horse-battery-staple',
        'password_confirmation' => 'correct-horse-battery-staple',
    ])->assertRedirect(route('setup.show'));

    expect(User::query()->count())->toBe(0);
});

it('seals the wizard once a user exists', function () {
    User::factory()->create();

    $this->get('/setup')->assertRedirect(route('home'));

    $this->post('/setup', setupPayload(['admin_email' => 'second@example.com']))
        ->assertRedirect(route('home'));

    // No second admin, no second organization.
    expect(User::query()->count())->toBe(1);
    expect(Organization::query()->where('name', 'Acme GmbH')->exists())->toBeFalse();
});

it('rejects a mismatched password confirmation', function () {
    $this->post('/setup', setupPayload(['admin_password_confirmation' => 'something-else']))
        ->assertSessionHasErrors('admin_password');

    expect(User::query()->count())->toBe(0);
});

it('requires postal credentials when postal is selected', function () {
    $this->post('/setup', setupPayload(['mailer' => 'postal']))
        ->assertSessionHasErrors(['postal_domain', 'postal_key']);

    expect(User::query()->count())->toBe(0);
});

it('requires s3 credentials when s3 is selected', function () {
    $this->post('/setup', setupPayload(['storage_driver' => 's3']))
        ->assertSessionHasErrors(['storage_key', 'storage_secret', 'storage_region', 'storage_bucket']);

    expect(User::query()->count())->toBe(0);
});

it('rejects an invalid registry slug', function () {
    $this->post('/setup', setupPayload(['registry_slug' => 'Not A Slug']))
        ->assertSessionHasErrors('registry_slug');
});

it('derives a unique organization slug', function () {
    Organization::factory()->create(['name' => 'Acme GmbH', 'slug' => 'acme-gmbh']);

    $this->post('/setup', setupPayload())->assertRedirect(route('dashboard'));

    expect(Organization::query()->where('name', 'Acme GmbH')->where('is_operator', true)->sole()->slug)
        ->toBe('acme-gmbh-2');
});

it('lets the installer send a test mail before finishing setup', function () {
    Mail::fake();

    $this->postJson('/setup/mail-test', ['mailer' => 'log', 'recipient' => 'admin@acme.test'])
        ->assertOk()->assertJsonPath('ok', true);
});

it('sends the wizard test mail in German', function () {
    $sent = null;
    Event::listen(MessageSending::class, function (MessageSending $event) use (&$sent) {
        $sent = $event->message;
    });

    $this->postJson('/setup/mail-test', ['mailer' => 'log', 'recipient' => 'admin@acme.test'])
        ->assertOk()->assertJsonPath('ok', true);

    expect($sent->getSubject())->toBe('Kontorfix — Testmail')
        ->and($sent->getTextBody())->toContain('Testnachricht von Kontorfix');
});

it('rejects a wizard test mail without a recipient', function () {
    $this->postJson('/setup/mail-test', ['mailer' => 'log'])
        ->assertStatus(422)->assertJsonValidationErrors('recipient');
});

it('seals the wizard test-mail endpoint once a user exists', function () {
    // Otherwise it would stay a permanently open, unauthenticated mail sender.
    User::factory()->create();

    $this->post('/setup/mail-test', ['mailer' => 'log', 'recipient' => 'admin@acme.test'])
        ->assertRedirect(route('home'));
});

it('saves a new smtp server with an empty password without carrying the stored one over', function () {
    // The final save writes secrets through and never falls back, so the secret-target
    // guard of the admin forms does not apply here (D8b covers fallbacks only).
    MailSetting::current()->update([
        'mailer' => 'smtp', 'smtp_host' => 'smtp.acme.test', 'smtp_port' => 587,
        'smtp_password' => 'stored-secret',
    ]);

    $this->post('/setup', setupPayload([
        'mailer' => 'smtp', 'smtp_host' => 'smtp2.acme.test', 'smtp_port' => 25, 'smtp_password' => '',
    ]))->assertSessionHasNoErrors()->assertRedirect(route('dashboard'));

    $s = MailSetting::sole();
    expect($s->smtp_host)->toBe('smtp2.acme.test')->and($s->smtp_password)->toBeNull();
});

it('accepts an empty smtp encryption as "no encryption"', function () {
    // The dropdown submits '' for that choice; it must not trip the `in:` rule.
    $this->post('/setup', setupPayload([
        'mailer' => 'smtp',
        'smtp_host' => 'smtp.acme.test',
        'smtp_port' => 25,
        'smtp_encryption' => '',
    ]))->assertRedirect(route('dashboard'));

    expect(MailSetting::sole()->smtp_encryption)->toBeNull();
});

it('does not error on stale s3 values when the local driver is chosen', function () {
    // Reproduces the reported bug: pick s3, type a (here deliberately invalid) endpoint,
    // switch back to local. The hidden s3 fields must not fail validation.
    $this->post('/setup', setupPayload([
        'storage_driver' => 'local',
        'storage_endpoint' => 'not-a-valid-url',
        'storage_bucket' => '',
    ]))->assertRedirect(route('dashboard'))->assertSessionHasNoErrors();

    expect(StorageSetting::sole()->driver)->toBe('local');
});

it('locks the wizard when a setup token is configured', function () {
    app(SetupToken::class)->regenerate();

    $this->get('/setup')->assertInertia(fn ($page) => $page->where('locked', true));
});

it('unlocks the wizard with the correct setup token', function () {
    $token = app(SetupToken::class)->regenerate();

    // POST, not `?token=`: the token is an instance-takeover secret and must not land
    // in an access log or the browser history. See SetupTokenTransportTest.
    $this->post('/setup/unlock', ['token' => $token])->assertRedirect(route('setup.show'));
    $this->get('/setup')->assertInertia(fn ($page) => $page
        ->where('locked', false)
        // The unlocked wizard is the render that shows the registry slug field, and it
        // previews the address from this template. Drop the key and the mask dies at setup
        // time on `undefined.replace()` with the PHP suite green — nothing else sees a
        // missing server prop. Asserted against RegistryUrl so the URL form stays stated
        // in one place (see tests/Unit/RegistryUrlTest.php).
        ->where('registryUrlTemplate', app(RegistryUrl::class)->template()));
});

it('refuses to complete setup without the token when one is configured', function () {
    app(SetupToken::class)->regenerate();

    $this->post('/setup', setupPayload())->assertForbidden();
    expect(User::query()->count())->toBe(0);
});

it('completes setup after unlocking with the token', function () {
    $token = app(SetupToken::class)->regenerate();

    // Unlock (stores the verification in the session), then submit.
    $this->post('/setup/unlock', ['token' => $token])->assertRedirect(route('setup.show'));
    $this->get('/setup')->assertInertia(fn ($page) => $page->where('locked', false));
    $this->post('/setup', setupPayload())->assertRedirect(route('dashboard'));

    expect(User::query()->count())->toBe(1);
    // Token is cleared once setup is done.
    expect(app(SetupToken::class)->current())->toBeNull();
});

it('leaves the health check reachable during setup', function () {
    // The container healthcheck hits /up — a redirect there would make a fresh,
    // not-yet-configured deployment look unhealthy and get restart-looped.
    $this->get('/up')->assertOk();
});

it('refuses a registry slug that no Docker client could address', function () {
    // The wizard is the third writer of a registry slug (the two /admin form requests are the
    // others, pinned in tests/Feature/Admin/SlugAddressabilityTest.php) and the only one that
    // runs before an instance has an operator — so an unaddressable slug typed here would make
    // the instance's very first registry unreachable by path address from minute one.
    // `interne-pakete-` is a legal slug under the old `^[a-z0-9-]+$` and matches no `/v2`
    // route at all, because the OCI name grammar admits a hyphen only between alphanumerics.
    $this->post('/setup', setupPayload(['registry_slug' => 'interne-pakete-']))
        ->assertSessionHasErrors(['registry_slug' => AddressableSlug::HYPHEN_AT_EDGE]);

    expect(User::count())->toBe(0)
        ->and(Group::count())->toBe(0);
});

it('renders the unlocked wizard with its full props contract', function () {
    config(['app.name' => 'Kontorfix', 'mail.from.address' => 'noreply@example.com', 'mail.from.name' => 'Kontorfix']);

    $this->get('/setup')->assertInertia(fn (AssertableInertia $page) => $page
        ->component('setup/Wizard')
        ->where('appName', 'Kontorfix')
        ->where('locked', false)
        ->where('defaults', ['from_address' => 'noreply@example.com', 'from_name' => 'Kontorfix'])
        ->where('registryUrlTemplate', app(RegistryUrl::class)->template()));
});

it('renders the locked wizard with the same props', function () {
    app(SetupToken::class)->regenerate();

    $this->get('/setup')->assertInertia(fn (AssertableInertia $page) => $page
        ->component('setup/Wizard')
        ->where('locked', true)
        ->has('appName')
        ->has('defaults')
        ->has('registryUrlTemplate'));
});

it('does not flash the wizard credentials into the old input when validation fails', function () {
    $this->from('/setup')->post('/setup', setupPayload([
        'admin_email' => 'not-an-email',
        'mailer' => 'smtp',
        'smtp_host' => 'smtp.acme.test',
        'smtp_port' => 587,
        'smtp_password' => 'smtp-secret',
        'storage_driver' => 's3',
        'storage_key' => 'AKIA',
        'storage_secret' => 's3cret',
        'storage_region' => 'eu-central-1',
        'storage_bucket' => 'artifacts',
    ]))->assertRedirect('/setup')->assertSessionHasErrors('admin_email');

    expect(session('_old_input'))->toHaveKey('admin_name', 'Ada Admin')
        ->not->toHaveKey('admin_password')
        ->not->toHaveKey('admin_password_confirmation')
        ->not->toHaveKey('smtp_password')
        ->not->toHaveKey('storage_secret');

    $this->from('/setup')->post('/setup', setupPayload([
        'admin_email' => 'not-an-email',
        'mailer' => 'postal',
        'postal_domain' => 'https://postal.example.com',
        'postal_key' => 'postal-secret',
    ]))->assertSessionHasErrors('admin_email');

    expect(session('_old_input'))->toHaveKey('admin_name', 'Ada Admin')->not->toHaveKey('postal_key');
});
