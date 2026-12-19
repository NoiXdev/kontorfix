<?php

use App\Enums\UserRole;
use App\Models\MailSetting;
use App\Models\Organization;
use App\Models\StorageSetting;
use App\Models\User;
use App\Services\Mail\MailManager;
use App\Services\Storage\StorageManager;
use App\Support\SecretTarget;
use Mockery\MockInterface;

function secretAdmin(): User
{
    return User::factory()
        ->for(Organization::factory()->create(['is_operator' => true]))
        ->create(['role' => UserRole::Admin]);
}

function storeSmtp(): void
{
    MailSetting::current()->update([
        'mailer' => 'smtp', 'smtp_host' => 'smtp.acme.test', 'smtp_port' => 587,
        'smtp_password' => 'stored-secret',
    ]);
}

function storePostal(): void
{
    MailSetting::current()->update([
        'mailer' => 'postal', 'postal_domain' => 'https://postal.acme.test', 'postal_key' => 'stored-key',
    ]);
}

function storeS3(): void
{
    StorageSetting::current()->update([
        'driver' => 's3', 'key' => 'AKIA', 'bucket' => 'kontorfix',
        'endpoint' => 'https://minio.acme.test', 'region' => 'eu', 'secret' => 'stored',
    ]);
}

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function smtpInput(array $overrides = []): array
{
    return [
        'mailer' => 'smtp', 'smtp_host' => 'smtp.acme.test', 'smtp_port' => 587,
        'smtp_password' => '', 'recipient' => 'ops@acme.test', ...$overrides,
    ];
}

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function postalInput(array $overrides = []): array
{
    return [
        'mailer' => 'postal', 'postal_domain' => 'https://postal.acme.test',
        'postal_key' => '', 'recipient' => 'ops@acme.test', ...$overrides,
    ];
}

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function s3Input(array $overrides = []): array
{
    return [
        'driver' => 's3', 'key' => 'AKIA', 'bucket' => 'kontorfix',
        'endpoint' => 'https://minio.acme.test', 'region' => 'eu', 'secret' => '', ...$overrides,
    ];
}

/** Expects one mail probe, sent with the given secret. */
function mailProbe(string $field, string $value): Closure
{
    return function (MockInterface $mock) use ($field, $value): void {
        $mock->shouldReceive('sendTest')->once()
            ->withArgs(fn (MailSetting $s) => $s->{$field} === $value)
            ->andReturn(['ok' => true, 'message' => 'ok']);
    };
}

function noMailProbe(): Closure
{
    return fn (MockInterface $mock) => $mock->shouldNotReceive('sendTest');
}

/** Expects one storage probe, sent with the given secret. */
function storageProbe(string $secret): Closure
{
    return function (MockInterface $mock) use ($secret): void {
        $mock->shouldReceive('testConfig')->once()
            ->withArgs(fn (array $config) => $config['secret'] === $secret)
            ->andReturn(['ok' => true, 'message' => 'ok']);
    };
}

function noStorageProbe(): Closure
{
    return fn (MockInterface $mock) => $mock->shouldNotReceive('testConfig');
}

