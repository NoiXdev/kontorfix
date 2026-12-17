<?php

namespace App\Http\Controllers\Admin;

use App\Enums\PackageType;
use App\Http\Controllers\Concerns\ScopesToAdministeredOrgs;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\MirrorSourceRequest;
use App\Models\MirrorSource;
use App\Models\Organization;
use App\Services\Scope\OrgScope;
use App\Support\CredentialUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manages reusable mirror sources — organization-scoped pointers at a foreign Composer/npm/
 * PyPI registry that packages can populate from. The org-level counterpart to
 * GitCredentialController, minus sharing: a mirror source belongs to exactly one
 * organization and is never usable by another (see MirrorSource's docblock). The auth token
 * is write-only from the UI (encrypted at rest, never returned).
 */
class MirrorSourceController extends Controller
{
    use ScopesToAdministeredOrgs;

    public function index(): Response
    {
        $scopedOrgIds = $this->scopedOrgIds();

        $sources = MirrorSource::with('organization:id,name')
            ->withCount('packages')
            ->whereIn('organization_id', $scopedOrgIds)
            ->orderBy('name')->get()
            ->map(fn (MirrorSource $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'type' => $s->type->value,
                'url' => CredentialUrl::redact($s->url),
                'has_auth' => (bool) $s->auth_token,
                'organization' => $s->organization?->name,
                'organization_id' => $s->organization_id,
                'packages_count' => $s->packages_count,
                'last_used_at' => $s->last_used_at?->diffForHumans(),
                // Raw ISO timestamp for sorting only — `last_used_at` above is a relative
                // string ("vor 3 Tagen") that Date.parse cannot read.
                'last_used_at_iso' => $s->last_used_at?->toIso8601String(),
            ]);

        return Inertia::render('admin/mirror-sources/Index', [
            'sources' => $sources,
            'organizations' => app(OrgScope::class)->organizations(),
            'types' => $this->typeOptions(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/mirror-sources/Create', [
            'organizations' => $this->scopedOrganizationOptions(),
            'types' => $this->typeOptions(),
        ]);
    }

    public function store(MirrorSourceRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $ownerOrganizationId = $this->resolveCreationOrg($data['organization_id'] ?? null);

        MirrorSource::create([
            'organization_id' => $ownerOrganizationId,
            'name' => $data['name'],
            'type' => $data['type'],
            'url' => $data['url'],
            'auth_token' => $data['auth_token'] ?? null ?: null,
        ]);

        // Explicitly to the index, not back(): the form lives on its own
        // `admin/mirror-sources/create` page, and back() would return there — to a freshly
        // emptied form that renders no `flash.success`. The index shows the new row and the
        // flash.
        return redirect()->route('admin.mirror-sources.index')->with('success', 'Mirror-Quelle gespeichert.');
    }

    public function edit(MirrorSource $mirrorSource): Response
    {
        $this->assertAdministersOrgInScope($mirrorSource->organization_id);

        // The stored token itself is deliberately excluded — it must never travel back to
        // the browser to pre-fill a field; the edit page's token input starts blank and
        // only a filled value replaces it.
        return Inertia::render('admin/mirror-sources/Edit', [
            'source' => [
                'id' => $mirrorSource->id,
                'name' => $mirrorSource->name,
                'type' => $mirrorSource->type->value,
                'url' => $mirrorSource->url,
                'has_auth' => (bool) $mirrorSource->auth_token,
                'packages_count' => $mirrorSource->packages()->count(),
                'organization_id' => $mirrorSource->organization_id,
            ],
            'organizations' => $this->scopedOrganizationOptions(),
            'types' => $this->typeOptions(),
        ]);
    }

    public function update(MirrorSourceRequest $request, MirrorSource $mirrorSource): RedirectResponse
    {
        $this->assertAdministersOrgInScope($mirrorSource->organization_id);

        $data = $request->validated();

        // Changing `type` while a package still points at this source makes MirrorImporter
        // dispatch on the PACKAGE's (unchanged) type against a feed that no longer matches —
        // every referencing package's next sync fails with a type mismatch
        // (assertMirrorSourceUsable() aborts 422 for exactly that shape on the write path
        // that assigns a source, but nothing previously stopped the source itself from
        // drifting out from under packages already assigned to it). Same-type resubmission
        // (the form posting back its own unchanged value) is not a change and stays allowed.
        if ($data['type'] !== $mirrorSource->type->value) {
            $packageCount = $mirrorSource->packages()->count();
            if ($packageCount > 0) {
                throw ValidationException::withMessages([
                    'type' => $packageCount === 1
                        ? 'Der Typ kann nicht geändert werden, solange 1 Paket diese Quelle nutzt.'
                        : "Der Typ kann nicht geändert werden, solange {$packageCount} Pakete diese Quelle nutzen.",
                ]);
            }
        }

        $mirrorSource->fill([
            'name' => $data['name'],
            'type' => $data['type'],
            'url' => $data['url'],
        ]);
        // A filled token replaces, else an explicit removal clears, else the stored one
        // stays. A new token sent together with the removal flag wins (the upstream rule).
        if (! empty($data['auth_token'])) {
            $mirrorSource->auth_token = $data['auth_token'];
        } elseif ($request->boolean('remove_auth_token')) {
            $mirrorSource->auth_token = null;
        }
        $mirrorSource->save();

        return back()->with('success', 'Mirror-Quelle aktualisiert.');
    }

    public function destroy(MirrorSource $mirrorSource): RedirectResponse
    {
        $this->assertAdministersOrgInScope($mirrorSource->organization_id);

        // Deletion is allowed even when packages still reference this source: the foreign
        // key is nullOnDelete (see the mirror_sources migration), so a referencing package
        // is orphaned rather than the delete being refused or cascading. The flash makes
        // that consequence explicit rather than silent.
        $mirrorSource->delete();

        return back()->with(
            'success',
            'Mirror-Quelle gelöscht. Pakete, die diese Quelle genutzt haben, schlagen bei ihrer nächsten Synchronisierung fehl, bis sie eine neue Quelle erhalten.'
        );
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    private function typeOptions(): array
    {
        return array_values(array_filter(
            PackageType::metadata(),
            fn (array $type) => $type['value'] !== PackageType::Docker->value,
        ));
    }

    /**
     * The organizations reachable from the create/edit page.
     *
     * @return array<int, array{id: string, name: string}>
     */
    private function scopedOrganizationOptions(): array
    {
        $scopedOrgIds = collect(app(OrgScope::class)->organizations())->pluck('id');

        return Organization::whereIn('id', $scopedOrgIds)->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Organization $o) => ['id' => $o->id, 'name' => $o->name])
            ->all();
    }
}
