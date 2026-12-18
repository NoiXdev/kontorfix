<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ActivityPresenter;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Activitylog\Models\Activity;

class ActivityController extends Controller
{
    // The sort column never comes from the request — only a key that selects one. This
    // route takes untrusted query-string values and is not throttled, and this controller
    // already carries the scar from that class of input on `subject_id`/`causer` above:
    // a malformed value reached a Postgres uuid comparison, raised SQLSTATE[22P02], and
    // because nothing rendered the error every request appended a stack trace *with its
    // bound parameters* to an unrotated log. An unknown key here falls back to the
    // existing default order rather than raising. `causer` and `subject` are relations,
    // not plain columns on this table, so they are left out rather than reached for via
    // a join.
    private const SORTABLE = [
        'created_at' => 'created_at',
        'log_name' => 'log_name',
        'description' => 'description',
    ];

    // The page size is a whitelist for the same reason the sort column is one: the value
    // arrives in the query string of an unthrottled route, and `->paginate($raw)` would
    // let a caller ask Postgres for 100000 rows — and, through `->through()`, ask the
    // presenter to build 100000 arrays — per request. An unlisted value falls back to the
    // default rather than raising, so a stale or hand-edited link still renders a page.
    private const PAGE_SIZES = [25, 50, 100];

    private const DEFAULT_PAGE_SIZE = 50;

    // Every log name the application writes: the `LogsActivity` models (Group and Domain
    // share `registry`) plus the two written by hand through `activity('oci')` in
    // OciSweeper and `activity('retention')` in RetentionRunner.
    private const LOG_NAMES = ['organization', 'registry', 'package', 'user', 'oci', 'retention'];

    /**
     * Global audit log with optional scoping to a subject (org/registry/package) or a
     * causer (user). The same endpoint backs the "view activity" links on the detail
     * pages by passing subject_type/subject_id or causer.
     */
    public function index(Request $request): Response
    {
        $log = $request->query('log');
        $subjectType = $request->query('subject_type');
        $subjectId = $request->query('subject_id');
        $causer = $request->query('causer');
        $sort = (string) $request->query('sort', '');
        $direction = $request->query('direction') === 'desc' ? 'desc' : 'asc';
        $sorted = isset(self::SORTABLE[$sort]);

        // `ctype_digit` before the cast, not `(int)` alone: casting turns "25abc" into a
        // valid 25 and `?per_page[]=…` (an array) into a 1, so the guard would be deciding
        // on a number the request never contained. is_string also keeps the array shape out.
        $requestedSize = $request->query('per_page');
        $perPage = is_string($requestedSize) && ctype_digit($requestedSize) && in_array((int) $requestedSize, self::PAGE_SIZES, true)
            ? (int) $requestedSize
            : self::DEFAULT_PAGE_SIZE;

        $activities = Activity::query()
            ->with(['causer', 'subject'])
            ->when(is_string($log) && $log !== '', fn ($q) => $q->where('log_name', $log))
            ->when(is_string($subjectType) && $subjectType !== '', fn ($q) => $q->where('subject_type', $this->qualify($subjectType)))
            // Both ids are plain query-string values landing on a Postgres `uuid`
            // comparison, where a malformed one raised an unrendered SQLSTATE[22P02] —
            // a 500 whose stack trace, with the bound parameters, went to an unrotated
            // log. Str::isUuid decides it rather than a character class: `[0-9a-fA-F-]{36}`
            // was tried twice on this branch and 36 dashes satisfy it. An id that cannot
            // exist selects nothing, so the log comes back empty rather than unfiltered.
            ->when(is_string($subjectId) && $subjectId !== '', fn ($q) => Str::isUuid($subjectId)
                ? $q->where('subject_id', $subjectId)
                : $q->whereRaw('1 = 0'))
            ->when(is_string($causer) && $causer !== '', fn ($q) => Str::isUuid($causer)
                ? $q->where('causer_id', $causer)
                : $q->whereRaw('1 = 0'))
            ->when(
                $sorted,
                fn ($query) => $query->orderBy(self::SORTABLE[$sort], $direction),
                fn ($query) => $query->latest('id'),
            )
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (Activity $a) => ActivityPresenter::present($a, true));

        return Inertia::render('admin/activity/Index', [
            'activities' => $activities,
            'filters' => [
                'log' => $log,
                'subject_type' => $subjectType,
                'subject_id' => $subjectId,
                'causer' => $causer,
                'sort' => $sorted ? $sort : null,
                // The direction that was applied, not the one that was asked for. The
                // fallback branch above orders `latest('id')` — newest first — so reporting
                // the raw `asc` default had the timeline's direction toggle offering
                // "Älteste zuerst" while showing the newest entries first.
                'direction' => $sorted ? $direction : 'desc',
                'per_page' => $perPage,
            ],
            'logNames' => self::LOG_NAMES,
            'scope' => $this->scope($subjectType, $subjectId, $causer),
            // The offered sizes come from the same constant the guard above validates
            // against, so the selector cannot offer an option the server would reject.
            'pageSizes' => self::PAGE_SIZES,
        ]);
    }

    /**
     * Names what the view is scoped to. Both values are untrusted query-string input, so an
     * unknown class or a malformed id yields no label rather than an error, and only a
     * class that is an Eloquent model is ever asked for a row.
     *
     * @return array{subject: array{type: string, label: string|null}|null, causer: array{id: string, name: string|null}|null}
     */
    private function scope(mixed $subjectType, mixed $subjectId, mixed $causer): array
    {
        $subject = null;
        if (is_string($subjectType) && $subjectType !== '') {
            $class = $this->qualify($subjectType);
            $label = null;

            // Only application models: a vendor model such as Pivot or the Activity model
            // itself passes the Model check but has no table or a non-UUID key, and find()
            // would raise.
            if (is_string($subjectId) && Str::isUuid($subjectId)
                && str_starts_with($class, 'App\\Models\\')
                && class_exists($class) && is_subclass_of($class, Model::class)) {
                $model = $class::query()->find($subjectId);
                $label = $model?->getAttribute('name') ?? $model?->getKey();
            }

            $subject = ['type' => class_basename($class), 'label' => $label];
        }

        $person = null;
        if (is_string($causer) && Str::isUuid($causer)) {
            $person = ['id' => $causer, 'name' => User::find($causer)?->name];
        }

        return ['subject' => $subject, 'causer' => $person];
    }

    private function qualify(string $short): string
    {
        // Accept both the short ("Package") and fully-qualified subject type.
        return str_contains($short, '\\') ? $short : 'App\\Models\\'.$short;
    }
}
