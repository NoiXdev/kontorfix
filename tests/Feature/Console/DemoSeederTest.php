<?php

use App\Enums\PackageType;
use App\Enums\SyncStatus;
use App\Enums\UserRole;
use App\Models\ApiKey;
use App\Models\Domain;
use App\Models\MailSetting;
use App\Models\MirrorSource;
use App\Models\NotificationRecipient;
use App\Models\Organization;
use App\Models\Package;
use App\Models\RegistryToken;
use App\Models\RetentionPolicy;
use App\Models\Upstream;
use App\Models\User;
use App\Models\Webhook;
use App\Models\WebhookDelivery;
use Database\Seeders\DemoSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Spatie\Activitylog\Models\Activity;

// phpunit.xml sets QUEUE_CONNECTION=sync, so a stray dispatch from the seeder would run
// inline. Faking the queue lets the last test assert that nothing is dispatched at all —
// packages get their versions and sync state written directly instead.
beforeEach(fn () => Queue::fake());

function seedDemo(): void
{
    Artisan::call('db:seed', ['--class' => DemoSeeder::class, '--force' => true]);
}

it('refuses to run outside local and testing', function () {
    app()->detectEnvironment(fn () => 'production');

    expect(fn () => seedDemo())->toThrow(RuntimeException::class);
    expect(User::count())->toBe(0);
});

it('refuses to run on a database that already has users', function () {
    User::factory()->create();
    $orgs = Organization::count();

    expect(fn () => seedDemo())->toThrow(RuntimeException::class, 'empty database');
    expect(Organization::count())->toBe($orgs);
});

it('seeds a demo world that covers every screen in the docs', function () {
    seedDemo();

    expect(Organization::where('is_operator', true)->count())->toBe(1)
        ->and(Organization::where('is_operator', false)->count())->toBeGreaterThanOrEqual(3)
        ->and(Organization::where('is_operator', false)->where('portal_enabled', false)->count())->toBeGreaterThanOrEqual(1);

    foreach (PackageType::cases() as $type) {
        expect(Package::where('type', $type)->count())->toBeGreaterThanOrEqual(1);
    }
    foreach (SyncStatus::cases() as $status) {
        expect(Package::where('sync_status', $status)->count())->toBeGreaterThanOrEqual(1);
    }
    foreach (Package::withCount('versions')->get() as $package) {
        expect($package->versions_count)->toBeGreaterThanOrEqual(2);
    }

    // Mail reads as configured, on a host that cannot resolve.
    expect(MailSetting::sole()->only(['mailer', 'smtp_host']))->toBe(['mailer' => 'smtp', 'smtp_host' => 'smtp.nordlicht.example']);

    // The Docker package's tag table must not open on an empty state.
    expect(Package::where('type', PackageType::Docker)->first()->ociTags()->count())->toBeGreaterThanOrEqual(2);

    expect(Domain::count())->toBeGreaterThanOrEqual(1)
        ->and(Upstream::count())->toBeGreaterThanOrEqual(2)
        ->and(Upstream::where('enabled', false)->count())->toBeGreaterThanOrEqual(1)
        ->and(MirrorSource::count())->toBeGreaterThanOrEqual(1)
        ->and(Webhook::count())->toBeGreaterThanOrEqual(1)
        ->and(WebhookDelivery::count())->toBeGreaterThanOrEqual(1)
        ->and(NotificationRecipient::count())->toBeGreaterThanOrEqual(1)
        ->and(RetentionPolicy::count())->toBeGreaterThanOrEqual(1)
        ->and(RegistryToken::count())->toBeGreaterThanOrEqual(1)
        ->and(ApiKey::count())->toBeGreaterThanOrEqual(1)
        ->and(Activity::count())->toBeGreaterThanOrEqual(10)
        // The page sorts newest first; it should open on the named entries, not creation noise.
        ->and(Activity::query()->latest('created_at')->first()->log_name)->toBe('retention');

    // A licence that ends soon, so the expiry warning has something to show.
    expect(DB::table('organization_package')
        ->where('available_until', '>', now())
        ->where('available_until', '<=', now()->addDays(14))
        ->count())->toBeGreaterThanOrEqual(1);
});

it('creates sign-in ready demo accounts', function () {
    seedDemo();

    $admin = User::where('email', DemoSeeder::ADMIN_EMAIL)->firstOrFail();
    expect($admin->email_verified_at)->not->toBeNull()
        ->and($admin->role)->toBe(UserRole::Admin)
        ->and($admin->organization->is_operator)->toBeTrue()
        ->and($admin->two_factor_secret)->toBeNull()
        ->and(Hash::check(DemoSeeder::PASSWORD, $admin->password))->toBeTrue();

    $customer = User::where('email', DemoSeeder::CUSTOMER_EMAIL)->firstOrFail();
    expect($customer->email_verified_at)->not->toBeNull()
        ->and($customer->organization->portal_enabled)->toBeTrue()
        ->and(Hash::check(DemoSeeder::PASSWORD, $customer->password))->toBeTrue();

    $group = $customer->organization->groups()->whereHas('packages')->first();
    expect($group)->not->toBeNull()
        ->and($group->packages()->count())->toBeGreaterThanOrEqual(1);
});

it('dispatches no sync jobs', function () {
    seedDemo();

    Queue::assertNothingPushed();
});
