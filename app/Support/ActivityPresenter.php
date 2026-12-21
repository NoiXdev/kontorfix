<?php

namespace App\Support;

use App\Models\Domain;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\User;
use App\Services\Scope\OrgScope;
use Illuminate\Database\Eloquent\Model;
use Spatie\Activitylog\Models\Activity;

/**
 * Turns activity-log rows into the flat shape the frontend renders. Shared by the
 * global activity page and the per-subject "Aktivität" tabs on the detail pages.
 */
class ActivityPresenter
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public static function recentFor(Model $subject, int $limit = 25): array
    {
        return Activity::query()
            ->with('causer')
            ->where('subject_type', $subject::class)
            ->where('subject_id', $subject->getKey())
            ->latest('id')
            ->limit($limit)
            ->get()
            ->map(fn (Activity $a) => self::present($a))
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public static function present(Activity $a, bool $withLinks = false): array
    {
        /** @var Model|null $subject */
        $subject = $a->subject;
        /** @var Model|null $causer */
        $causer = $a->causer;

        $row = [
            'id' => $a->id,
            'log_name' => $a->log_name,
            'event' => $a->event,
            'description' => $a->description,
            'subject_type' => $a->subject_type ? class_basename($a->subject_type) : null,
            'subject_id' => $a->subject_id,
            'subject_label' => self::subjectLabel($subject) ?? self::loggedLabel($a),
            'causer' => $causer?->getAttribute('name'),
            'changes' => self::redactChanges($a->attribute_changes?->toArray() ?? []),
            'created_at' => $a->created_at?->diffForHumans(),
            'created_at_exact' => $a->created_at?->toDateTimeString(),
            // Same instant with its UTC offset, so the browser shows it in its own time zone.
            'created_at_iso' => $a->created_at?->toIso8601String(),
        ];

        if ($withLinks) {
            $row['causer_id'] = $a->causer_id;
            $row['subject_url'] = self::subjectUrl($subject);
        }

        return $row;
    }

    /**
     * What a reader knows a subject by: its `name`, or for a Domain (which has none) its
     * hostname. Falls back to the key, and to null for a deleted subject. Shared with the
     * activity page's scoped-view heading so the two never name one subject differently.
     */
    public static function subjectLabel(?Model $subject): ?string
    {
        if ($subject === null) {
            return null;
        }

        $label = $subject instanceof Domain
            ? $subject->hostname
            : $subject->getAttribute('name');

        return (string) ($label ?? $subject->getKey());
    }

    /**
     * The label of a subject that no longer loads, from what the log itself recorded. Only a
     * Domain gets one: it is the subject whose label is not its `name` and whose deletion is
     * worth reading back (an instance-wide hostname claim released). `attributes` carries the
     * values of a created/deleted row, `old` the previous ones of an update.
     */
    private static function loggedLabel(Activity $a): ?string
    {
        if ($a->subject_type !== Domain::class) {
            return null;
        }

        $changes = $a->attribute_changes?->toArray() ?? [];
        $hostname = $changes['attributes']['hostname'] ?? $changes['old']['hostname'] ?? null;

        return is_string($hostname) && $hostname !== '' ? $hostname : null;
    }

    /**
     * Admin URL of a subject that still loads. A deleted subject, a robot account and
     * every model without an admin page have none. The activity page is not scope-filtered, so
     * a group or package of an organization outside the active scope gets no link either (its
     * page would answer 403).
     */
    private static function subjectUrl(?Model $subject): ?string
    {
        $inScope = static function (Model $m): bool {
            $scope = app(OrgScope::class);
            $organizationId = $m->getAttribute('organization_id');

            // A package not yet attached to an organization is reachable only in the "all" scope.
            return $organizationId === null ? $scope->spansAllOrganizations() : $scope->administersInScope($organizationId);
        };

        return match (true) {
            $subject instanceof Organization => route('admin.organizations.show', $subject),
            $subject instanceof Group && $inScope($subject) => route('admin.groups.show', $subject),
            $subject instanceof Package && $inScope($subject) => route('admin.packages.show', $subject),
            $subject instanceof User && ! $subject->isRobot() => route('admin.users.edit', $subject),
            default => null,
        };
    }

    /**
     * Withholds any userinfo component a logged value carries.
     *
     * The activity log is a second copy of whatever a model chose to log, and it is the one
     * copy that survives rotation: a PAT written into `packages.repository_url` and logged
     * verbatim is still readable here after the operator has removed it from the live field,
     * which is precisely when it matters. `Package` redacts at the write side and a
     * migration scrubbed the rows written before it did; this is the read side, applied to
     * every subject rather than to one column, because no activity value has any business
     * rendering a credential.
     *
     * @param  array<string, mixed>  $changes
     * @return array<string, mixed>
     */
    private static function redactChanges(array $changes): array
    {
        foreach ($changes as $key => $value) {
            if (is_array($value)) {
                $changes[$key] = self::redactChanges($value);

                continue;
            }

            if (is_string($value) && CredentialUrl::carries($value)) {
                $changes[$key] = CredentialUrl::redact($value);
            }
        }

        return $changes;
    }
}
