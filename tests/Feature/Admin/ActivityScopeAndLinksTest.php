<?php

use App\Enums\UserRole;
use App\Models\Domain;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;
use App\Support\ActivityPresenter;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Spatie\Activitylog\Models\Activity;

function scopeAdmin(): User
{
    return User::factory()->for(Organization::factory()->create(['is_operator' => true]))->create(['role' => UserRole::Admin]);
}

it('offers every written log name', function () {
    $names = $this->actingAs(scopeAdmin())->get('/admin/activity')->viewData('page')['props']['logNames'];

    foreach ([Organization::class, Group::class, Domain::class, Package::class, User::class] as $class) {
        expect($names)->toContain((new $class)->getActivitylogOptions()->logName);
    }
    expect($names)->toContain('oci')->toContain('retention')
        ->and($names)->toBe(array_values(array_unique($names)));
});

it('names the subject of a scoped view', function () {
    $org = Organization::factory()->create(['name' => 'Alpha']);

    $this->actingAs(scopeAdmin())->get('/admin/activity?subject_type=Organization&subject_id='.$org->id)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.subject', ['type' => 'Organization', 'label' => 'Alpha'])
            ->where('scope.causer', null));
});

it('names the person of a scoped view', function () {
    $user = User::factory()->create(['name' => 'Jane Doe']);

    $this->actingAs(scopeAdmin())->get('/admin/activity?causer='.$user->id)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.causer', ['id' => $user->id, 'name' => 'Jane Doe'])
            ->where('scope.subject', null));
});

it('survives an unknown type and a malformed id', function () {
    $admin = scopeAdmin();

    $this->actingAs($admin)->get('/admin/activity?subject_type=Nope&subject_id=x')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.subject', ['type' => 'Nope', 'label' => null]));

    $this->actingAs($admin)->get('/admin/activity?subject_type=Nope&subject_id='.fake()->uuid())
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.subject.label', null));

    $this->actingAs($admin)->get('/admin/activity?subject_type='.urlencode(Pivot::class).'&subject_id='.fake()->uuid())
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.subject', ['type' => 'Pivot', 'label' => null]));

    $this->actingAs($admin)->get('/admin/activity?subject_type='.urlencode(Activity::class).'&subject_id='.fake()->uuid())
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.subject.label', null));

    $this->actingAs($admin)->get('/admin/activity?causer=x')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.causer', null));
});

it('links an existing subject and its causer', function () {
    $admin = scopeAdmin();
    $org = Organization::factory()->create();
    $this->actingAs($admin);
    $org->update(['name' => 'Renamed']);

    $this->get('/admin/activity')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('activities.data.0.causer_id', $admin->id)
            ->where('activities.data.0.created_at_iso', fn ($iso) => is_string($iso) && preg_match('/(Z|[+-]\d{2}:\d{2})$/', $iso) === 1)
            ->where('activities.data.0.subject_url', fn ($url) => str_ends_with($url, '/admin/organizations/'.$org->id)));
});

it('does not link a deleted subject or a robot', function () {
    $admin = scopeAdmin();
    $this->actingAs($admin);

    $user = User::factory()->create();
    $user->update(['name' => 'Changed']);
    $user->delete();
    expect(User::find($user->getKey()))->toBeNull();
    $robot = User::factory()->robot()->create();
    $robot->update(['name' => 'Bot']);

    $rows = Activity::query()->where('subject_type', User::class)
        ->whereIn('subject_id', [$user->getKey(), $robot->getKey()])->get();
    expect($rows)->not->toBeEmpty();

    foreach ($rows as $a) {
        expect(ActivityPresenter::present($a->fresh(), true)['subject_url'])->toBeNull();
    }
});

it('keeps links off the per-subject timelines', function () {
    $org = Organization::factory()->create();

    expect(ActivityPresenter::recentFor($org)[0])->not->toHaveKey('subject_url')->not->toHaveKey('causer_id');
});

it('links a group and a package subject', function () {
    $this->actingAs(scopeAdmin());
    $group = Group::factory()->create();
    $package = Package::factory()->create();

    foreach ([[$group, 'groups'], [$package, 'packages']] as [$model, $segment]) {
        $activity = Activity::query()->where('subject_type', $model::class)->where('subject_id', $model->getKey())->latest('id')->first();
        expect($activity)->not->toBeNull()
            ->and(ActivityPresenter::present($activity, true)['subject_url'])->toEndWith('/admin/'.$segment.'/'.$model->getKey());
    }
});

it('links a group and a package only inside the active scope', function () {
    $admin = scopeAdmin();
    $a = Organization::factory()->create();
    $b = Organization::factory()->create();
    $this->actingAs($admin);
    $group = Group::factory()->create(['organization_id' => $b->id]);
    $package = Package::factory()->create(['organization_id' => $b->id]);

    $urls = function (array $session) use ($admin, $group, $package): array {
        $data = $this->actingAs($admin)->withSession($session)->get('/admin/activity?per_page=100')
            ->viewData('page')['props']['activities']['data'];

        $rows = array_filter($data, fn (array $row) => in_array($row['subject_id'], [$group->id, $package->id], true));

        return array_column($rows, 'subject_url');
    };

    $scoped = $urls(['admin.scope_org_id' => $a->id]);
    expect($scoped)->not->toBeEmpty()->and(array_filter($scoped))->toBeEmpty();

    $all = $urls(['admin.scope_org_id' => null]);
    expect($all)->not->toBeEmpty()->and(array_filter($all))->toHaveCount(count($all));
});

// A Domain has no `name`, so it fell back to its UUID. Its hostname is what a reader knows it by.
it('labels a domain subject by its hostname, in the timeline and in a scoped view', function () {
    $domain = Domain::factory()->create(['hostname' => 'packages.acme.test']);
    $activity = Activity::query()->where('subject_type', Domain::class)->where('subject_id', $domain->id)->latest('id')->firstOrFail();

    expect(ActivityPresenter::present($activity)['subject_label'])->toBe('packages.acme.test');

    $this->actingAs(scopeAdmin())->get('/admin/activity?subject_type=Domain&subject_id='.$domain->id)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('scope.subject', ['type' => 'Domain', 'label' => 'packages.acme.test']));
});

// Once the row is gone there is no subject to ask, but the log itself carries the hostname.
it('labels a deleted domain subject by its logged hostname', function () {
    $domain = Domain::factory()->create(['hostname' => 'gone.acme.test']);
    $domain->delete();

    $rows = Activity::query()->where('subject_type', Domain::class)->where('subject_id', $domain->id)->get();
    expect($rows->pluck('event')->all())->toContain('created', 'deleted');

    foreach ($rows as $activity) {
        expect(ActivityPresenter::present($activity->fresh())['subject_label'])->toBe('gone.acme.test');
    }
});
