<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Portal\PackageController;
use App\Http\Controllers\Portal\RegistryController;
use App\Http\Controllers\Portal\SetupController as PortalSetupController;
use App\Http\Controllers\Portal\TokenController;
use App\Http\Controllers\SetupController;
use App\Http\Middleware\ConfirmPasswordOnEmailChange;
use App\Http\Middleware\EnsureSetupIncomplete;
use App\Http\Middleware\EnsureSetupTokenPresented;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// First-run wizard. Sealed off by EnsureSetupIncomplete the moment any user exists,
// gated by EnsureSetupTokenPresented until the setup token has been presented, and
// throttled because it is an unauthenticated account-creating endpoint. Both gates sit
// on the group so that anything added here is closed by default; the order matters,
// because "already set up" (redirect) must stay distinguishable from "token missing"
// (403).
Route::middleware([EnsureSetupIncomplete::class, EnsureSetupTokenPresented::class])->group(function () {
    Route::get('setup', [SetupController::class, 'show'])->name('setup.show');
    // Presenting the token. A POST because the token is an instance-takeover secret and
    // a query string is copied into proxy logs, APM traces and browser history; the
    // throttle is defence in depth behind a 40-character random value.
    Route::post('setup/unlock', [SetupController::class, 'unlock'])
        ->middleware('throttle:10,1,setup-unlock')->name('setup.unlock');
    Route::post('setup', [SetupController::class, 'store'])
        ->middleware('throttle:10,1,setup-store')->name('setup.store');
    // Tighter limit than the wizard submit: this one actually sends mail.
    Route::post('setup/mail-test', [SetupController::class, 'testMail'])
        ->middleware('throttle:5,1,setup-mail-test')->name('setup.mail-test');
});

Route::get('/', function () {
    // Logged-in users don't see the marketing landing page, but their workspace.
    if (request()->user()) {
        return redirect()->route('dashboard');
    }

    return Inertia::render('Welcome');
})->name('home');

Route::get('dashboard', [DashboardController::class, 'index'])
    ->middleware(['auth', 'verified'])->name('dashboard');