describe('probe, mail smtp', function () {
    beforeEach(fn () => storeSmtp());

    it('probes smtp with the stored password on the same server', function () {
        $this->partialMock(MailManager::class, mailProbe('smtp_password', 'stored-secret'));

        $this->actingAs(secretAdmin())->postJson('/admin/mail/test', smtpInput())
            ->assertOk()->assertJsonPath('ok', true);
    });

    it('refuses an smtp probe to a new server without the password', function () {
        $this->partialMock(MailManager::class, noMailProbe());

        $this->actingAs(secretAdmin())->postJson('/admin/mail/test', smtpInput(['smtp_host' => 'evil.test']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['smtp_password' => SecretTarget::MAIL_PASSWORD]);
    });

    it('probes a new smtp server with a retyped password', function () {
        $this->partialMock(MailManager::class, mailProbe('smtp_password', 'typed'));

        $this->actingAs(secretAdmin())
            ->postJson('/admin/mail/test', smtpInput(['smtp_host' => 'evil.test', 'smtp_password' => 'typed']))
            ->assertOk();
    });
});

describe('probe, mail postal', function () {
    beforeEach(fn () => storePostal());

    it('probes postal with the stored key on the same server', function () {
        $this->partialMock(MailManager::class, mailProbe('postal_key', 'stored-key'));

        $this->actingAs(secretAdmin())->postJson('/admin/mail/test', postalInput())->assertOk();
    });

    it('refuses a postal probe to a new server without the key', function () {
        $this->partialMock(MailManager::class, noMailProbe());

        $this->actingAs(secretAdmin())
            ->postJson('/admin/mail/test', postalInput(['postal_domain' => 'https://evil.test']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['postal_key' => SecretTarget::POSTAL_KEY]);
    });

    it('probes a new postal server with a retyped key', function () {
        $this->partialMock(MailManager::class, mailProbe('postal_key', 'typed'));

        $this->actingAs(secretAdmin())
            ->postJson('/admin/mail/test', postalInput(['postal_domain' => 'https://evil.test', 'postal_key' => 'typed']))
            ->assertOk();
    });
});

it('treats a switch to postal as a new target', function () {
    storeSmtp();
    MailSetting::current()->update(['postal_domain' => 'https://postal.acme.test', 'postal_key' => 'leftover']);
    $this->partialMock(MailManager::class, noMailProbe());

    $this->actingAs(secretAdmin())->postJson('/admin/mail/test', postalInput())
        ->assertStatus(422)
        ->assertJsonValidationErrors(['postal_key' => SecretTarget::POSTAL_KEY]);
});

describe('probe, storage', function () {
    beforeEach(fn () => storeS3());

    it('probes s3 with the stored secret on the same endpoint', function () {
        $this->partialMock(StorageManager::class, storageProbe('stored'));

        $this->actingAs(secretAdmin())->postJson('/admin/storage/test', s3Input())->assertOk();
    });

    it('refuses an s3 probe to a new endpoint without the secret', function () {
        $this->partialMock(StorageManager::class, noStorageProbe());

        $this->actingAs(secretAdmin())
            ->postJson('/admin/storage/test', s3Input(['endpoint' => 'https://evil.test']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['secret' => SecretTarget::STORAGE_SECRET]);
    });

    it('refuses an s3 probe to a new region without the secret', function () {
        $this->partialMock(StorageManager::class, noStorageProbe());

        $this->actingAs(secretAdmin())->postJson('/admin/storage/test', s3Input(['region' => 'us']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['secret' => SecretTarget::STORAGE_SECRET]);
    });

    it('probes a new endpoint with a retyped secret', function () {
        $this->partialMock(StorageManager::class, storageProbe('typed'));

        $this->actingAs(secretAdmin())
            ->postJson('/admin/storage/test', s3Input(['endpoint' => 'https://evil.test', 'secret' => 'typed']))
            ->assertOk();
    });

    it('keeps the target when only the bucket or key changes', function () {
        $this->partialMock(StorageManager::class, storageProbe('stored'));

        $this->actingAs(secretAdmin())
            ->postJson('/admin/storage/test', s3Input(['bucket' => 'other', 'key' => 'AKIA2']))
            ->assertOk();
    });
});

describe('save, mail smtp', function () {
    beforeEach(fn () => storeSmtp());

    it('refuses to save a new smtp server without the password', function () {
        $this->actingAs(secretAdmin())->from('/admin/mail')
            ->put('/admin/mail', smtpInput(['smtp_host' => 'evil.test', 'smtp_port' => 25]))
            ->assertRedirect('/admin/mail')
            ->assertSessionHasErrors(['smtp_password' => SecretTarget::MAIL_PASSWORD]);

        $s = MailSetting::current();
        expect($s->smtp_host)->toBe('smtp.acme.test')
            ->and($s->smtp_port)->toBe(587)
            ->and($s->smtp_password)->toBe('stored-secret');
    });

    it('saves a new smtp server with a new password', function () {
        $this->actingAs(secretAdmin())
            ->put('/admin/mail', smtpInput(['smtp_host' => 'smtp2.acme.test', 'smtp_password' => 'new']))
            ->assertSessionHasNoErrors();

        $s = MailSetting::current();
        expect($s->smtp_host)->toBe('smtp2.acme.test')->and($s->smtp_password)->toBe('new');
    });

    it('saves the same smtp server and keeps the stored password', function () {
        $this->actingAs(secretAdmin())->put('/admin/mail', smtpInput(['from_name' => 'Acme']))
            ->assertSessionHasNoErrors();

        $s = MailSetting::current();
        expect($s->from_name)->toBe('Acme')->and($s->smtp_password)->toBe('stored-secret');
    });
});

describe('save, mail postal', function () {
    beforeEach(fn () => storePostal());

    it('refuses to save a new postal server without the key', function () {
        $this->actingAs(secretAdmin())->from('/admin/mail')
            ->put('/admin/mail', postalInput(['postal_domain' => 'https://evil.test']))
            ->assertRedirect('/admin/mail')
            ->assertSessionHasErrors(['postal_key' => SecretTarget::POSTAL_KEY]);

        $s = MailSetting::current();
        expect($s->postal_domain)->toBe('https://postal.acme.test')->and($s->postal_key)->toBe('stored-key');
    });

    it('saves a new postal server with a new key', function () {
        $this->actingAs(secretAdmin())
            ->put('/admin/mail', postalInput(['postal_domain' => 'https://postal2.acme.test', 'postal_key' => 'new']))
            ->assertSessionHasNoErrors();

        $s = MailSetting::current();
        expect($s->postal_domain)->toBe('https://postal2.acme.test')->and($s->postal_key)->toBe('new');
    });

    it('saves the same postal server and keeps the stored key', function () {
        $this->actingAs(secretAdmin())->put('/admin/mail', postalInput(['from_name' => 'Acme']))
            ->assertSessionHasNoErrors();

        $s = MailSetting::current();
        expect($s->from_name)->toBe('Acme')->and($s->postal_key)->toBe('stored-key');
    });
});

describe('save, storage', function () {
    beforeEach(fn () => storeS3());

    it('refuses to save a new endpoint without the secret', function () {
        $this->actingAs(secretAdmin())->from('/admin/storage')
            ->put('/admin/storage', s3Input(['endpoint' => 'https://evil.test']))
            ->assertRedirect('/admin/storage')
            ->assertSessionHasErrors(['secret' => SecretTarget::STORAGE_SECRET]);

        $s = StorageSetting::current();
        expect($s->endpoint)->toBe('https://minio.acme.test')->and($s->secret)->toBe('stored');
    });

    it('saves a new endpoint with a new secret', function () {
        $this->actingAs(secretAdmin())
            ->put('/admin/storage', s3Input(['endpoint' => 'https://minio2.acme.test', 'secret' => 'new']))
            ->assertSessionHasNoErrors();

        $s = StorageSetting::current();
        expect($s->endpoint)->toBe('https://minio2.acme.test')->and($s->secret)->toBe('new');
    });

    it('saves the same endpoint and keeps the stored secret', function () {
        $this->actingAs(secretAdmin())->put('/admin/storage', s3Input(['bucket' => 'other']))
            ->assertSessionHasNoErrors();

        $s = StorageSetting::current();
        expect($s->bucket)->toBe('other')->and($s->secret)->toBe('stored');
    });
});

it('reads cosmetic differences as the same target', function (string $route, array $stored, array $input) {
    if ($route === '/admin/storage') {
        StorageSetting::current()->update([...s3Input(), 'secret' => 'stored', ...$stored]);
    } else {
        MailSetting::current()->update([
            'mailer' => 'smtp', 'smtp_host' => 'smtp.acme.test', 'smtp_port' => 587,
            'smtp_password' => 'stored-secret', ...$stored,
        ]);
    }

    $this->actingAs(secretAdmin())->put($route, $input)->assertSessionHasNoErrors();

    if ($route === '/admin/storage') {
        expect(StorageSetting::current()->secret)->toBe('stored');
    } else {
        expect(MailSetting::current()->smtp_password)->toBe('stored-secret');
    }
})->with([
    'endpoint case, slash and default port' => [
        '/admin/storage', ['endpoint' => 'https://s3.example.com:443'], s3Input(['endpoint' => 'https://S3.Example.com/']),
    ],
    'region blanks' => ['/admin/storage', ['region' => 'eu'], s3Input(['region' => ' eu '])],
    'port as a string' => ['/admin/mail', ['smtp_port' => 587], smtpInput(['smtp_port' => '587'])],
    'host case' => ['/admin/mail', ['smtp_host' => 'smtp.acme.test'], smtpInput(['smtp_host' => 'SMTP.acme.test'])],
]);

it('saves a switch to log or local with empty secrets', function () {
    storeSmtp();
    storeS3();
    $admin = secretAdmin();

    $this->actingAs($admin)->put('/admin/mail', smtpInput(['mailer' => 'log', 'smtp_host' => 'evil.test']))
        ->assertSessionHasNoErrors();
    $this->actingAs($admin)->put('/admin/storage', s3Input(['driver' => 'local', 'endpoint' => 'https://evil.test']))
        ->assertSessionHasNoErrors();

    $mail = MailSetting::current();
    $storage = StorageSetting::current();
    expect($mail->mailer)->toBe('log')
        ->and($mail->smtp_host)->toBe('smtp.acme.test')
        ->and($mail->smtp_password)->toBe('stored-secret')
        ->and($storage->driver)->toBe('local')
        ->and($storage->endpoint)->toBe('https://minio.acme.test')
        ->and($storage->secret)->toBe('stored');
});

it('reuses the stored secret when switching back to the stored target', function () {
    storeS3();
    StorageSetting::current()->update(['driver' => 'local']);
    $this->partialMock(StorageManager::class, storageProbe('stored'));

    $this->actingAs(secretAdmin())->postJson('/admin/storage/test', s3Input())->assertOk();
});

it('keeps the setup wizard probe working with nothing stored', function () {
    $this->partialMock(MailManager::class, function ($mock) {
        $mock->shouldReceive('sendTest')->once()
            ->withArgs(fn (MailSetting $s) => blank($s->smtp_password))
            ->andReturn(['ok' => true, 'message' => 'ok']);
    });

    $this->postJson(route('setup.mail-test'), smtpInput())
        ->assertJsonMissingValidationErrors('smtp_password')
        ->assertOk();
});

it('reduces a url to its target', function (string $value, ?string $target) {
    expect(SecretTarget::url($value))->toBe($target);
})->with([
    ['https://S3.Example.com/path?x', 'https://s3.example.com:443'],
    ['http://h', 'http://h:80'],
    ['', null],
    ['not a url', null],
]);
