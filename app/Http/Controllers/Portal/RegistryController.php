<?php

namespace App\Http\Controllers\Portal;

use App\Enums\PackageType;
use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\OciTag;
use App\Models\Package;
use App\Models\PackageVersion;
use App\Models\RegistryToken;
use App\Services\Oci\Retention\RetentionRunner;
use App\Services\Package\PackageDependencies;
use App\Services\Portal\PortalContext;
use App\Services\Registry\RegistryTypeService;
use App\Services\Registry\RegistryUrl;
use App\Services\Registry\SetupSnippetBuilder;
use App\Services\RegistryAccessService;
use App\Services\Scanner\ScanCardPresenter;
use App\Services\Vcs\ReadmeRenderer;
use App\Support\HistoryEncryption;
use App\Support\VersionOrder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class RegistryController extends Controller
{
    public function __construct(
        private RegistryUrl $url,
        private SetupSnippetBuilder $snippets,
        private PackageDependencies $dependencies,
        // What the registry ACTUALLY SERVES, for every `in_force` on these pages. The pages
        // used to ask Group::assignedPackages(), which is the expiry predicate ALONE; this
        // service adds the own-or-shared constraint, and the portal's landing page has always
        // decided `in_force` through it. A package the operator un-shared is lapsed for one
        // and in force for the other — two pages of one portal disagreeing about what the
        // registry serves, which is the exact defect `in_force` exists to prevent.
        private RegistryAccessService $access,
        // Which ecosystems the Einrichtung tab offers. The instance-wide ceiling
        // intersected with the organization's own restriction — what this registry MAY
        // serve, never what its packages happen to be.
        private RegistryTypeService $types,
    ) {}

    public function index(Request $request): Response
    {
        $organization = PortalContext::get($request);

        // The organization the URL addresses, not every organization the viewer belongs to.
        // Merging their memberships was the only answer available while the portal had a
        // single address (/portal); with /c/{orgSlug} it made the address a lie — a viewer
        // with two memberships saw the same merged list under both slugs, and an operator
        // looking at a customer's portal saw their own registries listed inside it. The
        // other organization's registries did not disappear: they live at its own slug.
        $groups = $organization->groups()
            // groups.portal_enabled: whether this registry appears in the portal. The
            // organization-level switch that decides whether there is a portal at all is a
            // different question, and ResolvePortalContext already answered it.
            ->where('portal_enabled', true)
            // `organization` too: RegistryUrl::path() reads its slug, and this is a loop.
            ->with(['domains', 'organization'])
            ->withCount('packages')
            ->orderBy('name')
            ->get();

        return Inertia::render('portal/Registries', [
            'orgSlug' => $organization->slug,
            'registries' => $groups->map(fn (Group $g) => [
                'id' => $g->id,
                'name' => $g->name,
                'slug' => $g->slug,
                'url' => $this->url->base($g),
                // TWO NUMBERS, because the card and the registry page answer two different
                // questions and used to answer them with one number. `served_count` is what
                // this registry actually delivers — the customer's answer to "what is in
                // here", and a count that included what the registry 404s would be wrong.
                // `assigned_count` is how many rows the registry page will list, since that
                // page now shows lapsed assignments instead of hiding them. They differ
                // exactly when something has lapsed, and the card says so rather than
                // printing "1 Paket" above a page with two rows.
                //
                // packagesFor() per registry, not a withCount() with the predicate spelled
                // out again here: it is the one statement of what a registry serves, and
                // PortalPackages::for() already reads it in a loop over the same groups.
                'served_count' => $this->access->packagesFor($g)->count(),
                'assigned_count' => $g->packages_count,
            ]),
        ]);
    }

    public function show(Request $request, Group $group): Response
    {
        HistoryEncryption::applyFor($request);

        $organization = PortalContext::get($request);
        // `groups.portal_enabled` — whether this registry appears in the portal at all, the
        // same predicate index() and PortalPackages ask of the same column.
        //
        // BEFORE authorize(), and that ordering is the whole point. This is not an
        // authorization question: it is a property of the SURFACE rather than of the viewer,
        // so a hidden registry is absent for everybody and the answer must not depend on who
        // asks. Placed after the policy it could only ever fire for the one population the
        // policy does not refuse — super-admins, whom AppServiceProvider's Gate::before waves
        // past every policy — and the same URL then had two answers for one surface property:
        // 403 for a member, 404 for a super-admin. Asked first, everybody gets the same one.
        //
        // 404, not 403: a registry the portal does not show is one the portal does not have.
        //
        // GroupPolicy::view() keeps its own portal_enabled clause, but it is no longer the
        // last line on any path and this comment used to say that it was. TokenController::
        // store() authorizes 'view' on a group without passing through either of these
        // actions, and it used to leave the question to the policy — which made minting the
        // one surface where a super-admin, waved past the policy, could reach a hidden
        // registry. It states the rule itself now, so all three call sites ask it here,
        // ahead of authorize(), and no route reaches the policy's clause at all. The clause
        // stays because it is true at the policy's own level of abstraction, and it is kept
        // honest by GroupPolicyTest calling view() directly rather than by any route.
        abort_unless($group->portal_enabled, 404);
        $this->authorize('view', $group);
        // The address has to BIND. GroupPolicy::view() asks only whether the viewer belongs
        // to the group's organization, never whether the group belongs to the organization
        // the URL names — so a member of both A and B was served B's registry, B's setup
        // snippets and B's package list under /c/A, with `orgSlug` = A in every link and
        // breadcrumb on the page. An operator account, which may open any customer's portal,
        // could reach any customer's registry from inside any other one.
        //
        // 403 and not 404: the uniform-404 rule protects organization SLUGS from being
        // enumerated one response code at a time, and this compares UUIDs a guesser does not
        // have. It is also the answer PortalIsolationTest and RegistryPortalTest already
        // expect for a foreign registry.
        abort_unless($group->organization_id === $organization->id, 403);
        $group->load(['domains', 'organization']);

        // Load versions descending by released_at and pick the newest one in PHP —
        // NO limit(1) in the eager load (that would constrain across all packages, not per package).
        // Qualify columns because of the belongsToMany join (packages.*), to avoid ambiguity.
        // The full (unpaginated) list is sent to the client, which does its own
        // search/type filtering via useTableState (prefix 'pkg') — no server-side
        // pre-filter here, so there is no bare q/type param that could silently and
        // invisibly narrow the list with no way to see or reset it from the UI.
        //
        // Every assignment, each saying whether the registry still serves it — the shape
        // Admin\GroupController::assignedPackagePayload() sends, so the operator and the
        // customer read one answer. Hiding a lapsed row was the previous answer, taken while
        // the portal had no way to describe one; a customer whose build 404s then arrived at
        // a page that did not list the package at all, which reads as "never there" rather
        // than as "it lapsed". The row is shown and marked instead.
        //
        // `in_force` comes from RegistryAccessService — the single statement of what a
        // registry serves, and the one the registry endpoints themselves answer by. NOT from
        // Group::assignedPackages(): that relation carries the expiry predicate alone, while
        // what is served is expiry AND own-or-shared. A package the operator un-shared has no
        // date at all, so an expiry-only answer calls it in force and offers an install
        // snippet that 404s — while /c/{org} calls the same package lapsed, because
        // PortalPackages has always asked this service. NOT from comparing `available_until`
        // here either: a second statement of the rule is what this avoids.
        $inForce = $this->access->packagesFor($group)->keyBy('id');

        $packages = $group->packages()
            ->with(['versions' => fn ($q) => $q->orderByDesc('released_at')])
            ->orderBy('packages.name')
            ->get();

        $dockerTags = $this->newestTags($packages);

        return Inertia::render('portal/Registry', [
            'orgSlug' => $organization->slug,
            'registry' => [
                'id' => $group->id,
                'name' => $group->name,
                'slug' => $group->slug,
                'url' => $this->url->base($group),
            ],
            'snippets' => $this->snippets->for($group),
            // The setup steps the page offers. Derived from the ORGANIZATION's effective
            // types, not from `$packages` — the page used to compute
            // `[...new Set(packages.map(p => p.type))]` for itself, so a registry with no
            // packages showed no instructions at all. For images that is the normal first
            // state: nobody pushes a first image into a registry whose address is written
            // nowhere.
            'types' => $this->types->effectiveFor($organization),
            'packages' => $packages->map(fn (Package $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'type' => $p->type->value,
                'description' => $p->description,
                'latest_version' => $p->versions->first()?->version_pretty,
                // The two flags portalPackages.ts turns into row markers, under the names it
                // reads them by — the page renders the same badges as portal/Packages.vue
                // through the same module rather than a second copy of the rule.
                'shared' => $p->shared,
                'in_force' => $inForce->has($p->id),
                // The Installation column (plate 5), addressed at THIS registry — the same
                // SetupSnippetBuilder the Einrichtung tab above it is built from, so the two
                // tabs of one page cannot point a customer at different addresses.
                //
                // NULL FOR A LAPSED ASSIGNMENT, and null on the server rather than merely
                // hidden in the template: the command that would be printed there answers
                // 404, and a payload that carries it is one careless `v-if` away from being
                // rendered. The row shows the reason instead — the rule portal/Package.vue
                // has followed since lapsed assignments became visible at all.
                'install' => $inForce->has($p->id)
                    ? $this->snippets->installCommand($group, $p->type, $p->name, $dockerTags[$p->id] ?? null)
                    : null,
            ]),
            'tokens' => $group->tokens()->notRevoked()->where('user_id', $request->user()->id)->latest()->get()->map(fn (RegistryToken $t) => [
                'id' => $t->id,
                'name' => $t->name,
                'ability' => $t->ability->value,
                'last_used_at' => $t->last_used_at?->diffForHumans(),
                // Raw ISO timestamp for sorting only — `last_used_at` above is a relative
                // string ("vor 3 Tagen") that Date.parse cannot read, so the display value
                // and the sort value have to travel separately.
                'last_used_at_iso' => $t->last_used_at?->toIso8601String(),
            ]),
        ]);
    }

    public function showPackage(Request $request, Group $group, Package $package): Response
    {
        $organization = PortalContext::get($request);
        // Refuses a registry the portal does not show, before the policy and for the same
        // reason show() gives: the answer must not depend on who is asking.
        abort_unless($group->portal_enabled, 404);
        $this->authorize('view', $group);
        // Binds the address to the registry — see show(), which carries the reasoning.
        abort_unless($group->organization_id === $organization->id, 403);
        // packages(), not assignedPackages(): the question here is whether this registry has
        // this assignment AT ALL. A package assigned to no registry still 404s — that is a
        // guessed URL, and the customer has nothing to be told about it. A lapsed one is a
        // different case: the customer's build is failing on exactly this package, and the
        // page they reach for the explanation used to answer 404 as well, which explains
        // nothing. It is served, with `in_force` false, and says why.
        abort_unless($group->packages()->whereKey($package->id)->exists(), 404);

        // packageBelongsToGroup(), the same service show() asks: what the registry serves,
        // not merely what has not expired.
        $inForce = $this->access->packageBelongsToGroup($group, $package);

        $package->load('versions');
        $package->setRelation('versions', VersionOrder::sort($package->versions));

        // The registry's address is read below (and by SetupSnippetBuilder) from `domains`
        // and `organization` — loaded here rather than assumed present, since this action
        // (unlike show()) never eager-loads them itself.
        $group->loadMissing(['domains', 'organization']);
        // ONE SOURCE. This used to come from PackageType::installHint(), which knew the
        // ecosystem and nothing about the registry serving it, so the customer was handed
        // `pip install kernmodul` — a command that does not fail, it fetches whatever PyPI
        // has under that name. The builder that already computes this registry's address for
        // the Einrichtung tab computes the command too.
        //
        // Withheld entirely when the registry no longer serves the assignment: the page
        // prints the reason in its place, and a command that answers 404 is worse than none.
        $install = $inForce
            ? $this->snippets->installCommand($group, $package->type, $package->name, $this->newestTag($package))
            : null;

        return Inertia::render('portal/Package', [
            'orgSlug' => $organization->slug,
            'registry' => [
                'id' => $group->id,
                'name' => $group->name,
                'slug' => $group->slug,
                'url' => $this->url->base($group),
                // What a `docker login` addresses — named by the prerequisite line above a
                // Docker repository's pull command (plate 4). RegistryUrl::dockerHost(), the
                // same method the Einrichtung tab's Docker step is built from; never the
                // `url` above, which is a scheme-carrying base URL no Docker client accepts.
                'docker_host' => $this->url->dockerHost($group),
            ],
            'package' => [
                // The page's breadcrumb links to the package's own address, so it needs the
                // id the URL is built from.
                'id' => $package->id,
                'type' => $package->type->value,
                'name' => $package->name,
                'description' => $package->description,
                'readme_html' => ReadmeRenderer::isBlank($package->readme_html) ? null : $package->readme_html,
                'sync_status' => $package->sync_status->value,
                'abandoned_at' => $package->abandoned_at?->toDateString(),
                'replacement_package' => $package->replacement_package,
                'abandonment_reason' => $package->abandonment_reason,
                // The customer sees the same findings the operator does, for their own
                // images. They are the ones pulling it, and a registry that knows what is
                // inside an image while the person running it does not is not doing the job.
                'scan' => $this->scanFor($package, $group),
            ],
            'versions' => $package->versions->map(fn (PackageVersion $v) => [
                'version' => $v->version_pretty ?? $v->version,
                'released_at' => $v->released_at?->toDateString(),
                'dependencies' => $this->dependencies->for($package->type, $v->metadata ?? []),
            ]),
            // WHAT A DOCKER REPOSITORY HAS INSTEAD OF VERSIONS. `versions` above is empty for
            // every one of them — the OCI push path writes an `oci_tags` row and never a
            // `package_versions` one — so the page's list said "Noch keine Versionen verfügbar."
            // under repositories with tags in them, permanently. It renders these instead
            // (plate 4: "statt einer Versionsliste steht darunter die Tag-Tabelle").
            //
            // Empty, not queried at all, for the other three types: an `oci_tags` row cannot
            // exist for them, so the query would be a guaranteed-empty round trip.
            //
            // ORDERED BY OciTag::scopeInPullOrder(), the SAME clause newestTag() below reads —
            // not a second clause that agrees with it. The tag named in the pull command above
            // the table is therefore the table's first row, which is the one consistency a
            // reader can check at a glance; two separate clauses made that claim true only
            // until one of them was edited, which is exactly what happened. The digest comes
            // from the manifest relation, eager-loaded so a repository with many tags costs
            // two queries.
            'tags' => $package->type === PackageType::Docker
                ? $package->ociTags()->with('manifest')->inPullOrder()->get()
                    ->map(fn (OciTag $t): array => [
                        'name' => $t->name,
                        'digest' => $t->manifest?->digest,
                        'updated_at' => $t->updated_at?->diffForHumans(),
                    ])->values()
                : collect(),
            'install' => $install,
            // Whether this registry still serves the package. The page replaces the install
            // snippet with the explanation when it does not — offering a command that
            // answers 404 is worse than saying nothing.
            'in_force' => $inForce,
            'retention' => $this->retentionFor($package),
            // Whether the "Schwachstellen" card has anything to show at all — the same
            // switch the admin Docker page's `scan_enabled` reads. Without it, an instance
            // with scanning switched off would show every Docker repository a permanent
            // "Noch nicht geprüft" card that implies a check is merely pending, rather than
            // hiding the section the way the admin page already does.
            'scan_enabled' => (bool) config('kontorfix.scanner.enabled', false),
        ]);
    }

    /**
     * The customer's view of this repository's verdict.
     *
     * The tag a `docker pull` names is the one this answers for — the same first row
     * OciTag::scopeInPullOrder() produces and the same one the install snippet above the
     * table prints, so the card and the command cannot describe different images.
     *
     * Null for a non-Docker package and for a repository with no verdict; the page says
     * "noch nicht geprüft" from that, never "keine Funde".
     *
     * @return array<string, mixed>|null
     */
    private function scanFor(Package $package, Group $group): ?array
    {
        if ($package->type !== PackageType::Docker) {
            return null;
        }

        $tag = $package->ociTags()->with('manifest')->inPullOrder()->first();

        if ($tag?->manifest === null) {
            return null;
        }

        // $forCustomer: true — this card reaches a customer, so the operator-internal
        // scanner identity and any raw failure text are withheld (see ScanCardPresenter's
        // own doc on why); the admin Docker page below calls the same method without it.
        return app(ScanCardPresenter::class)
            ->forManifests(collect([$tag->manifest]), $group, forCustomer: true)[$tag->manifest->id] ?? null;
    }

    /**
     * What the customer may know about retention: the resolved policy's name, its rules in
     * the SAME words the operator's dry run uses (RetentionRule::describe() — one string,
     * so the two surfaces cannot drift), and the tags the next run would remove. Read-only
     * is the whole of the permission — no selector, no trigger, and no catalogue of the
     * instance's other policies.
     *
     * Null only for a non-Docker package (retention operates on tags). For a Docker
     * repository with no resolved policy the shape is PRESENT with policy_name null: the
     * page renders "es wird nichts entfernt" from it, because an absent section would be
     * indistinguishable from one that failed to load.
     *
     * @return array{policy_name: string|null, rules: list<string>, removals: list<array{name: string, pushed_at: string|null}>}|null
     */
    private function retentionFor(Package $package): ?array
    {
        if ($package->type !== PackageType::Docker) {
            return null;
        }

        $report = app(RetentionRunner::class)->dryRun($package);

        if ($report === null) {
            return ['policy_name' => null, 'rules' => [], 'removals' => []];
        }

        return [
            // label(), not a policy name: inline rules have no policy row, and the
            // customer still deserves to see what governs their repository.
            'policy_name' => $report->resolution->label(),
            'rules' => $report->resolution->describedRules(),
            // Only the removals, not every decision: the customer's question is "what will
            // disappear, and do I still need it" — pull or re-tag before the next run.
            'removals' => array_map(fn ($decision): array => [
                'name' => $decision->tag->name,
                'pushed_at' => $decision->tag->pushed_at?->toDateTimeString(),
            ], $report->removed()),
        ];
    }

    /**
     * The tag a `docker pull` should name for one repository, or null.
     *
     * Null for every type but Docker, and null for a Docker repository nothing has been
     * pushed to yet — `installCommand()` then prints `docker pull <host>/<repo>`, which is a
     * real command (Docker reads it as `:latest`) rather than a placeholder the reader has to
     * edit. Tags are `oci_tags` rows and NOT `package_versions`: the OCI push path never
     * writes a version row, so `$package->versions` is empty for every Docker repository and
     * asking it would silently produce the untagged form for a repository that has tags.
     *
     * WHICH tag is OciTag::scopeInPullOrder()'s answer, taken as its first row — the same
     * scope the `tags` payload above orders the table by, so the command and the table's
     * first row cannot name two different tags. The reasoning for each clause is stated
     * there, once.
     */
    private function newestTag(Package $package): ?string
    {
        if ($package->type !== PackageType::Docker) {
            return null;
        }

        return $package->ociTags()->inPullOrder()->value('name');
    }

    /**
     * The same answer for a whole page of rows, in ONE query rather than one per row.
     *
     * OciTag::scopeInPullOrder() again — the identical clause, NOT a mirrored copy of it. It
     * used to be spelled here inverted (`latest` last, both other clauses ascending) so that
     * `pluck`'s last-row-wins landed on the row newestTag() would have returned; that made
     * this a second statement of the ordering, which has to be re-inverted by hand every time
     * the first one changes. `unique()` keeps the FIRST row per package instead, so the rows
     * can arrive in the one order every other caller reads them in.
     *
     * Restricted to the Docker rows, so a registry without any runs no query worth the name.
     *
     * @param  EloquentCollection<int, Package>  $packages
     * @return Collection<string, string>
     */
    private function newestTags(EloquentCollection $packages): Collection
    {
        $dockerIds = $packages->where('type', PackageType::Docker)->pluck('id');

        if ($dockerIds->isEmpty()) {
            return collect();
        }

        return OciTag::query()
            ->whereIn('package_id', $dockerIds)
            ->inPullOrder()
            ->get(['package_id', 'name'])
            ->unique('package_id')
            ->pluck('name', 'package_id');
    }
}