// Registry surface: reachable by any organization admin/maintainer. Every controller
// here scopes its queries to the organizations the user may administer (intersected with
// the active sidebar scope) via the ScopesToAdministeredOrgs trait — so a customer-org
// admin only ever sees and touches their own registries, packages, tokens and domains.
Route::middleware(['auth', 'operator'])->prefix('admin')->name('admin.')->group(function () {
    Route::resource('packages', Admin\PackageController::class)->only(['index', 'create', 'store', 'destroy']);
    // Preview a repository (reachability + discovered name/description/versions) before
    // creating. Throttled: it shells out to git against a caller-named address and can hold
    // a worker for the full `ls-remote` timeout, so an unbudgeted loop parks the worker pool
    // — reachable by any Admin or Maintainer of any organization. The budget is per account
    // (the default key for an authenticated route), so one tenant cannot spend another's,
    // and 10/minute is far above what filling in the create dialog costs.
    Route::post('packages/probe', [Admin\PackageController::class, 'probe'])
        ->middleware('throttle:10,1,admin-packages-probe')->name('packages.probe');
    // Same job as the git probe above, for a mirror-mode package: confirm the named package
    // exists at the chosen MirrorSource before it is ever persisted. Throttled identically —
    // this too makes the instance dial an address the caller only indirectly controls.
    Route::post('packages/probe-mirror', [Admin\PackageController::class, 'probeMirror'])
        ->middleware('throttle:10,1,admin-packages-probe-mirror')->name('packages.probe-mirror');
    Route::get('packages/{package}', [Admin\PackageController::class, 'show'])->name('packages.show');
    // Just the sync status, polled by the detail page with a backoff until it turns
    // terminal. It exists because the `PackageSynced` broadcast can only reach a browser
    // that has already subscribed, and creation redirects here the instant the job is
    // dispatched — see PackageController::syncStatus() for the full reasoning.
    Route::get('packages/{package}/sync-status', [Admin\PackageController::class, 'syncStatus'])->name('packages.sync-status');
    // Edit a package's repository source (URL, private-repo credential/token).
    Route::put('packages/{package}', [Admin\PackageController::class, 'update'])->name('packages.update');
    // Mark/unmark a package as abandoned. Split from the repository-source update above:
    // that one carries credential-retarget logic abandonment has nothing to do with.
    Route::put('packages/{package}/abandonment', [Admin\PackageController::class, 'abandonment'])->name('packages.abandonment');
    // Mark/unmark a package as shared, gated by the `share-packages` ability. Split from
    // the actions above for the same reason abandonment is: an unrelated concern with its
    // own authorization rule, not a fragment of the repository-source update.
    Route::put('packages/{package}/shared', [Admin\PackageController::class, 'shared'])->name('packages.shared');
    // Re-queue a sync for a git-sourced package; refused (409) for a publish-based one.
    Route::post('packages/{package}/resync', [Admin\PackageController::class, 'resync'])->name('packages.resync');
    // "Jetzt prüfen": queue an on-demand vulnerability scan for one manifest (see
    // Admin\ScanController::store()). Inside this existing admin group, whose name prefix
    // supplies the `admin.` — so the route name is `admin.packages.scan`.
    Route::post('packages/{package}/scan', [Admin\ScanController::class, 'store'])->name('packages.scan');
    // The package page's own "Freigaben" tab: the same three assignment writes
    // GroupController offers from the registry side, reached here from the package's own
    // detail page instead. `group_id` travels in store()'s body (the row does not exist
    // yet); update()/destroy() name the registry in the URL (it already does). Every
    // guard — target-group scope, shared-package ownership, the same-name shadow check,
    // bounds validation — lives in AssignmentWriter itself; see PackageAssignmentController.
    Route::post('packages/{package}/assignments', [Admin\PackageAssignmentController::class, 'store'])
        ->name('packages.assignments.store');
    Route::put('packages/{package}/assignments/{group}', [Admin\PackageAssignmentController::class, 'update'])
        ->name('packages.assignments.update');
    Route::delete('packages/{package}/assignments/{group}', [Admin\PackageAssignmentController::class, 'destroy'])
        ->name('packages.assignments.destroy');
    // The org-wide licence behind both entry points (package page and customer page).
    // Keyed by organization + package, because that pair IS the licence's identity.
    // Deliberately grouped here, beside packages/{package}/assignments, rather than
    // beside the rest of `organizations.*` in the super-only group below: licensing a
    // shared package is the same class of act as assigning one, reachable by any
    // operator-org admin/maintainer, not only a super-admin. Moving these into the
    // super group would quietly take the capability away from operator-org
    // maintainers, who pass canAdministerConsole() but are not super-admins.
    // Read-only: what a proposed window would do, before it is written. See preview().
    Route::post('organizations/{organization}/licences/preview', [Admin\OrganizationPackageController::class, 'preview'])
        ->name('organizations.licences.preview');
    Route::post('organizations/{organization}/licences', [Admin\OrganizationPackageController::class, 'store'])
        ->name('organizations.licences.store');
    Route::put('organizations/{organization}/licences/{package}', [Admin\OrganizationPackageController::class, 'update'])
        ->name('organizations.licences.update');
    Route::delete('organizations/{organization}/licences/{package}', [Admin\OrganizationPackageController::class, 'destroy'])
        ->name('organizations.licences.destroy');
    Route::resource('groups', Admin\GroupController::class)->only(['index', 'store', 'destroy']);
    Route::get('groups/{group}', [Admin\GroupController::class, 'show'])->name('groups.show');
    Route::put('groups/{group}', [Admin\GroupController::class, 'update'])->name('groups.update');
    // Assign/remove packages directly from the registry (group) view.
    Route::post('groups/{group}/packages', [Admin\GroupController::class, 'attachPackages'])->name('groups.packages.store');
    // The assignment itself, not its membership: `group_package.available_until` makes a
    // share time-limited. A seventh writer of that pivot table, and the first that changes
    // no membership — see GroupController::updateAssignment() for why it still has to ask
    // SharedAssignment.
    Route::put('groups/{group}/packages/{package}', [Admin\GroupController::class, 'updateAssignment'])->name('groups.packages.update');
    Route::delete('groups/{group}/packages/{package}', [Admin\GroupController::class, 'detachPackage'])->name('groups.packages.destroy');
    // The per-registry blocking threshold and grace period (Task 6), and the read-only
    // preview of what a proposed setting would do before it is saved. Deliberately NOT
    // gated on `kontorfix.scanner.enabled` — see ScanController::update()/preview() — so an
    // operator can configure a threshold before switching scanning on instance-wide.
    Route::put('groups/{group}/scan-blocking', [Admin\ScanController::class, 'update'])->name('groups.scan-blocking');
    // Throttled like `packages.retention.preview` below, and for the same reason: aborting
    // the client fetch does not stop the PHP request already running, so an unthrottled
    // debounced editor can still drive `ScanBlockGuard::preview()`'s findings query plus an
    // OciTag query to completion once per keystroke burst. The budget is per account, so one
    // tenant cannot spend another's.
    Route::post('groups/{group}/scan-preview', [Admin\ScanController::class, 'preview'])
        ->middleware('throttle:10,1,admin-groups-scan-preview')->name('groups.scan-preview');
    Route::get('package-search', Admin\PackageSearchController::class)->name('package-search');
    Route::get('search', Admin\GlobalSearchController::class)->name('search');
    Route::resource('tokens', Admin\TokenController::class)->only(['index', 'destroy']);
    // The create page is gated too, so the form never loses typed input to a confirmation
    // that only comes up on submit.
    Route::get('tokens/create', [Admin\TokenController::class, 'create'])
        ->middleware('password.confirm')->name('tokens.create');
    // Minting is gated like `settings/tokens`: the same RegistryToken::issue() hands out a
    // long-lived bearer credential that outlives the session, so a stolen session alone
    // must not produce one. Listing and revoking stay ungated — revocation must never be
    // harder than issuance. On refusal the operator is returned to the form page.
    Route::post('tokens', [Admin\TokenController::class, 'store'])
        ->middleware('password.confirm')->name('tokens.store');
    Route::resource('upstreams', Admin\UpstreamController::class)->only(['index', 'create', 'store', 'edit', 'update', 'destroy']);
    Route::resource('domains', Admin\DomainController::class)->only(['index', 'destroy']);
    // Reusable git access tokens (for syncing private repositories), org-scoped.
    Route::resource('git-credentials', Admin\GitCredentialController::class)->only(['index', 'create', 'store', 'edit', 'update', 'destroy']);
    // Dials a repository host the caller names, with the stored token: throttled like
    // `packages.probe` above, per user, so one tenant cannot spend another's allowance.
    Route::post('git-credentials/{gitCredential}/test', [Admin\GitCredentialController::class, 'test'])
        ->middleware('throttle:10,1,admin-git-credentials-test')->name('git-credentials.test');
    // Reusable, org-scoped pointers at a foreign Composer/npm/PyPI registry that packages
    // can mirror from. No sharing (unlike git-credentials) — a mirror source belongs to
    // exactly one organization.
    Route::resource('mirror-sources', Admin\MirrorSourceController::class)->only(['index', 'create', 'store', 'edit', 'update', 'destroy']);
    // Switch the active organization scope (sidebar). Clamped server-side to the orgs the
    // user administers, so it can filter/redirect context but never widen access.
    Route::post('scope', Admin\ScopeController::class)->name('scope.set');

    // Which retention rules govern a repository is the owning organization's decision —
    // the operator decision that made the instance default a default rather than a
    // mandate. The controller scopes to the caller's own packages, and a non-super caller
    // may select only PUBLISHED (global) policies; unpublished ones stay the operator's.
    // The policy listing is here for the same reason: org admins see the published
    // policies read-only, while creating, editing, publishing and deleting stay in the
    // super group below.
    Route::get('retention-policies', [Admin\RetentionPolicyController::class, 'index'])
        ->name('retention-policies.index');
    Route::put('packages/{package}/retention', [Admin\PackageController::class, 'updateRetention'])
        ->name('packages.retention.update');
    Route::post('packages/{package}/retention/apply', [Admin\PackageController::class, 'applyRetention'])
        ->name('packages.retention.apply');
    // The inline-rules editor's live preview: the UNSAVED rules tried against this package
    // itself, same org-scoped boundary as the two routes above. JSON, not Inertia, for the
    // same reason the policy form's preview is: a page visit would discard the unsaved
    // rules it exists to try out. Throttled like `packages.probe` above: the debounced
    // editor can still fire one request per keystroke burst, and the budget is per account
    // so one tenant cannot spend another's.
    Route::post('packages/{package}/retention/preview', [Admin\PackageController::class, 'previewRetention'])
        ->middleware('throttle:10,1,admin-packages-retention-preview')->name('packages.retention.preview');
});

