<?php

namespace App\Http\Controllers;

use App\Enums\PackageType;
use App\Enums\SyncStatus;
use App\Http\Controllers\Concerns\ScopesToAdministeredOrgs;
use App\Http\Controllers\Portal\PackageController as PortalPackageController;
use App\Models\Domain;
use App\Models\Group;
use App\Models\Organization;
use App\Models\Package;
use App\Models\PackageVersion;
use App\Models\RegistryToken;
use App\Models\Upstream;
use App\Services\Scope\OrgScope;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    use ScopesToAdministeredOrgs;

    public function index(Request $request): Response|RedirectResponse
    {
        // Anyone without console access (plain members) belongs in the portal. Which portal
        // that is — their own organization, or the "not assigned yet" page for an account
        // that has none — is GET /portal's question, answered there and only there rather
        // than re-derived here from a `->organization` that is allowed to be null.
        if (! $request->user()->canAdministerConsole()) {
            return app(PortalPackageController::class)->home($request);
        }

        $scope = app(OrgScope::class);
        $orgIds = $this->scopedOrgIds();
        // Every stat is scoped to the organizations in the active scope, so an org admin
        // only ever sees their own numbers. The registries in scope drive the package,
        // version, domain and upstream rollups below.
        $groupIds = $this->scopeGroupQuery(Group::query())->pluck('id');
        $packageIds = $this->scopePackageQuery(Package::query())->pluck('id');

        /** @var array<string,int> $byStatus */
        $byStatus = Package::query()
            ->whereKey($packageIds)
            ->selectRaw('sync_status, count(*) as c')
            ->groupBy('sync_status')
            ->pluck('c', 'sync_status')
            ->all();

        // The failed-jobs queue is instance-wide infrastructure, not per-organization. Only the
        // instance view (a super-admin on all organizations) gets a figure; null = not this
        // viewer's to see, which is different from 0 = nothing failed.
        $failedJobs = null;
        if ($scope->spansAllOrganizations()) {
            $failedJobs = 0;
            try {
                $failedJobs = DB::table('failed_jobs')->count();
            } catch (\Throwable) {
                // Table may be missing — fall back to 0.
            }
        }

        /** @var array<string,int> $countsByType */
        $countsByType = Package::query()
            ->whereKey($packageIds)
            ->selectRaw('type, count(*) as c')
            ->groupBy('type')
            ->pluck('c', 'type')
            ->all();
        $byType = [];
        foreach (PackageType::cases() as $type) {
            $count = (int) ($countsByType[$type->value] ?? 0);
            if ($count > 0) {
                $byType[$type->value] = $count;
            }
        }

        $spansAll = $scope->spansAllOrganizations();
        $scopeNames = $spansAll
            ? []
            : Organization::query()->whereIn('id', $orgIds)->orderBy('name')->pluck('name')->all();

        return Inertia::render('Dashboard', [
            'scope' => [
                'all' => $spansAll,
                'count' => $spansAll ? Organization::count() : count($scopeNames),
                'names' => $scopeNames,
            ],
            'stats' => [
                'packages' => $packageIds->count(),
                'composer' => Package::whereKey($packageIds)->where('type', PackageType::Composer)->count(),
                'npm' => Package::whereKey($packageIds)->where('type', PackageType::Npm)->count(),
                'versions' => PackageVersion::whereIn('package_id', $packageIds)->count(),
                'groups' => $groupIds->count(),
                'tokens' => RegistryToken::notRevoked()->whereIn('organization_id', $orgIds)->count(),
                'domains' => Domain::whereIn('group_id', $groupIds)->count(),
                'upstreams' => Upstream::whereIn('group_id', $groupIds)->count(),
                'byType' => $byType,
                'failedJobs' => $failedJobs,
                'sync' => [
                    'synced' => (int) ($byStatus[SyncStatus::Synced->value] ?? 0),
                    'syncing' => (int) ($byStatus[SyncStatus::Syncing->value] ?? 0),
                    'pending' => (int) ($byStatus[SyncStatus::Pending->value] ?? 0),
                    'failed' => (int) ($byStatus[SyncStatus::Failed->value] ?? 0),
                ],
            ],
            'recent' => Package::query()
                ->whereKey($packageIds)
                ->whereNotNull('synced_at')
                ->latest('synced_at')
                ->limit(6)
                ->get(['id', 'name', 'type', 'sync_status', 'synced_at'])
                ->map(fn (Package $p) => [
                    'id' => $p->id,
                    'name' => $p->name,
                    'type' => $p->type->value,
                    'status' => $p->sync_status->value,
                    'synced_at' => $p->synced_at?->diffForHumans(),
                    'synced_at_exact' => $p->synced_at?->toIso8601String(),
                ]),
            // The failed-packages widget: the most recently broken syncs in scope, with
            // the error so the cause is visible without opening each package.
            'failedPackages' => Package::query()
                ->whereKey($packageIds)
                ->where('sync_status', SyncStatus::Failed->value)
                ->latest('synced_at')
                ->limit(6)
                ->get(['id', 'name', 'type', 'sync_error', 'synced_at'])
                ->map(fn (Package $p) => [
                    'id' => $p->id,
                    'name' => $p->name,
                    'type' => $p->type->value,
                    'error' => $p->sync_error,
                    'synced_at' => $p->synced_at?->diffForHumans(),
                    'synced_at_exact' => $p->synced_at?->toIso8601String(),
                ]),
        ]);
    }
}
