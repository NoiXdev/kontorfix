<?php

namespace Database\Seeders;

use App\Enums\ApiKeyPermission;
use App\Enums\NotificationEvent;
use App\Enums\PackageSourceMode;
use App\Enums\PackageType;
use App\Enums\SyncStatus;
use App\Enums\TokenAbility;
use App\Enums\UpstreamPolicy;
use App\Enums\UserRole;
use App\Enums\WebhookEvent;
use App\Models\ApiKey;
use App\Models\Domain;
use App\Models\Group;
use App\Models\MailSetting;
use App\Models\MirrorSource;
use App\Models\NotificationRecipient;
use App\Models\OciBlob;
use App\Models\OciManifest;
use App\Models\OciTag;
use App\Models\Organization;
use App\Models\Package;
use App\Models\RegistryToken;
use App\Models\RetentionPolicy;
use App\Models\User;
use App\Models\Webhook;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use RuntimeException;
use Spatie\Activitylog\Models\Activity;

/**
 * A believable demo world for the user documentation screenshots and local demos.
 *
 * Everything is fictional (German small businesses, `.example` addresses) and nothing
 * touches the network: packages get their versions and sync state written straight to the
 * models, so no SyncPackage job is dispatched. All dates are relative to now(), which keeps
 * a "licence ends soon" warning true whenever the seeder runs.
 *
 * Like E2eSeeder it ships inside the production image, so it refuses to run outside
 * local/testing and on any database that already holds users — it creates a known-password
 * admin account and must never be able to land next to real data.
 */
class DemoSeeder extends Seeder
{
    public const ADMIN_EMAIL = 'admin@demo.example';

    public const CUSTOMER_EMAIL = 'portal@demo.example';