// Instance-wide administration: only the global super-admin. Global system config, OIDC,
// storage/mail and instance health genuinely have no per-organization dimension. Outgoing
// webhooks and notification recipients DO carry an organization (WebhookController,
// NotificationRecipientController) and are filtered by the active sidebar scope like the
// operator group above; incoming webhooks have no organization column at all and stay
// instance-wide. The user and robot directories are listed instance-wide by default but
// narrow to the active scope's organization when one is selected. The organization
// directory stays instance-wide: a customer list narrowed to one customer answers nothing
// (V90).
Route::middleware(['auth', 'super'])->prefix('admin')->name('admin.')->group(function () {
    // Attaching a registry hostname is instance-wide, not per-organization: `domains.hostname`
    // is globally unique and the row alone decides whose packages are served at that host
    // (ResolveRegistryContext). The application cannot prove that a caller controls a DNS
    // name, so a customer-org admin claiming one would permanently deny it to another tenant
    // and — once that tenant's DNS points here — serve their own packages under it. Listing
    // and DETACHING stay with the owning organization (routes/web.php above): removal must
    // never be harder than creation, or a mistaken attachment needs an operator to undo.
    Route::post('domains', [Admin\DomainController::class, 'store'])->name('domains.store');

    // Declared before the resource below: the resource registers no `show`, so the only GET
    // under a webhook is `webhooks/{webhook}/edit`, two segments deep, and nothing collides
    // with the literal `create` today. The order still guards against a show route being
    // added later without the same care `packages/{package}` needed.
    Route::get('webhooks/create', [Admin\WebhookController::class, 'create'])->name('webhooks.create');
    Route::resource('webhooks', Admin\WebhookController::class)->only(['index', 'store', 'edit', 'update', 'destroy']);
    Route::patch('webhooks/{webhook}/enabled', [Admin\WebhookController::class, 'toggle'])->name('webhooks.toggle');
    // Both queue an outbound request to an operator-chosen URL, so they are throttled.
    Route::post('webhooks/{webhook}/test', [Admin\WebhookController::class, 'test'])
        ->middleware('throttle:10,1,admin-webhooks-test')->name('webhooks.test');
    Route::post('webhook-deliveries/{delivery}/redeliver', [Admin\WebhookController::class, 'redeliver'])
        ->middleware('throttle:10,1,admin-webhook-deliveries-redeliver')->name('webhook-deliveries.redeliver');
    // Failure-digest recipients: same shape as outgoing webhooks — a per-organization
    // subscriber with an events array — so the route order follows the same guard.
    Route::get('notification-recipients/create', [Admin\NotificationRecipientController::class, 'create'])->name('notification-recipients.create');
    Route::resource('notification-recipients', Admin\NotificationRecipientController::class)->only(['index', 'store', 'update', 'destroy']);
    // Incoming webhook endpoints (per-source secret + URL) and audit.
    Route::get('incoming-webhooks/create', [Admin\WebhookController::class, 'createIncoming'])->name('incoming-webhooks.create');
    Route::post('incoming-webhooks', [Admin\WebhookController::class, 'storeIncoming'])->name('incoming-webhooks.store');
    Route::post('incoming-webhooks/{incoming}/regenerate', [Admin\WebhookController::class, 'regenerateIncoming'])->name('incoming-webhooks.regenerate');
    Route::delete('incoming-webhooks/{incoming}', [Admin\WebhookController::class, 'destroyIncoming'])->name('incoming-webhooks.destroy');
    Route::patch('incoming-webhooks/{incoming}/enabled', [Admin\WebhookController::class, 'toggleIncoming'])->name('incoming-webhooks.toggle');
    Route::get('status', [Admin\StatusController::class, 'index'])->name('status');

    Route::resource('oidc', Admin\OidcProviderController::class)->only(['index', 'create', 'store', 'edit', 'update', 'destroy'])->parameters(['oidc' => 'provider']);
    // Dials an issuer the caller names, so it is throttled like `packages.probe` above: the
    // budget is per account, so one operator cannot spend another's, and 10/minute is far
    // above what filling in the form costs.
    Route::post('oidc/discover', [Admin\OidcProviderController::class, 'discover'])
        ->middleware('throttle:10,1,admin-oidc-discover')->name('oidc.discover');
    Route::patch('oidc/{provider}/trust', [Admin\OidcProviderController::class, 'trust'])->name('oidc.trust');
    // Rotating a secret must not cost the provider's SSO identities — see rotateSecret().
    Route::patch('oidc/{provider}/secret', [Admin\OidcProviderController::class, 'rotateSecret'])->name('oidc.secret');

    Route::get('system', [Admin\SystemController::class, 'show'])->name('system.show');
    Route::put('system', [Admin\SystemController::class, 'update'])->name('system.update');

    // Retention policies are instance-wide like the system settings beside them: they are
    // operator-defined rule sets with no per-organization dimension, and assigning one must
    // not be a lever a customer-org admin can pull to opt a package out of the instance
    // default — the default would then be a suggestion, not a default. The extra routes:
    // dry-run is the report over every package the SAVED policy governs, preview evaluates
    // the UNSAVED rules currently in the editor form, apply is the manual run behind the
    // confirmation dialog. `preview` is declared before the resource for the same
    // literal-vs-parameter reason webhooks/create is above.
    Route::post('retention-policies/preview', [Admin\RetentionPolicyController::class, 'preview'])
        ->name('retention-policies.preview');
    // index is NOT here: org admins may see the published (global) policies read-only, so
    // the listing lives in the operator group below; every mutating route stays super.
    Route::resource('retention-policies', Admin\RetentionPolicyController::class)
        ->only(['create', 'store', 'edit', 'update', 'destroy']);
    Route::get('retention-policies/{retention_policy}/dry-run', [Admin\RetentionPolicyController::class, 'dryRun'])
        ->name('retention-policies.dry-run');
    Route::post('retention-policies/{retention_policy}/apply', [Admin\RetentionPolicyController::class, 'apply'])
        ->name('retention-policies.apply');

    // The storage sweeper's view and its manual trigger. Instance-wide like the sweep
    // itself: the reachability graph spans organizations, so no per-organization slice of
    // this page would mean anything.
    Route::get('oci/sweeper', [Admin\OciSweeperController::class, 'show'])->name('oci.sweeper');
    Route::post('oci/sweeper', [Admin\OciSweeperController::class, 'run'])->name('oci.sweeper.run');

    // Global audit log (Spatie activitylog). Scoped views are reached via query params.
    Route::get('activity', [Admin\ActivityController::class, 'index'])->name('activity.index');

    Route::get('storage', [Admin\StorageController::class, 'show'])->name('storage.show');
    Route::put('storage', [Admin\StorageController::class, 'update'])->name('storage.update');
    // Both probes dial a host the caller names, so they are throttled per account: far over
    // what filling in the form costs. Each has its own key; a plain `throttle:N,M` shares one
    // per-user bucket with every other plain throttle route, `oidc.discover` included.
    Route::post('storage/test', [Admin\StorageController::class, 'test'])
        ->middleware('throttle:10,1,admin-storage-test')->name('storage.test');

    Route::get('mail', [Admin\MailController::class, 'show'])->name('mail.show');
    Route::put('mail', [Admin\MailController::class, 'update'])->name('mail.update');
    Route::post('mail/test', [Admin\MailController::class, 'test'])
        ->middleware('throttle:5,1,admin-mail-test')->name('mail.test');

    Route::resource('organizations', Admin\OrganizationController::class)->only(['index', 'show', 'store', 'update', 'destroy'])->parameters(['organizations' => 'organization']);
    // Per-organization registry-type availability (restrict within the instance ceiling).
    Route::put('organizations/{organization}/registry-types', [Admin\OrganizationController::class, 'updateRegistryTypes'])->name('organizations.registry-types.update');
    // Grant/revoke additional organization access from the organization view.
    Route::post('organizations/{organization}/members', [Admin\OrganizationController::class, 'attachMember'])->name('organizations.members.store');
    Route::delete('organizations/{organization}/members/{user}', [Admin\OrganizationController::class, 'detachMember'])->name('organizations.members.destroy');
    Route::put('organizations/{organization}/members/{user}', [Admin\OrganizationController::class, 'updateMember'])->name('organizations.members.update');

    // Moving somebody else's address is the same takeover primitive as moving your own
    // (PATCH /settings/profile carries the identical middleware): the address is the
    // account's reset channel, so whoever redirects it owns the account afterwards and
    // keeps it after their own access is revoked. The middleware engages only when the
    // address actually changes, so role and organization edits are untouched — this is
    // not the whole `super` group being gated, it is the one field that outlives the gate.
    Route::resource('users', Admin\UserController::class)->only(['index', 'create', 'store', 'edit', 'destroy']);
    Route::match(['put', 'patch'], 'users/{user}', [Admin\UserController::class, 'update'])
        ->middleware(ConfirmPasswordOnEmailChange::class)
        ->name('users.update');
    Route::post('users/{user}/invite', [Admin\UserController::class, 'invite'])->name('users.invite');
    // Grant/revoke additional organization access from the user view.
    Route::post('users/{user}/organizations', [Admin\UserController::class, 'attachOrganization'])->name('users.organizations.store');
    Route::delete('users/{user}/organizations/{organization}', [Admin\UserController::class, 'detachOrganization'])->name('users.organizations.destroy');
    Route::put('users/{user}/organizations/{organization}', [Admin\UserController::class, 'updateOrganization'])->name('users.organizations.update');

    Route::get('robots', [Admin\RobotController::class, 'index'])->name('robots.index');
    Route::post('robots', [Admin\RobotController::class, 'store'])->name('robots.store');
    // Same class of credential as `settings/api-keys`, so the same gate: an API key for a
    // robot is a standalone, long-lived bearer token with the robot's full reach.
    Route::post('robots/{user}/keys', [Admin\RobotController::class, 'issueKey'])
        ->middleware('password.confirm')->name('robots.keys.store');
    // No password gate: revoking narrows access, like `settings/api-keys` destroy.
    Route::delete('robots/{user}/keys/{apiKey}', [Admin\RobotController::class, 'revokeKey'])->name('robots.keys.destroy');
    Route::delete('robots/{user}', [Admin\RobotController::class, 'destroy'])->name('robots.destroy');
});

// The old address is not a second way in; it resolves the signed-in user's own portal and
// hands off to the gate below. Named, so that the surfaces with no organization in hand
// (the sidebar, the dashboard) can point at it without assembling a path.
Route::middleware(['auth', 'verified'])
    ->get('/portal', [PackageController::class, 'home'])->name('portal.home');

Route::middleware(['auth', 'verified', 'portal.context'])
    ->prefix('/c/{orgSlug}')->where(['orgSlug' => '[a-z0-9-]+'])
    ->name('portal.')->group(function () {
        Route::get('/', [PackageController::class, 'index'])->name('packages.index');
        Route::get('registries', [RegistryController::class, 'index'])->name('registries.index');
        Route::get('registries/{group}', [RegistryController::class, 'show'])->name('registries.show');
        Route::get('registries/{group}/packages/{package}', [RegistryController::class, 'showPackage'])->name('registries.package');
        // Task 7: the organization-wide Einrichtung tab, addressed as its own page rather
        // than a tab of `registries.show` — it has no single group to key a URL off, and
        // its snippet set (SetupSnippetBuilder::forOrganization()) is a different payload
        // entirely, not a per-group one with a wider token.
        Route::get('setup', [PortalSetupController::class, 'show'])->name('setup');
        // The portal mints exactly the credential `settings/tokens` mints, so it carries the
        // same `password.confirm` gate — gating one surface and not the other would only tell
        // a session thief which URL to use. `destroy` stays ungated so that revoking a token
        // is never harder than minting one.
        Route::post('tokens', [TokenController::class, 'store'])
            ->middleware('password.confirm')->name('tokens.store');
        Route::delete('tokens/{token}', [TokenController::class, 'destroy'])->name('tokens.destroy');
    });

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