    public const PASSWORD = 'demo-password';

    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('DemoSeeder refuses to run outside local/testing environments.');
        }

        if (User::query()->exists()) {
            throw new RuntimeException('DemoSeeder needs an empty database: users already exist.');
        }

        $operator = Organization::create([
            'name' => 'Nordlicht Webagentur',
            'slug' => 'nordlicht',
            'is_operator' => true,
        ]);

        $bergmann = $this->customer('Bergmann Schreinerei', 'bergmann');
        $kraemer = $this->customer('Krämer & Söhne Elektrotechnik', 'kraemer');
        $sonnen = $this->customer('Sonnenhof Bio-Laden', 'sonnenhof');
        $this->customer('Praxis Dr. Lindau', 'lindau', portal: false);

        $admin = $this->user('Katja Nordmann', self::ADMIN_EMAIL, $operator, UserRole::Admin);
        $this->user('Jonas Petersen', 'jonas@demo.example', $operator, UserRole::Maintainer);
        $portalUser = $this->user('Heidi Bergmann', self::CUSTOMER_EMAIL, $bergmann, UserRole::Member);
        $this->user('Tobias Krämer', 'tobias@demo.example', $kraemer, UserRole::Admin);
        $this->user('Marlene Sonnenhof', 'marlene@demo.example', $sonnen, UserRole::Member);

        // Packages ---------------------------------------------------------------------

        // Shared with customers through a licence, owned by the operator.
        $shared = $this->package($operator, PackageType::Composer, 'nordlicht/shop-theme', [
            'shared' => true,
            'description' => 'Responsive shop theme for small online stores.',
            'repository_url' => 'https://git.nordlicht.example/themes/shop-theme.git',
        ], ['3.0.0', '3.1.0', '3.2.1'], SyncStatus::Synced);

        $kontakt = $this->package($operator, PackageType::Composer, 'nordlicht/kontaktformular', [
            'description' => 'Contact form with spam protection and mail templates.',
            'repository_url' => 'https://git.nordlicht.example/modules/kontaktformular.git',
        ], ['1.0.0', '1.1.0', '1.2.0'], SyncStatus::Synced);

        $buchung = $this->package($bergmann, PackageType::Composer, 'bergmann/terminbuchung', [
            'description' => 'Online appointment booking for the workshop.',
            'repository_url' => 'https://git.nordlicht.example/kunden/bergmann-terminbuchung.git',
        ], ['0.9.0', '1.0.0'], SyncStatus::Syncing);

        $katalog = $this->package($kraemer, PackageType::Composer, 'kraemer/produktkatalog', [
            'description' => 'Product catalogue with datasheet downloads.',
            'repository_url' => 'https://git.nordlicht.example/kunden/kraemer-katalog.git',
        ], ['1.4.0', '1.5.0'], SyncStatus::Failed, 'Authentication failed: remote rejected the access token.');

        $neu = $this->package($sonnen, PackageType::Composer, 'sonnenhof/hofladen-plugin', [
            'description' => 'Farm shop plugin with weekly box ordering.',
            'repository_url' => 'https://git.nordlicht.example/kunden/sonnenhof-plugin.git',
        ], ['0.1.0', '0.2.0'], SyncStatus::Pending);

        $ui = $this->package($operator, PackageType::Npm, '@nordlicht/ui-kit', [
            'description' => 'Shared UI components for customer websites.',
        ], ['2.3.0', '2.4.0', '2.5.0'], SyncStatus::Synced);

        $tracker = $this->package($bergmann, PackageType::Npm, '@bergmann/tracker', [
            'description' => 'Privacy-friendly visitor counter.',
        ], ['1.0.0', '1.0.1'], SyncStatus::Synced);

        $export = $this->package($kraemer, PackageType::Python, 'kraemer-export', [
            'description' => 'Exports orders into the accounting software.',
        ], ['0.5.0', '0.6.0'], SyncStatus::Synced);

        $image = $this->package($operator, PackageType::Docker, 'nordlicht-site', [
            'description' => 'Production image of the agency website.',
        ], ['2026.11', '2026.12'], SyncStatus::Synced);

        $this->dockerTags($image);

        // Licences: one ends soon, one is open-ended, one is bounded to a version window.
        $kraemer->licensedPackages()->attach($shared->id, [
            'available_until' => now()->addDays(9),
            'version_min' => '3.0.0',
            'version_max' => null,
        ]);
        $bergmann->licensedPackages()->attach($shared->id, [
            'available_until' => now()->addMonths(10),
            'version_min' => '3.0.0',
            'version_max' => '3.99.99',
        ]);
        $sonnen->licensedPackages()->attach($ui->id, ['available_until' => null]);

        // Registries ---------------------------------------------------------------------

        $bergmannRegistry = $this->registry($bergmann, 'Bergmann Kundenbereich', 'kundenbereich');
        $bergmannRegistry->packages()->attach([
            $buchung->id => ['available_until' => null],
            $tracker->id => ['available_until' => null],
            $shared->id => ['available_until' => now()->addMonths(10)],
        ]);

        $kraemerRegistry = $this->registry($kraemer, 'Krämer Entwicklung', 'entwicklung');
        $kraemerRegistry->packages()->attach([
            $katalog->id => ['available_until' => null],
            $export->id => ['available_until' => null],
            $shared->id => ['available_until' => now()->addDays(9)],
        ]);

        $sonnenRegistry = $this->registry($sonnen, 'Sonnenhof Shop', 'shop');
        $sonnenRegistry->packages()->attach([
            $neu->id => ['available_until' => null],
            $ui->id => ['available_until' => null],
        ]);

        $internal = $this->registry($operator, 'Nordlicht Intern', 'intern', public: false);
        $internal->packages()->attach([$kontakt->id, $shared->id, $ui->id, $image->id]);

        $publicRegistry = $this->registry($operator, 'Nordlicht Open Source', 'open-source', public: true);
        $publicRegistry->packages()->attach([$kontakt->id]);

        // One registry answers on a hostname of its own.
        Domain::create(['group_id' => $bergmannRegistry->id, 'hostname' => 'pakete.bergmann-schreinerei.example']);

        // Upstreams, one switched off.
        $internal->upstreams()->create([
            'type' => PackageType::Composer,
            'url' => 'https://repo.packagist.org',
            'policy' => UpstreamPolicy::Proxy,
            'priority' => 1,
            'enabled' => true,
        ]);
        $internal->upstreams()->create([
            'type' => PackageType::Npm,
            'url' => 'https://registry.npmjs.org',
            'policy' => UpstreamPolicy::Proxy,
            'priority' => 1,
            'enabled' => true,
        ]);
        $internal->upstreams()->create([
            'type' => PackageType::Python,
            'url' => 'https://pypi.org',
            'policy' => UpstreamPolicy::Proxy,
            'priority' => 2,
            'enabled' => false,
        ]);

        MirrorSource::create([
            'organization_id' => $operator->id,
            'name' => 'Packagist',
            'type' => PackageType::Composer,
            'url' => 'https://repo.packagist.org',
            'last_used_at' => now()->subHours(3),
        ]);

        // Tokens and keys: generated values, only their hashes are stored and nothing is printed.
        RegistryToken::create([
            'organization_id' => $bergmann->id,
            'user_id' => $portalUser->id,
            'group_id' => $bergmannRegistry->id,
            'name' => 'Deployment server',
            'token_hash' => hash('sha256', 'kfx_'.Str::random(40)),
            'ability' => TokenAbility::Read,
            'last_used_at' => now()->subHours(5),
        ]);
        RegistryToken::create([
            'organization_id' => $operator->id,
            'user_id' => $admin->id,
            'group_id' => $internal->id,
            'name' => 'CI publish',
            'token_hash' => hash('sha256', 'kfx_'.Str::random(40)),
            'ability' => TokenAbility::Publish,
            'last_used_at' => now()->subDays(1),
            'expires_at' => now()->addMonths(6),
        ]);
        ApiKey::create([
            'user_id' => $admin->id,
            'name' => 'Provisioning script',
            'key_hash' => hash('sha256', 'kfxapi_'.Str::random(40)),
            'permission' => ApiKeyPermission::Write,
            'last_used_at' => now()->subDays(2),
        ]);

        // Webhooks with a delivery history.
        $webhook = Webhook::create([
            'organization_id' => $operator->id,
            'url' => 'https://chat.nordlicht.example/hooks/kontorfix',
            'secret' => Str::random(32),
            'events' => [WebhookEvent::PackageSynced->value, WebhookEvent::SyncFailed->value],
            'enabled' => true,
        ]);
        $webhook->deliveries()->create([
            'event' => WebhookEvent::PackageSynced->value,
            'payload' => ['package' => $shared->name, 'version' => '3.2.1'],
            'status_code' => 200,
            'success' => true,
            'attempts' => 1,
            'delivered_at' => now()->subHours(6),
        ]);
        $webhook->deliveries()->create([
            'event' => WebhookEvent::SyncFailed->value,
            'payload' => ['package' => $katalog->name],
            'status_code' => 502,
            'success' => false,
            'attempts' => 3,
            'error' => 'Bad Gateway',
            'delivered_at' => now()->subHours(2),
        ]);

        NotificationRecipient::create([
            'organization_id' => $operator->id,
            'email' => 'support@nordlicht.example',
            'name' => 'Support-Team',
            'events' => [NotificationEvent::SyncFailed->value, NotificationEvent::WebhookDeliveryFailed->value],
            'enabled' => true,
        ]);

        // Mail looks configured, but nothing can leave: `.example` never resolves (RFC 2606),
        // so a send fails at the connection instead of reaching anyone.
        MailSetting::create([
            'mailer' => 'smtp',
            'from_address' => 'kontorfix@nordlicht.example',
            'from_name' => 'Nordlicht Webagentur',
            'smtp_host' => 'smtp.nordlicht.example',
            'smtp_port' => 587,
            'smtp_encryption' => 'tls',
        ]);

        RetentionPolicy::create([
            'name' => 'Letzte 10 Versionen behalten',
            'rules' => [['type' => 'keep_last', 'count' => 10]],
            'is_global' => true,
        ]);

        $this->activity($admin, $operator, $internal, $shared, $katalog);

        $this->command?->getOutput()->writeln('Demo admin:    '.self::ADMIN_EMAIL.' / '.self::PASSWORD);
        $this->command?->getOutput()->writeln('Demo customer: '.self::CUSTOMER_EMAIL.' / '.self::PASSWORD);
    }

    private function customer(string $name, string $slug, bool $portal = true): Organization
    {
        return Organization::create([
            'name' => $name,
            'slug' => $slug,
            'is_operator' => false,
            'portal_enabled' => $portal,
            'enabled_registry_types' => ['composer', 'npm', 'python', 'docker'],
        ]);
    }

    private function user(string $name, string $email, Organization $org, UserRole $role): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => self::PASSWORD,
            'role' => $role,
            'organization_id' => $org->id,
        ]);
        // Not mass-assignable; see E2eSeeder.
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }

    private function registry(Organization $org, string $name, string $slug, bool $public = false): Group
    {
        return Group::create([
            'organization_id' => $org->id,
            'name' => $name,
            'slug' => $slug,
            'public' => $public,
            'portal_enabled' => true,
        ]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @param  list<string>  $versions  oldest first
     */
    private function package(
        Organization $owner,
        PackageType $type,
        string $name,
        array $attributes,
        array $versions,
        SyncStatus $status,
        ?string $error = null,
    ): Package {
        $git = isset($attributes['repository_url']);

        // repository_url goes straight to the model: it is never cloned here, so the
        // https/ssh shape rules and GitUrlSafety are irrelevant.
        $package = Package::create($attributes + [
            'organization_id' => $owner->id,
            'type' => $type,
            'source_mode' => $git ? PackageSourceMode::Git : PackageSourceMode::defaultFor($type),
            'name' => $name,
            'sync_status' => $status,
            'sync_error' => $error,
            'synced_at' => $status === SyncStatus::Synced ? now()->subHours(4) : null,
        ]);

        foreach ($versions as $i => $version) {
            $package->versions()->create([
                'version' => $type === PackageType::Composer ? $version.'.0' : $version,
                'version_pretty' => $type === PackageType::Composer ? 'v'.$version : $version,
                'source_reference' => sha1($name.$version),
                'metadata' => ['name' => $name, 'require' => []],
                'download_count' => 120 - $i * 35,
                'dist_size' => 180_000 + $i * 12_000,
                'released_at' => now()->subDays((count($versions) - $i) * 21),
            ]);
        }

        return $package;
    }

    /**
     * Tags for the Docker package, so its tag table is not empty. Each tag points at an
     * image index, whose platform the page reads from the index itself; the per-platform
     * manifests and their blob rows give the size column something to add up. No bytes are
     * written: the page only reads blob sizes from the database.
     *
     * The rows are created directly rather than through the Oci* factories: OciTagFactory
     * creates a manifest (and with it a package) of its own even when one is passed in.
     */
    private function dockerTags(Package $package): void
    {
        $index = function (string $label, array $platforms) use ($package): OciManifest {
            $children = [];
            foreach ($platforms as $i => $platform) {
                $blob = fn (string $part, int $size): array => [
                    'digest' => OciBlob::create([
                        'organization_id' => $package->organization_id,
                        'digest' => 'sha256:'.hash('sha256', "{$label}-{$platform}-{$part}"),
                        'size' => $size,
                        'path' => 'blobs/demo/'.hash('sha256', "{$label}-{$platform}-{$part}"),
                    ])->digest,
                    'size' => $size,
                ];
                $payload = json_encode([
                    'schemaVersion' => 2,
                    'mediaType' => 'application/vnd.oci.image.manifest.v1+json',
                    'config' => ['mediaType' => 'application/vnd.oci.image.config.v1+json'] + $blob('config', 1_480 + $i * 40),
                    'layers' => [
                        ['mediaType' => 'application/vnd.oci.image.layer.v1.tar+gzip'] + $blob('base', 29_150_000 + $i * 610_000),
                        ['mediaType' => 'application/vnd.oci.image.layer.v1.tar+gzip'] + $blob('app', 4_870_000 + $i * 95_000),
                    ],
                ], JSON_THROW_ON_ERROR);
                $child = OciManifest::create([
                    'package_id' => $package->id,
                    'digest' => 'sha256:'.hash('sha256', $payload),
                    'media_type' => 'application/vnd.oci.image.manifest.v1+json',
                    'payload' => $payload,
                    'size' => strlen($payload),
                ]);
                [$os, $arch] = explode('/', $platform);
                $children[] = [
                    'mediaType' => $child->media_type,
                    'digest' => $child->digest,
                    'size' => $child->size,
                    'platform' => ['os' => $os, 'architecture' => $arch],
                ];
            }
            $payload = json_encode([
                'schemaVersion' => 2,
                'mediaType' => 'application/vnd.oci.image.index.v1+json',
                'manifests' => $children,
            ], JSON_THROW_ON_ERROR);

            return OciManifest::create([
                'package_id' => $package->id,
                'digest' => 'sha256:'.hash('sha256', $payload),
                'media_type' => 'application/vnd.oci.image.index.v1+json',
                'payload' => $payload,
                'size' => strlen($payload),
            ]);
        };

        $november = $index('2026.11', ['linux/amd64']);
        $december = $index('2026.12', ['linux/amd64', 'linux/arm64']);

        // `latest` and `2026.12` name one image, so the page marks both as shared.
        foreach ([['2026.11', $november, 24], ['2026.12', $december, 3], ['latest', $december, 3]] as [$name, $manifest, $days]) {
            OciTag::create([
                'package_id' => $package->id,
                'name' => $name,
                'manifest_id' => $manifest->id,
                'pushed_at' => now()->subDays($days),
            ])->forceFill(['updated_at' => now()->subDays($days)])->save();
        }
    }

    /**
     * The LogsActivity models already logged their creation, without a causer. These
     * entries add named actors and the two hand-written log names, then every row is
     * spread over the last weeks so the page reads like a real history.
     */
    private function activity(User $admin, Organization $operator, Group $registry, Package $shared, Package $failed): void
    {
        activity('package')->causedBy($admin)->performedOn($shared)->log('Neue Version 3.2.1 veröffentlicht');
        activity('package')->performedOn($failed)->log('Synchronisierung fehlgeschlagen');
        activity('registry')->causedBy($admin)->performedOn($registry)->log('Registry-Zugriff geprüft');
        activity('organization')->causedBy($admin)->performedOn($operator)->log('Einstellungen aktualisiert');
        activity('oci')->causedBy($admin)->performedOn($shared)->log('Verwaiste Layer bereinigt');
        activity('retention')->performedOn($shared)->log('Aufbewahrungsrichtlinie angewendet');

        // Ids ascend in creation order, so the hand-written entries (highest ids) must get
        // the smallest offsets: the page sorts newest first and should open on them.
        $rows = Activity::query()->orderBy('id')->get();
        $count = $rows->count();
        $rows->each(function (Activity $row, int $i) use ($count): void {
            $row->forceFill(['created_at' => now()->subHours(($count - $i) * 7)])->save();
        });
    }
}
