# brix group 6b: Admin, Verwaltung (Kunden, Nutzer, Robots, OIDC-Provider) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the pages below on brix from the approved mockups, with the owner-approved decisions V70–V91 and the controller rulings:
- `admin/organizations/{Index,Show}` (Show becomes URL tabs);
- `admin/users/{Index,Create,Edit}`;
- `admin/robots/Index`;
- `admin/oidc/{Index,Create}` and the new `admin/oidc/Edit`.

**Architecture:**
- **Backend first, in four tasks, each with Pest.**
  - People (V71, V83): humans only in the user directory and on the customer page; the last-super-admin guard counts humans; an additive `invitation_sent_at` column drives `invitation_pending`.
  - Customers (V73 ruling, V75, V80, V90): `organizations.update` also takes `enabled_registry_types` through shared clamp code; the delete refusal names what is left; membership roles change in place on both sides; the scope comment is fixed.
  - Robots (V72, V84): key list per robot, a revoke route, the TTL ceiling as a prop and beside the key flash.
  - OIDC (V70, V75, V87, V88): edit page and `update`, `identities_count`, redirect URIs from the server, a throttled discovery.
- **Then one shared-helpers task:** `useConfirmVisit` learns to show the server's own refusal, a URL param mirror, role labels, a plural helper, the shared `SecretReveal` part, and one licence-preview transport used by both hosts (V91).
- **Then one task per page or tab cluster**, nav and terminology, and a whole-group check. Copy and pure logic go into tested `.ts` modules next to the pages: `organizations/organizations.ts`, `users/users.ts`, `robots/robots.ts`, `oidc/oidc.ts` (proposals-6b "No screen", inventory §9 item 14).
- **Existing modules keep every export unchanged:** `userForm.ts`, `oidcForm.ts` (types may gain fields), `ociAutoCreate.ts`, `packages/partials/lizenzEditor.ts`, `portal/portalTokens.ts`. `LizenzEditor.vue` stays as it is.
- **Console toasts already exist** (ShellToasts). No page mounts a toast; error toasts use brix `toast.error`.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- page: PageHeader, Card, Badge, Callout, EmptyState, Tooltip, StatusDot, RelativeTime, Tabs, DescriptionList;
- tables: DataTable (`expandedKeys`, `rowActions`), RowActions, FilterBar, SearchField, SearchSelect, SelectField, ResultCount;
- forms: FormField, Input, Select, SegmentedChoice, RadioGroup, Switch, Checkbox, Button, SaveBar;
- copy: CopyField, CopyButton;
- dialogs: Dialog, ConfirmDialog.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 6, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-6-admin-access/inventory-b-admin.md`. §9 is the contract checklist; §0.1 the routes; §10 P1–P24 map to V74–V91.
**Approved mockups:** `.superpowers/brainstorm/11801-1797572701/content/admin-6b1.html` (Kunden list, Kunde tabs) and `admin-6b2.html` (Nutzer, Robots, OIDC-Provider). Screens are named below by their mockup caption.
**Decisions:** `.superpowers/sdd/group-6-admin-access/decisions.md` (V70–V73 scope, V74–V91 all approved incl. V80 and V83, the "Controller rulings" block); details per V in `proposals-6b.md`. Earlier decisions V1–V69 hold.
**Pattern code (already on brix, from group 6a):**
- `composables/{useHeldFlash,useToggleVisit,useConfirmVisit,useUrlTab,useTableState}.ts` (`FILTER_ALL`, opt-in filter `default`), `composables/previewTransport.ts` (`postJson`, `postPreviewJson`), `lib/{counts,copyLabels,dates}.ts` (`packageCount`, `COPY_LABELS_DE`, `formatDay`, `formatDateTime`), `app/Http/Requests/Admin/SetEnabledRequest.php`, `ScopesToAdministeredOrgs`;
- `pages/admin/webhooks/partials/WebhookReveal.vue` + `revealHandoff.ts`: reveal that scrolls into view and takes focus, ordered after a closing dialog;
- `pages/admin/tokens/partials/RevokeTokenDialog.vue`, `upstreams/partials/DeleteUpstreamDialog.vue`: ConfirmDialog + `useConfirmVisit`, words in their own ref.

Paths below are relative to the repo root for PHP and to `resources/js/` for the frontend.

## Global Constraints

- **Contract.**
  - Inertia names, routes, verbs and flash keys (`success`, `plainApiKey`) of inventory §0.1 and every prop of §1–§7 stay. Props, routes and one flash key (`apiKeyIssued`, Task 3) are only added; the additions are listed per backend task.
  - Props narrow on purpose (V71): `users` on users Index, and `users`, `members`, `assignableUsers` on organizations Show carry humans only. Users routes `edit`, `update`, `invite` answer 404 for a robot.
  - One server message changes on purpose (V75/V89): the org-delete refusal names what is left. The member-attach sentence „Dieser Nutzer gehört bereits fest zu dieser Organisation.“ stays (the approved mockup shows it; it names the user's home organization, which V89 keeps as „Organisation“).
  - The API (`routes/api.php`, `Api/V1/*`) keeps its routes and payloads. Only its last-super-admin guard switches to the shared human count, because V71 names the guard, not one controller (Task 1).
  - Server flags (`is_operator`, `is_super_admin`, `invitation_pending`, `overridden`, `expired`, `status`, `enabled`, `trusts_email_claim`) are never re-derived in the browser.
  - A changed test says why in its commit body.
- **Copy.**
  - Template-only strings of a rebuilt page move unchanged into that page's module (inventory §9 item 14), unless a V-decision or the mockup changes them.
  - Changes by decision: V89 — „Kunden“ in nav, title and crumbs; sentences on the customer page say „dieser Kunde“ or nothing instead of „diese Organisation“; „Organisation“ stays for a user's organization; „Weitere Orgs“ becomes „Weitere Organisationen“; nav „OIDC / SSO“ becomes „OIDC-Provider“. V75 — confirm questions become dialog titles with subject and description. V85 — the Secret column goes.
  - New copy is the mockup's, verbatim, in a `.ts` module with a vitest and no brix value import. Where the mockup shows no text for a state the plan needs (0 or 1 of something, a refusal sentence), the plan's sentence is marked "plan copy" and named in the task report.
  - German, formal register („Sie“).
- **Colours.** In a file a task rebuilds, theme roles only: no raw palette (`emerald-*`, `red-*`), no hex, no `copper`/`verdigris`, no `border-sidebar-border/…`, no `bg-muted/30|50`, no hand-styled native inputs, radios or checkboxes, no shadcn `@/components/ui/*`, no `InputError` (brix `FormField` error). `text-destructive` is allowed for plain danger text. Light-mode text reaches 4.5:1. Badge tones: „Betreiber“ `brand`, „Kunde“ neutral (V89); „Aktiv“ success, „Erlaubt“ and „Vertraut“ warning, off states neutral (V85); „Super-Admin“ `info` with `ShieldCheck`.
- **lib modules.** `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`. Icons come from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`. Copy buttons and the key reveal sit inside `components/kontorfix/LabelScope.vue` with `COPY_LABELS_DE`. SaveBar and RowActions use the German catalogue as is.
- **brix tables.** `TableCell`/`TableHead` default to `whitespace-nowrap`; long cells (issuer, e-mail, redirect URI, slug paths, licence package names) get `class="whitespace-normal [overflow-wrap:break-word]"` (not `anywhere`, which collapses an auto-layout column to min-content; a flex item also needs `min-w-0`). Never `break-all`. A revoked key row is greyed inside each cell slot (`text-muted-foreground`), as 6a's tokens.
- **brix dialogs.**
  - Every former `window.confirm` (6) and the `window.prompt` become `ConfirmDialog` with `useConfirmVisit`, or a brix `Dialog` where the content needs fields or rows (slug change, key issue, secret rotation, discovery overwrite).
  - Words live in their own ref, taken when the dialog opens; `open` is a separate boolean (the `DeleteUpstreamDialog.vue` pattern). A secondary line from the mockup is the first sentence of `description`.
  - ConfirmDialog has only `default | danger` tones and no slot. The mockup's „Schließen“-only refusal state is drawn as ConfirmDialog with the `error` in place and both buttons; note the gap in the report.
  - On the robots page, which holds a reveal, every mutating visit passes `preserveState: true` (V56).
- **brix gaps.** No `node_modules` patches. A gap becomes a small kontorfix part plus a note in the task report.
- **Shared parts stay intact in their other hosts.** A task touching one names its hosts in the report:
  - `useConfirmVisit` (domains, upstreams, retention, sweeper, tokens, git-credentials, mirror-sources, webhooks, recipients): Task 5 adds an opt-in `errorKeys`; without it the behaviour is byte-for-byte as before;
  - `LizenzEditor.vue` + `lizenzEditor.ts` (organizations Show, `packages/partials/Freigaben.vue`): read only; both hosts move to one preview composable (Task 5);
  - `previewTransport.ts`: read only;
  - `settings/ApiKeys.vue` (group 8) keeps its own callout and the `plainApiKey` flash; `SecretReveal.vue` is new and must not need anything ApiKeys lacks;
  - `lib/consoleNav.ts` (both shells), `portalTokens.ts` (read only), `lib/dates.ts`, `lib/counts.ts` (additions only);
  - old `components/kontorfix/DataTable.vue` (still used by `settings/AccessTokens`, `settings/ApiKeys`): do not delete.
- **Not in scope:**
  - `settings/ApiKeys.vue` (group 8 adopts `SecretReveal`);
  - the invitation link's 60-minute expiry (`config/auth.php`; proposals-6b V83 note): unchanged, no decision;
  - a `throttle` on `organizations.licences.preview`;
  - scope narrowing of the Kunden list (V90 keeps it instance-wide).
- **Gates**, in order:
  - after creating files: `ddev mutagen sync`;
  - `ddev exec npx vitest run <path> </dev/null` per touched module, the whole suite in Task 16;
  - `ddev exec npm run types`, then `lint:check`, `check:props`, `build`;
  - when PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse`, and the touched Pest files via `ddev exec php artisan test --filter=… </dev/null`;
  - Pest runs serially, never `--parallel`.
- **Commits.**
  - Conventional Commits, one per task, on branch `feat/brix-admin-manage` cut from `main`.
  - Body lines at most 100 characters; footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **The last human super-admin stays.** A global robot no longer props up the count: demoting or deleting the last human super-admin is refused in the console and through the API, while a global robot itself can still be removed. Owner: Task 1 (Pest), Task 10 (the refusal in the row and in the dialog).
2. **A declined slug change sends nothing, and one „Speichern“ changes nothing it was not asked to.** „Abbrechen“ in „Slug ändern?“ leaves the form dirty and posts nothing. Saving the Einstellungen tab with every type checked keeps an inheriting customer at `null`, and a save that only touches the name does not turn inheritance into an explicit list. Owner: Task 2 (Pest), Task 7 (vitest).
3. **The robot key survives the password check and the list.** A key POST without a fresh confirmation lands on the confirm page and comes back to `/admin/robots?key={id}`; the dialog reopens with the typed name; the new key stays until „Ich habe den Key gespeichert“, through revoke, delete and filter visits. Owner: Task 3 (Pest), Task 12 (vitest).
4. **Discovery never silently overwrites typed endpoints.** Empty or equal fields fill without asking; a filled field with another value opens „Eingetragene Endpunkte ersetzen?“; „Behalten“ keeps exactly the typed values; `userinfo_endpoint` missing from discovery counts as a difference. Owner: Task 14 (vitest).
5. **Detach revokes tokens, a role change does not.** Removing a membership (either side) still calls `revokeUnentitled`, and the dialog says so; changing a member's role in place (V80) keeps the person's personal tokens. Owner: Task 2 (Pest), Tasks 9 and 11 (dialog words).

---

### Task 1: Backend for V71 (humans only, last human super-admin) and V83 (open invitation)

**Files:**
- Create: `database/migrations/2026_12_18_000001_add_invitation_sent_at_to_users_table.php`, `app/Listeners/ClearOpenInvitation.php`, `tests/Feature/Admin/HumanDirectoryTest.php`
- Modify: `app/Models/User.php`, `app/Http/Controllers/Admin/UserController.php`, `app/Http/Controllers/Api/V1/UserController.php` (guard only), `app/Http/Controllers/Admin/OrganizationController.php` (`show` only), `app/Providers/AppServiceProvider.php`
- Test: `tests/Feature/Admin/UserAdminTest.php`, `UserInvitationTest.php`, `UserInvitationFlowTest.php`, `tests/Feature/Api/UserRobotApiTest.php`

**Interfaces (Produces):**
- **Migration:** `users.invitation_sent_at` nullable timestamp, additive; `down()` drops it.
- **`User`:** cast `invitation_sent_at` → `datetime` (not fillable; written with `forceFill`).
  - `scopeHumans(Builder $query): void` → `account_type = human`.
  - `public static function effectiveHumanSuperAdminCount(): int` → humans with `isSuperAdmin()`. Docblock: robots sign in by API key only, so a global robot must not keep the console reachable (V71).
  - `hasOpenInvitation(): bool` → `invitation_sent_at !== null`.
- **`Admin\UserController`:**
  - `index`: `User::humans()`; each row gains `invitation_pending` (`hasOpenInvitation()`). The scope narrowing stays.
  - `edit`, `update`, `invite`: `abort_if($user->isRobot(), 404)` first.
  - `store` without password and `invite`: `forceFill(['invitation_sent_at' => now()])->save()` before `notify`.
  - The guard in `update` and `destroy`: `! $user->isRobot() && $user->isSuperAdmin() && … User::effectiveHumanSuperAdminCount() <= 1`. The private `effectiveSuperAdminCount()` goes.
- **`Api\V1\UserController`:** the same two guards through `User::effectiveHumanSuperAdminCount()` and `! $user->isRobot()`; its private count goes; messages and keys unchanged.
- **`OrganizationController@show`:** `users`, `members` and `assignableUsers` add `->where('account_type', AccountType::Human)` (via `humans()` where the builder is a `User` query).
- **`ClearOpenInvitation::handle(PasswordReset $event): void`**: for a `User`, sets `invitation_sent_at` to null. Registered in `AppServiceProvider` beside the other `Event::listen` calls.

- [ ] Pest, failing first:
  - `HumanDirectoryTest`:
    - „lists only people in the user directory“: a robot in the operator org → `admin/users/Index` `users` has no row with the robot's id.
    - „keeps robots off the customer page's people lists“: a robot whose home org is `$org`, a robot attached as member, a robot of another org → `users`, `members`, `assignableUsers` contain none of the three ids.
    - „answers 404 for a robot on the user pages“: GET `users/{robot}/edit`, PUT `users/{robot}` `{name: 'x'}`, POST `users/{robot}/invite` → 404 each.
  - `UserAdminTest`: „refuses to demote the last human super-admin although a global robot exists“: `User::factory()->robot()` with `is_super_admin: true`; PUT own `role: member` → `assertSessionHasErrors('user')`, role still `Admin`. (The console cannot reach a delete of the last human super-admin by anyone but that person, whom the self rule stops first; the delete case runs through the API below.)
  - `UserRobotApiTest`:
    - „refuses to delete the last human super-admin via api although a global robot exists“: a global robot with a write API key deletes the only human super-admin → 422, `errors.user.0` „Der letzte Super-Admin kann nicht gelöscht werden.“, user still there.
    - „deletes a global robot while one human super-admin remains“: the human admin's API key deletes the global robot → success, robot gone.
  - `UserInvitationTest`:
    - store without password → `fresh()->invitation_sent_at` not null; index row `invitation_pending` true.
    - store with password → `invitation_sent_at` null, `invitation_pending` false.
    - invite on a human whose column is null → set, flash „Einladung erneut gesendet.“.
  - `UserInvitationFlowTest`: „clears the open invitation when the password is set“: invite, take the token from `Notification::fake()`'s `UserInvitation`, POST `/reset-password` → `fresh()->invitation_sent_at` null.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `HumanDirectory`, `UserAdmin`, `UserInvitation`, `UserInvitationFlow`, `UserOrganization`, `UserDirectoryOrgScope`, `OrganizationAdmin`, `UserRobotApi`, `OperatorBoundary`, `AdminMutationAuthorizationE2E`, `PasswordReset`.
- [ ] Commit `feat(admin): keep robots out of the people lists and record open invitations`. Body: why the API guard changes with the console (V71).

### Task 2: Backend for V73 ruling, V75 (org-delete refusal), V80 and V90

**Files:**
- Create: `app/Http/Requests/Admin/UpdateMembershipRoleRequest.php`
- Modify: `app/Services/Registry/RegistryTypeService.php`, `app/Http/Controllers/Admin/OrganizationController.php`, `app/Http/Requests/Admin/UpdateOrganizationRequest.php`, `app/Http/Controllers/Admin/UserController.php`, `routes/web.php` (super group: two routes, the comment at `:193-194`)
- Test: `tests/Feature/Admin/RegistryTypeManagementTest.php`, `OrganizationAdminTest.php`, `OrganizationDeletionTest.php`, `UserOrganizationTest.php`

**Interfaces (Produces):**
- **`RegistryTypeService::clampForOrganization(array $selected): ?array`** — intersects with `globalTypes()`, unique, values; null when it equals the ceiling. Docblock carries the two comments now in `updateRegistryTypes`. `updateRegistryTypes` calls it (flash unchanged; the route stays for compatibility).
- **`UpdateOrganizationRequest`:** `'enabled_registry_types' => ['sometimes', 'array']`, `'enabled_registry_types.*' => [Rule::enum(PackageType::class)]`. Absent leaves the column alone.
- **`OrganizationController@update`:** when `enabled_registry_types` is in `validated()`, store `clampForOrganization(...)` inside the slug-guard closure; flash unchanged.
- **`OrganizationController@destroy`:** same conditions, message from `private function deletionRefusal(Organization $organization): ?string`:
  - operator → `{name} ist der Betreiber und lässt sich nicht löschen.` (plan copy);
  - else, when anything is left → `{name} lässt sich nicht löschen. Es gehören noch {parts} dazu. Entfernen Sie diese zuerst.`, parts in the order Registries, Nutzer, Pakete, only non-zero, singular `1 Registry` / `1 Nutzer` / `1 Paket`, plural `{n} Registries` / `{n} Nutzer` / `{n} Pakete`, joined with „, “ and a final „ und “.
- **`UpdateMembershipRoleRequest`:** `'role' => ['required', Rule::enum(UserRole::class)]`.
- **Routes (super group):**
  - `PUT admin/organizations/{organization}/members/{user}` → `OrganizationController@updateMember`, `admin.organizations.members.update`;
  - `PUT admin/users/{user}/organizations/{organization}` → `UserController@updateOrganization`, `admin.users.organizations.update`.
- **`updateMember(UpdateMembershipRoleRequest, Organization, User)`** and **`updateOrganization(UpdateMembershipRoleRequest, User, Organization)`**: 404 unless the pivot row exists; `updateExistingPivot(…, ['role' => …])`; no token revocation (docblock points at `UserController@update`'s reasoning). Flash `{user}: Rolle {Label}.` resp. `{organization}: Rolle {Label}.` with Label Admin/Maintainer/Member (`ucfirst` of the value).
- **`routes/web.php:193-194`:** „The user and robot directories are listed instance-wide by default but narrow to the active scope's organization when one is selected. The organization directory stays instance-wide: a customer list narrowed to one customer answers nothing (V90).“

- [ ] Pest, failing first:
  - `RegistryTypeManagementTest`:
    - „saves registry types through the organization update“: PUT `organizations.update` with the full settings payload and `enabled_registry_types: ['composer']` → `fresh()->enabled_registry_types` `['composer']`, flash `Kunde {name} aktualisiert.`.
    - „keeps an inheriting organization inheriting on a full save“: org with null, PUT with every global type → still null.
    - „leaves the types alone when the update omits them“: org with `['npm']`, PUT without the key → still `['npm']`.
    - „clamps on the update path too“: a type outside the ceiling is dropped; the existing `:125` case still passes through `registry-types.update`.
  - `OrganizationAdminTest`: „lists every organization whatever the scope“ (V90): scoped to `$org` via `OrgScope`, `admin/organizations/Index` still `has('organizations', Organization::count())`.
  - `OrganizationAdminTest` `:58` and `OrganizationDeletionTest`: assert the exact sentence, e.g. 3 packages only → `errors.organization` „Wendt & Söhne lässt sich nicht löschen. Es gehören noch 3 Pakete dazu. Entfernen Sie diese zuerst.“; 1 registry + 2 users → „… Es gehören noch 1 Registry und 2 Nutzer dazu. …“; operator → the operator sentence. Say in the body why (V75).
  - `UserOrganizationTest`:
    - „changes a member's role in place from the organization view“: PUT `role: maintainer` → pivot role `maintainer`, flash `{name}: Rolle Maintainer.`; a non-member → 404; `role: 'owner'` → error on `role`.
    - „changes a membership role in place from the user view“: the twin, flash `{org}: Rolle Admin.`.
    - „keeps personal tokens when a member's role changes“: a personal token for that org survives (`revoked_at` null) a change to `member`.
    - „revokes unentitled personal tokens when a member is detached“: the same token after `members.destroy` has `revoked_at` set (pins the dialog's sentence).
- [ ] Implement. Run Pint, PHPStan, and the Pest files `RegistryTypeManagement`, `OrganizationAdmin`, `OrganizationDeletion`, `OrganizationSlugEdit`, `OrganizationCadence`, `OrganizationAutoCreate`, `UserOrganization`, `TokenDeprovisioning`, `PortalContext`.
- [ ] Commit `feat(admin): one customer save, named delete refusals and member roles in place`.

### Task 3: Backend for V72 (robot keys) and V84 (TTL ceiling, detour)

**Files:**
- Modify: `app/Http/Controllers/Admin/RobotController.php`, `app/Http/Middleware/HandleInertiaRequests.php` (flash), `resources/js/types/index.ts` (flash type), `routes/web.php` (robots block)
- Test: `tests/Feature/Admin/RobotManagementTest.php`, `tests/Feature/Settings/CredentialPasswordConfirmationTest.php`

**Interfaces (Produces):**
- **`RobotController@index`:** robots eager-load `apiKeys` (latest first); each row keeps `keys_count` and gains:
  - `active_keys_count` (not revoked, not expired);
  - `keys: [{id, name, permission ('read'|'write'), created_at (Y-m-d), expires_at (Y-m-d|null), last_used_at_iso (ISO|null), revoked_at (Y-m-d|null), status ('active'|'expired'|'revoked')}]` — revoked wins over expired, the 6a `TokenStatus` rule.
  - Page prop `apiKeyMaxTtlDays` (int, `config('kontorfix.api_key_max_ttl_days')`, 0 = none).
- **`issueKey`:** unchanged issue; also flashes `apiKeyIssued` => `['owner' => $user->name, 'expires_at' => Y-m-d|null]`. The comment „a robot's keys are not enumerable through any route“ is rewritten: they now are (V72).
- **`HandleInertiaRequests`:** `flash.apiKeyIssued` read from the session; type `{ owner: string; expires_at: string | null } | null`.
- **Route** `DELETE admin/robots/{user}/keys/{apiKey}` → `revokeKey`, `admin.robots.keys.destroy`, no `password.confirm` (revoking narrows access, like `settings/api-keys` destroy).
- **`revokeKey(User $user, ApiKey $apiKey)`:** 404 unless `$user` is a robot and `$apiKey->user_id === $user->id`; sets `revoked_at` only when null; `back()` „API-Key widerrufen.“.

- [ ] Pest, failing first (`RobotManagementTest`):
  - „lists a robot's keys with their state“: one active, one expired (`expires_at` yesterday), one revoked → `keys` statuses `active`, `expired`, `revoked`; `active_keys_count` 1; `keys_count` 3; no `key_hash` anywhere in the props.
  - „revokes a robot key and keeps the row“: DELETE → flash `API-Key widerrufen.`, `revoked_at` set, `ApiKey::findByPlainText($plain)` null; a second DELETE keeps the first time.
  - „refuses to revoke another account's key“: a key of a human or of a second robot → 404; a human in `{user}` → 404.
  - „applies the instance ceiling to a robot key“: `config(['kontorfix.api_key_max_ttl_days' => 90])`, `travelTo('2026-12-18')`, confirmed password session → stored `expires_at->toDateString()` `2027-03-18`, flash `apiKeyIssued.expires_at` `2027-03-18`, `apiKeyIssued.owner` the robot name; index `apiKeyMaxTtlDays` 90. Without a ceiling: `expires_at` null, prop 0.
- [ ] Pest (`CredentialPasswordConfirmationTest`): „returns to the open key dialog after the password check“: POST `admin/robots/{id}/keys` with `Referer: /admin/robots?key={id}` and no fresh confirmation → redirect to `password.confirm`; POST the confirm form with the right password → redirect to `/admin/robots?key={id}`; the existing „nothing minted“ case still passes.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `RobotManagement`, `CredentialPasswordConfirmation`, `ApiKeyRevocation`, `ApiKeyPage`, `UserDirectoryOrgScope`, `FormValidationE2E`.
- [ ] Commit `feat(admin): list and revoke robot keys and state their expiry`.

### Task 4: Backend for V70 (OIDC edit), V75 (identities), V87 (redirect URI), V88 (throttle)

**Files:**
- Create: `app/Support/OidcRedirectUri.php`, `app/Http/Requests/Admin/UpdateOidcProviderRequest.php`, `resources/js/pages/admin/oidc/Edit.vue` (stub), `tests/Unit/OidcRedirectUriTest.php`, `tests/Feature/Admin/OidcProviderEditTest.php`
- Modify: `app/Http/Controllers/Admin/OidcProviderController.php`, `routes/web.php` (oidc block)
- Test: `tests/Feature/Admin/OidcProviderAdminTest.php`, `FormPagesTest.php`

**Interfaces (Produces):**
- **`final class OidcRedirectUri`**, `PLACEHOLDER = '{slug}'`, private `SENTINEL`: `for(string $slug): string` → absolute `route('oidc.callback', $slug)`; `template(): string` → the same with the slug left as `{slug}` (the `PortalUrl::template()` way, never assembled in the page).
- **Routes:** the resource gains `edit`, `update` (`GET admin/oidc/{provider}/edit` `admin.oidc.edit`, `PUT|PATCH admin/oidc/{provider}` `admin.oidc.update`); `oidc.discover` gains `->middleware('throttle:10,1')` with the `packages.probe` comment.
- **`UpdateOidcProviderRequest extends StoreOidcProviderRequest`:** slug unique ignoring the bound provider; `client_secret` `['nullable', 'string', 'max:500']` (blank keeps).
- **`OidcProviderController`:**
  - `index`: `withCount('identities')`; rows gain `redirect_uri` (`for($slug)`) and `identities_count`; `has_secret` and the rest stay.
  - `create`: gains `redirectUriTemplate`.
  - `edit(OidcProvider)`: renders `admin/oidc/Edit` with `provider: {id, name, slug, client_id, issuer, authorization_endpoint, token_endpoint, userinfo_endpoint, jwks_uri, scopes, enabled, allow_registration, trusts_email_claim, default_organization_id, default_role, has_secret}`, `organizations`, `redirectUriTemplate`. Never the secret.
  - `update(UpdateOidcProviderRequest, OidcProvider)`: the three booleans via `$request->boolean()`; a blank `client_secret` is dropped from the data; `back()` „OIDC-Provider aktualisiert.“.
  - Docblocks: `trust()` no longer says a full edit endpoint is out of scope; `rotateSecret()` says the edit page keeps an optional secret field („leer lassen = unverändert“, V70 ruling) and rotation stays its own act because it is the one change that is not a configuration edit.
- **`Edit.vue` stub**: `AppLayout` + `PageHeader` „OIDC-Provider bearbeiten“ and the typed props, so `assertInertia` finds the page. Task 14 builds it out.

- [ ] Pest, failing first:
  - `OidcRedirectUriTest`: `for('keycloak')` ends with `/auth/oidc/keycloak/callback` and starts with `config('app.url')`; `template()` ends with `/auth/oidc/{slug}/callback`.
  - `OidcProviderEditTest`:
    - edit props carry the provider, `has_secret` true and no `client_secret` key; `redirectUriTemplate` ends with `{slug}/callback`.
    - update with a blank secret keeps the stored one (`fresh()->client_secret` unchanged) and changes `name`, `enabled`, `allow_registration`, `default_organization_id`; flash `OIDC-Provider aktualisiert.`.
    - update with a new secret replaces it; existing `OidcIdentity` rows stay (count unchanged).
    - slug taken by another provider → error on `slug`; the provider's own slug passes.
    - an `http://` token endpoint → error on `token_endpoint`.
    - a maintainer gets 403 on edit and update.
  - `OidcProviderAdminTest`: index rows carry `redirect_uri` and `identities_count` (2 identities → 2); „throttles discovery“: `Http::fake`, ten POSTs pass, the eleventh answers 429.
  - `FormPagesTest`: GET `admin/oidc/{id}/edit` renders `admin/oidc/Edit`.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `OidcRedirectUri`, `OidcProviderEdit`, `OidcProviderAdmin`, `OidcProviderTrust`, `OidcSecretRotation`, `FormPages`, `FormValidationE2E`, `CreateFormRedirect`, `OidcRequiresTls`.
- [ ] Commit `feat(admin): edit OIDC providers and state their redirect URI`.

### Task 5: Shared helpers (V74, V81, V84, V91)

**Files:**
- Create: `composables/useUrlParam.ts` + test, `lib/roles.ts` + test, `components/kontorfix/SecretReveal.vue`, `pages/admin/packages/partials/useLicencePreview.ts` + test
- Modify: `composables/useConfirmVisit.ts` + test (additions only), `lib/counts.ts` + test (additions only), `pages/admin/packages/partials/Freigaben.vue` (preview only)

**Interfaces (Produces):**
- **`ConfirmVisitOptions.errorKeys?: readonly string[]`** (V74): `onError` now receives the Inertia errors bag; the first message under one of these keys becomes `error`, else `failed`. Without `errorKeys` nothing changes. `ConfirmVisitCallbacks.onError` becomes `(errors: Record<string, string>) => void`.
- **`useUrlParam(name: string): WritableComputedRef<string | null>`** — the `useUrlTab` mechanics for any key: reads `window.location.search` once, writes with `history.replaceState(history.state, …)`, null removes the key. Docblock: the URL is also the `Referer` the `password.confirm` detour returns to (Task 3).
- **`lib/roles.ts`:** `type Role = 'member' | 'maintainer' | 'admin'`; `ROLE_OPTIONS` in the mockups' order Member, Maintainer, Admin; `roleLabel(value: string): string` (unknown → raw value); `API_KEY_PERMISSIONS` `read` „Lesen“, `write` „Schreiben“; `permissionLabel(value)`.
- **`lib/counts.ts`:** `countLabel(n: number, one: string, many: string): string` → `1 Registry`, `0 Registries`.
- **`SecretReveal.vue`** (props `title: string`, `value: string`, `note: string`, `copyLabel: string`, `detail?: string | null`, `dismissLabel: string`; emits `close`; exposes `show()`): `Callout tone="success"`, heading `tabindex="-1"`, `LabelScope :labels="COPY_LABELS_DE"` around `CopyField :value once :label="copyLabel"` with the `warning` slot = `note`, `detail` as a muted line, a `Button` with `dismissLabel`. `show()` as in `WebhookReveal.vue`. No page-specific words inside (group 8 reuses it).
- **`useLicencePreview(): { preview: Ref<LicencePreview | null>; request: (url: string, body: Record<string, unknown>) => void; cancel: () => void }`** (V91): `request` aborts the previous request, sets `preview` null, calls `postPreviewJson(url, body, signal)`, stores the record; any throw (abort, 429, 4xx/5xx, network) leaves null, which is today's silent behaviour. Hosts build the URL with `route()`.
- **`Freigaben.vue`:** `fetchLicencePreview` keeps its id logic and sends through `useLicencePreview().request`; nothing else changes.

- [ ] Vitest, failing first:
  - `useConfirmVisit.test.ts`: with `errorKeys: ['organization']`, an `onError({ organization: 'X' })` puts `X` in `error`; an error under another key gives `failed`; without `errorKeys` an error bag gives `failed` (the existing cases unchanged).
  - `useUrlParam`: reads `?key=abc`; setting `'x'` writes `?key=x` and keeps `?tab=`; setting null removes only `key`; `history.state` is passed back unchanged.
  - `roles`: option order and labels; `roleLabel('owner')` → `owner`; `permissionLabel('write')` → „Schreiben“.
  - `countLabel(1|0|3, 'Registry', 'Registries')`.
  - `useLicencePreview` with a mocked `fetch`: a 200 body lands in `preview`; a second `request` aborts the first (its late answer is ignored); a 500, a 429 and a rejected fetch leave null; the request carries `X-XSRF-TOKEN`.
  - Fail, implement, pass.
- [ ] Switch `Freigaben.vue`. Run the gates, `lizenzEditor.test.ts`, `freigaben.test.ts`, and the Pest files `OrganizationLicencePreview`, `PackageLicencePayload`.
- [ ] Commit `feat(admin): shared helpers for refusals, url params, roles and licence previews`. Body: names the `useConfirmVisit` and `Freigaben.vue` hosts.

### Task 6: Kunden list (V74, V75, V89)

**Files:**
- Create: `pages/admin/organizations/organizations.ts` + `organizations.test.ts`, `pages/admin/organizations/partials/{DeleteOrganizationDialog,CreateOrganizationDialog}.vue`
- Modify: `pages/admin/organizations/Index.vue`

**Interfaces:**
- **Consumes:** Task 2's refusal sentence under `organization`; `useConfirmVisit` `errorKeys` (Task 5); `useTableState`.
- **Produces, in `organizations.ts`:**
  - `INDEX_COPY`: title „Kunden“; add „Kunde anlegen“; columns Name, Slug, Typ, Registries, Nutzer; filter Typ with „Betreiber“, „Kunde“; „Suchen…“; empty „Noch keine Kunden angelegt.“, filtered-empty „Keine Treffer für diese Filter.“; `deleteLabel(name)` „Kunde {name} löschen“; `DELETE_LOCKED = 'Erst Registries und Nutzer entfernen.'`.
  - `TYPE_LABELS = { operator: 'Betreiber', customer: 'Kunde' }`.
  - `customerCountLabel(shown, total)` → „5 Kunden“ / „1 Kunde“ / „{x} von {y}“.
  - `canDelete(row: { is_operator; users_count; groups_count }): boolean`.
  - `deleteOrganizationDialog({ name, slug })`: title „Kunde wirklich löschen?“; subject the name; description `${slug}. Löschen geht nur, solange der Kunde keine Registries, Nutzer und Pakete hat. Es lässt sich nicht rückgängig machen.`; „Löschen“, „Abbrechen“. `DELETE_ORGANIZATION_FAILED = 'Der Kunde konnte nicht gelöscht werden.'` (plan copy).
  - `CREATE_COPY`: „Kunde anlegen“; Name + „Kadenz GmbH“; Slug + „kadenz“; „Abbrechen“, „Anlegen“.
- **`Index.vue`:** `PageHeader` with add; `useTableState` keeps `sort`, `direction`, `q`, `type`; Name as `Link` to `admin.organizations.show`; Slug mono; Typ `Badge` (`brand` / neutral); counts right-aligned; delete icon button for customer rows, disabled with a `Tooltip` `DELETE_LOCKED` when `!canDelete`; operator rows `—`.
- **`DeleteOrganizationDialog.vue`**: upstream dialog shape, `tone="danger"`, `useConfirmVisit({ failed, errorKeys: ['organization'] })`, `router.delete(route('admin.organizations.destroy', id), callbacks)`.
- **`CreateOrganizationDialog.vue`**: brix `Dialog` + `FormField`s; „Abbrechen“ closes **and** resets values and errors (mockup), success closes and resets.

- [ ] Vitest: `canDelete` (operator, users, groups, empty); `deleteOrganizationDialog`; `customerCountLabel`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `OrganizationAdmin`, `OrganizationDeletion`, `SlugAddressability`, `SlugNamespaceCollision`, `CreateFormRedirect`.
- [ ] Commit `feat(admin): rebuild the Kunden list on brix with named deletes`.

### Task 7: Kunde page shell and Einstellungen tab (V73, V76, V77, V78 header, V89)

**Files:**
- Create: `pages/admin/organizations/partials/{OrganizationHeader,SettingsTab,SlugChangeDialog,RegistryTypesField}.vue`
- Modify: `pages/admin/organizations/Show.vue`, `organizations.ts` + test (additions only)

**Interfaces:**
- **Consumes:** Task 2 (`enabled_registry_types` on `organizations.update`); `useUrlTab`; `useRegistryTypes().label`; `OCI_AUTO_CREATE_LABEL`.
- **Produces, in `organizations.ts`:**
  - `ORG_TABS = ['einstellungen', 'lizenzen', 'registries', 'mitglieder', 'tokens'] as const`, `type OrgTab`; `TAB_LABELS` „Einstellungen“, „Lizenzen“, „Registries“, „Mitglieder“, „Tokens“; „Kundenportal öffnen“; „Aktivität ansehen“.
  - `substitute(template: string, slug: string): string` → `{organization}` replaced, `{registry}` replaced by `…`, an empty slug becomes `…`.
  - `registryImpact(n)`: 0 „Dieser Kunde besitzt aktuell keine Registries.“ (plan copy), 1 „Die 1 Registry ändert dadurch ihre Adresse.“ (plan copy), n „Alle {n} Registries ändern dadurch ihre Adresse.“.
  - `slugChange(input: { before: string; after: string; registryUrlTemplate: string; portalPathTemplate: string; registriesCount: number; hasCustomDomain: boolean })` → `{ registryBefore, registryAfter, portalBefore, portalAfter, impact, inline: string[], dialog: string[] }`:
    - `inline` (mockup 6b1 „Slug wird geändert“): `${registryBefore} wird zu ${registryAfter}. ${impact}`; with a custom domain „Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar, nur ihre /r/-Adresse ändert sich mit.“; „Bestehende Client-Konfigurationen, die auf die alten Adressen zeigen, funktionieren erst wieder, wenn sie umgestellt sind.“; `Auch die Portal-Adresse ändert sich, von ${portalBefore} auf ${portalAfter}. Gespeicherte Links müssen ebenfalls ersetzt werden.`; „Weiterleitungen gibt es in keinem der beiden Fälle. Nur die alten einsegmentigen /r/-Adressen ohne Organisation folgen der Umbenennung weiterhin.“
    - `dialog` (mockup „Slug ändern“): `impact` + with a custom domain „ Registries auf einer eigenen Domain bleiben unter dieser Domain erreichbar.“; „Client-Konfigurationen (composer.json, .npmrc, pip.conf, CI-Variablen) und gespeicherte Portal-Links funktionieren erst wieder, wenn sie umgestellt sind. Weiterleitungen gibt es nicht. Nur die alten einsegmentigen /r/-Adressen folgen weiterhin.“
  - `SLUG_DIALOG`: title „Slug ändern?“; rows „Registry-Adresse“, „Portal-Adresse“; „Bisher“, „Neu“; „Abbrechen“, „Slug ändern“. `SLUG_UNCHANGED_HINT = 'Der Slug ist der oberste Namensraum aller Registries dieses Kunden. Eine Änderung wird vor dem Speichern noch einmal bestätigt.'` (plan copy, V89).
  - `SETTINGS_COPY`: sections „Name und Adresse“, „Benachrichtigung und Portal“, `OCI_AUTO_CREATE_LABEL`, „Registry-Typen“; Name, Slug; „Ausfall-Digest“ with „Stündlich“/„Täglich“/„Aus“ and `CADENCE_HINT = { before: 'Wie oft eine Sammel-Mail über neue Hintergrund-Fehlschläge rausgeht. „Aus“ stoppt jede Mail, unabhängig davon, wie viele ', link: 'Empfänger', after: ' eingetragen sind.' }`; „Kundenportal“ + `portalHint(path)` `Aus: ${path} antwortet mit 404. Die Registries liefern weiter aus, Builds sind nicht betroffen.`; „Erben“/„An“/„Aus“ + `autoCreateHint(globalOn, effectiveOn)` as parts around the mono `docker push`: „Ob ein “, „docker push“, ` auf einen unbekannten Namen das Repository anlegt. „Erben“ übernimmt die Systemeinstellung (aktuell: ${an|aus}). Ein Kunde kann nur einschränken: Ist es instanzweit aus, bleibt „An“ hier wirkungslos. Aktuell gilt hier: ${an|aus}.`; `SETTINGS_INVALID = 'Bitte prüfen Sie die markierten Felder.'` (plan copy, the SaveBar error).
  - `registryTypesState(checked: readonly string[], global: readonly string[]): 'inherits' | 'restricted' | 'none' | 'empty-ceiling'` (live from the checkboxes, matching the server's null rule); `REGISTRY_TYPES_COPY`: „erbt die Instanz-Vorgabe“ + „Alle instanzweit erlaubten Typen sind an, auch Typen, die später dazukommen.“; „eingeschränkt“ + `restrictedHint(k, n)` `${k} von ${n} erlaubten Typen. Neue Typen der Instanz kommen hier nicht automatisch dazu.`; none „Kein Typ gewählt. Die Registries dieses Kunden liefern dann gar nichts mehr aus.“; empty ceiling „Instanzweit sind aktuell keine Registry-Typen aktiviert.“; hint „Nur innerhalb der instanzweit erlaubten Typen. Abgewählte Typen liefern für die Registries dieses Kunden kein Protokoll aus.“
  - `settingsPayload(form)` → every field of inventory §9 item 5 plus `enabled_registry_types`; `oci_auto_create_repositories` keeps `null`.
- **`Show.vue`:** props unchanged; `OrganizationHeader` (h1 name, slug mono, type `Badge`, „Kundenportal öffnen“ `Link` to `substitute(portalPathTemplate, organization.slug)` with `ExternalLink` only when `portal_enabled`, „Aktivität ansehen“ as a ghost `Button as Link` with `subject_type=Organization&subject_id`); brix `Tabs` over `useUrlTab(() => ORG_TABS, 'einstellungen')`, counts beside Lizenzen (`licences.length`), Registries, Mitglieder (`users.length + members.length`), Tokens; the tab list scrolls sideways at phone width. Tasks 8–9 fill the other panels; until then they keep today's markup on theme roles.
- **`SettingsTab.vue`:** one `useForm` with `settingsPayload` fields, one `<form>`, one brix `SaveBar` (`dirty` from `isDirty`, `saving` from `processing`, `saved` after success, `error` with `SETTINGS_INVALID` when errors exist; `discard` → `reset()`). Fields in `FormField`s: Name; Slug mono with `SLUG_UNCHANGED_HINT` or the `inline` sentences in a `Callout tone="warning"` (paths in `<code>`); cadence `SegmentedChoice` with id `org-cadence` (6a's `#org-cadence` link target) and the hint with an Inertia `Link` to `admin.notification-recipients.index`; portal `Switch` + `portalHint(substitute(portalPathTemplate, typed slug))`; auto-create `RadioGroup` Erben/An/Aus carrying `null/true/false`; `RegistryTypesField`.
  - Submit: slug unchanged → `form.put(route('admin.organizations.update', id), { preserveScroll: true, onSuccess: () => form.defaults() })`; changed → open `SlugChangeDialog`, its confirm sends the same put, its „Abbrechen“ closes and sends nothing.
- **`SlugChangeDialog.vue`**: brix `Dialog` (ConfirmDialog has no warning tone and no slot), `DescriptionList` with the Bisher/Neu rows in mono, the `dialog` sentences, footer `Button`s „Abbrechen“ / „Slug ändern“.
- **`RegistryTypesField.vue`**: state `Badge` (`info` erbt, `warning` eingeschränkt) + hint; a brix `Checkbox` per `registryTypes.global` labelled `useRegistryTypes().label`; the none `Callout tone="warning"`; the empty-ceiling sentence instead of checkboxes; errors of `enabled_registry_types` and `.*` shown.

- [ ] Vitest: `substitute` (normal, empty slug); `registryImpact(0|1|2)`; `slugChange` with and without a custom domain (paste the mockup sentences); `registryTypesState` for all four states; `autoCreateHint` joined text for on/off; `settingsPayload` keeps `null` and carries the types. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `OrganizationSlugEdit`, `OrganizationCadence`, `OrganizationAutoCreate`, `RegistryTypeManagement`, `PortalContext`, `OrganizationAdmin`, `AdminMutationAuthorizationE2E`.
- [ ] Commit `feat(admin): Kunde page in URL tabs with one settings save and a slug dialog`.

### Task 8: Kunde Lizenzen, Registries and Tokens tabs (V75, V78, V79, V91)

**Files:**
- Create: `pages/admin/organizations/partials/{LicencesTab,RemoveLicenceDialog,RegistriesTab,TokensTab}.vue`
- Modify: `pages/admin/organizations/Show.vue`, `organizations.ts` + test (additions only)

**Interfaces:**
- **Consumes:** `useLicencePreview` (Task 5); `LizenzEditor` (unchanged props/events); `formatDay`; `abilityLabel` (`portalTokens.ts`).
- **Produces, in `organizations.ts`:**
  - `LICENCES_COPY`: „Lizenzierte Pakete“; „Paket lizenzieren“; lead „Eine Lizenz wird über die kundenweite Quelle ausgeliefert und ist zugleich die Obergrenze für jede Registry dieses Kunden. Läuft sie ab, liefert auch keine Registry dieses Paket mehr. Eine Lizenz zu entfernen hebt dagegen nur die Obergrenze auf.“; columns Paket, Versionsfenster, „Verfügbar bis“; „abgelaufen“; „unbegrenzt“; „Keine lizenzierten Pakete.“; `NOTHING_LICENSABLE = 'Keine weiteren teilbaren Pakete.'`; `editLicenceLabel(pkg)` „Lizenz für {pkg} bearbeiten“; `removeLicenceLabel(pkg)` „Lizenz für {pkg} entfernen“.
  - `versionWindow(min, max)` → `${min ?? '–'} bis ${max ?? '–'}`.
  - `licenceDialogTitle(mode, pkg)` → „Paket lizenzieren“ / `Lizenz bearbeiten: ${pkg}` (V79; `Freigaben.vue` already names its subject, `licenceEditorTitle`).
  - `removeLicenceDialog({ pkg, organization, min, max, until })`: title „Lizenz wirklich entfernen?“; subject the package; description `${organization} · ${versionWindow} · ${until ? 'bis ' + formatDay(until) : 'unbegrenzt'}. Anders als ein Ablaufdatum entfernt dies nur die kundenweite Obergrenze. Bestehende Registry-Freigaben dieses Kunden bleiben unverändert bestehen.`; „Entfernen“, „Abbrechen“. `REMOVE_LICENCE_FAILED = 'Die Lizenz konnte nicht entfernt werden.'` (plan copy).
  - `REGISTRIES_COPY`: columns Name, URL, Pakete, Domains; „Keine Registries.“.
  - `TOKENS_COPY`: columns Name, Berechtigung, Registry; „Keine Tokens.“; „In der Token-Liste öffnen“.
- **`LicencesTab.vue`:** h2 + lead + „Paket lizenzieren“ (disabled with a `Tooltip` `NOTHING_LICENSABLE` when `licensablePackages` is empty); brix `DataTable`: Paket mono wrapping, `versionWindow`, „Verfügbar bis“ `formatDay` / „unbegrenzt“ / `Badge tone="danger"` „abgelaufen“ + the date; named edit and remove icon buttons. `LizenzEditor` with `licenceDialogTitle`, the same create POST / edit PUT and error handling as today, `:preview="preview"`, `@preview` → `request(route('admin.organizations.licences.preview', id), { ...payload, package_id })`.
- **`RemoveLicenceDialog.vue`**: upstream shape, `tone="danger"`, `router.delete(route('admin.organizations.licences.destroy', [org, pkg]), callbacks)`.
- **`RegistriesTab.vue`:** Name `Link` to `admin.groups.show`; `url_path` mono with a `CopyButton` (inside `LabelScope`); `packageCount`; domains as neutral `Badge`s or `—`.
- **`TokensTab.vue`:** Name mono; Berechtigung neutral `Badge` with `abilityLabel`; Registry or `—`; below the table a `Link` to `route('admin.tokens.index', { org: organization.id })` (the token list's existing `org` filter).

- [ ] Vitest: `versionWindow` four cases; `licenceDialogTitle` both; `removeLicenceDialog` with a date and open-ended. Fail, implement, pass.
- [ ] Rebuild. Run the gates, `lizenzEditor.test.ts`, `freigaben.test.ts`, and the Pest files `OrganizationLicenceSection`, `OrganizationLicenceRoutes`, `OrganizationLicencePreview`, `OrganizationAdmin`.
- [ ] Commit `feat(admin): Kunde licences, registries and tokens on brix`.

### Task 9: Kunde Mitglieder tab (V74, V75, V78, V80, V81)

**Files:**
- Create: `pages/admin/organizations/partials/{MembersTab,DetachMemberDialog}.vue`, `pages/admin/users/memberships.ts` + `memberships.test.ts`
- Modify: `pages/admin/organizations/Show.vue`, `organizations.ts` + test (additions only)

**Interfaces:**
- **Consumes:** `admin.organizations.members.update` (Task 2); `ROLE_OPTIONS`, `roleLabel` (Task 5); `useToggleVisit`; humans-only props (Task 1).
- **Produces, in `users/memberships.ts`** (shared with Tasks 10 and 11):
  - `revokeAccessDialog({ person, email, role, organization })`: title „Zugriff entziehen?“; subject the person; description `${email ?? '—'} · ${roleLabel(role)}. ${person} verliert den Zugriff auf die Registries von ${organization}. Persönliche Tokens, die danach keine Berechtigung mehr haben, werden sofort widerrufen.`; „Zugriff entziehen“, „Abbrechen“. `REVOKE_ACCESS_FAILED = 'Der Zugriff konnte nicht entzogen werden.'` (plan copy).
  - `ROLE_CHANGE_FAILED = 'Die Rolle konnte nicht geändert werden.'` (plan copy).
  - `userOptionLabel({ name, email })` → `${name} (${email})` or the name.
- **Produces, in `organizations.ts`:** `MEMBERS_COPY`: h2 „Nutzer“ + `HOME_USERS_LEAD = { before: 'Menschen, deren Heim-Organisation dieser Kunde ist. Neue legen Sie unter ', link: 'Nutzer', after: ' an.' }`; columns Name, E-Mail, Rolle; „Super-Admin“; „Keine Nutzer.“; h2 „Weitere Mitglieder“ + „Nutzer anderer Organisationen, die zusätzlich Zugriff auf die Registries dieses Kunden haben.“; labels „Nutzer“, „Rolle“; placeholder „Nutzer suchen…“; „Hinzufügen“; „Keine weiteren Mitglieder.“; `memberRoleLabel(name)` „Rolle von {name}“; `detachLabel(name)` „Zugriff von {name} entziehen“.
- **`MembersTab.vue`:**
  - Home users: brix `DataTable`, Name `Link` to `admin.users.edit` + `Badge tone="info"` „Super-Admin“ when `is_super_admin`; E-Mail mono or `—`; Rolle `roleLabel`.
  - Add row: `FormField` „Nutzer“ with a `SearchSelect` over `assignableUsers`, `FormField` „Rolle“ with a `Select` (default `member`), `Button` „Hinzufügen“ with `loading`, disabled until a user is picked; `router.post(members.store, …, { preserveScroll, onSuccess: reset })`; `user_id` and `role` errors under their fields.
  - Members table: Name `Link`, E-Mail, Rolle as a `Select` (`aria-label` `memberRoleLabel`) through `useToggleVisit(ROLE_CHANGE_FAILED)` → `router.put(route('admin.organizations.members.update', [org, user]), { role }, callbacks)`, bound to the server value so a refusal snaps back; detach icon button opening `DetachMemberDialog`.
- **`DetachMemberDialog.vue`**: upstream shape, `tone="danger"`, `revokeAccessDialog` words with the organization name.

- [ ] Vitest: `revokeAccessDialog` with and without e-mail; `userOptionLabel` both; `memberRoleLabel`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `UserOrganization`, `TokenDeprovisioning`, `HumanDirectory`.
- [ ] Commit `feat(admin): Kunde members with labelled rows, roles in place and named detach`.

### Task 10: Nutzer list (V71, V74, V75, V81, V83, V89)

**Files:**
- Create: `pages/admin/users/users.ts` + `users.test.ts`, `pages/admin/users/partials/{DeleteUserDialog,RemoveMembershipDialog}.vue`
- Modify: `pages/admin/users/Index.vue`

**Interfaces:**
- **Consumes:** `invitation_pending` (Task 1); `ROLE_OPTIONS`, `roleLabel`, `useConfirmVisit` `errorKeys` (Task 5); `revokeAccessDialog`, `REVOKE_ACCESS_FAILED` (Task 9).
- **Produces, in `users.ts`:**
  - `INDEX_COPY`: title „Nutzer“; add „Nutzer anlegen“; columns Name, E-Mail, Organisation, „Weitere Organisationen“, Rolle; filters Organisation, Rolle; empty „Noch keine Nutzer angelegt.“, filtered-empty; „Super-Admin“; „Einladung offen“; menu „Bearbeiten“, „Einladung erneut senden“, „Aktivität ansehen“, „Löschen“; `menuLabel(name)` „Aktionen für {name}“; `rowRoleLabel(name)` „Rolle von {name}“; `chipText(org, role)` `${org} · ${roleLabel(role)}`; `removeChipLabel(org, person)` „{org} bei {person} entfernen“.
  - `userCountLabel(shown, total)` → „4 Nutzer“ / „{x} von {y}“.
  - `roleRefusal(message: string, keptRole: string)` → `${message} Die Rolle bleibt „${roleLabel(keptRole)}“.`
  - `deleteUserDialog({ name, email, organization, memberships: string[] })`: title „Nutzer wirklich löschen?“; subject the name; description `${email ?? '—'} · ${organization ?? '—'}. ` + with any organization `Das Konto und sein Zugang zu ${list} entfallen. Das lässt sich nicht rückgängig machen.` (home first, then memberships, joined „, “ and „ und “), else „Das Konto entfällt. Das lässt sich nicht rückgängig machen.“ (plan copy); „Löschen“, „Abbrechen“. `DELETE_USER_FAILED = 'Der Nutzer konnte nicht gelöscht werden.'` (plan copy).
  - `rowActions(row, handlers)` → the RowActions list, with „Einladung erneut senden“ only when `invitation_pending` (V83).
- **`Index.vue`:**
  - `PageHeader` + add link; `useTableState` keeps `sort`, `direction`, `q`, `org`, `role`; the org filter options are a `computed` over the prop (fixes the read-once note, inventory §3).
  - Name bold + Super-Admin `Badge` + „Einladung offen“ `Badge tone="info"` when pending; E-Mail mono; Organisation or `—`; memberships as neutral `Badge` chips with an `X` icon button (`removeChipLabel`) opening `RemoveMembershipDialog`, or `—`.
  - Rolle `Select` (`aria-label` `rowRoleLabel`), bound to the server value: `router.put(users.update, { role }, { preserveScroll, onError: (e) => rowError = { id, text: roleRefusal(e.user ?? …, row.role) } })`; the error shows under the select in `text-destructive` until the next change in that row.
  - `RowActions` with `menuLabel`: Bearbeiten (href), Einladung erneut senden (`router.post(users.invite)`, `preserveScroll`), Aktivität ansehen (`admin.activity.index` with `causer`), Löschen (`danger`).
- **`DeleteUserDialog.vue`**: `useConfirmVisit({ failed: DELETE_USER_FAILED, errorKeys: ['user'] })`, `tone="danger"`, `router.delete(route('admin.users.destroy', id), callbacks)`. The two server sentences show in place.
- **`RemoveMembershipDialog.vue`**: `revokeAccessDialog` words, `router.delete(route('admin.users.organizations.destroy', [user, org]), callbacks)`. Task 11 reuses it.

- [ ] Vitest: `roleRefusal` with the server sentence (mockup: „… Die Rolle bleibt „Admin“.“); `deleteUserDialog` with two orgs, one org, none; `rowActions` with and without a pending invitation; `userCountLabel`; `chipText`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `UserAdmin`, `UserInvitation`, `UserOrganization`, `UserDirectoryOrgScope`, `HumanDirectory`, `OperatorBoundary`.
- [ ] Commit `feat(admin): rebuild the Nutzer list on brix with visible refusals`.

### Task 11: Nutzer anlegen und bearbeiten (V74, V80, V81, V82)

**Files:**
- Create: `pages/admin/users/partials/MembershipsCard.vue`
- Modify: `pages/admin/users/Create.vue`, `Edit.vue`, `Form.vue`, `users.ts` + test (additions only)

**Interfaces:**
- **Consumes:** `admin.users.organizations.update` (Task 2); `ROLE_OPTIONS`; `ROLE_CHANGE_FAILED` (`users/memberships.ts`, Task 9); `RemoveMembershipDialog` (Task 10); `useToggleVisit`.
- **Produces, in `users.ts`:**
  - `FORM_COPY`: titles „Nutzer anlegen“ / „Nutzer bearbeiten“; crumbs „Nutzer“ › „Anlegen“ / the person's name (V82); Name + „Vor- und Nachname“; E-Mail + „name@kunde.de“; `EMAIL_CONFIRM_HINT = 'Vor einer Änderung fragt die Konsole Ihr Passwort ab.'`; „Organisation“ / „Heim-Organisation“; „Bitte wählen“; Rolle + „Rolle innerhalb der Heim-Organisation.“; „Super-Admin“ + „Voller Zugriff auf alle Organisationen und die Instanz-Verwaltung.“; „Zugang“, „Einladung per E-Mail senden“ + its hint, „Passwort direkt setzen“, „Passwort“; „Abbrechen“, „Anlegen“, „Speichern“.
  - `MEMBERSHIPS_COPY`: „Weitere Organisationen“; „Zusätzlicher Zugriff mit eigener Rolle je Organisation. Änderungen hier gelten sofort, ohne „Speichern“.“; columns Organisation, Rolle; labels „Organisation“, „Rolle“; placeholder „Organisation hinzufügen …“; „Hinzufügen“; „Keine weiteren.“; `membershipRoleLabel(org)` „Rolle bei {org}“; `removeMembershipLabel(org)` „{org} entfernen“.
  - `assignableOrgs(orgs, homeOrgId, memberships)` → orgs minus the **saved** home org and current memberships (today's `Form.vue:64-67` rule, now tested).
  - `createPayload(data, accessMode)` → drops `password` in invite mode (today's `Create.vue:43-52`).
- **`Form.vue`:** the `userFormKey` injection stays; brix `FormField`s; Organisation `SearchSelect`; Rolle `Select` with the hint and, on edit, the `user` error; Super-Admin `Switch` + hint; create-only Zugang `RadioGroup` (password cleared on switching back to invite); E-Mail hint on edit. The memberships block leaves the form.
- **`Edit.vue`:** crumbs name the person; the form with footer `Button`s; below it `MembershipsCard`.
- **`MembershipsCard.vue`** (props `user`, `organizations`): `Card` with title and lead; a row per membership with a role `Select` (`membershipRoleLabel`) via `useToggleVisit(ROLE_CHANGE_FAILED)` → `router.put(route('admin.users.organizations.update', [user, org]), { role }, callbacks)` and a remove icon button opening `RemoveMembershipDialog`; the add row with labelled `SearchSelect` + `Select` + `Button` „Hinzufügen“ (`loading`), `organization_id` error under it.
- **`Create.vue`:** submit via `createPayload`; everything else as today.

- [ ] Vitest: `assignableOrgs` (home excluded, memberships excluded, a changed but unsaved home org still offered); `createPayload` both modes; `membershipRoleLabel`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `FormPages`, `UserAdmin`, `UserOrganization`, `UserInvitation`, `CreateFormRedirect`, `AdminUserEmailChange`, `FormValidationE2E`.
- [ ] Commit `feat(admin): user forms on brix with a separate memberships card`.

### Task 12: Robots (V72, V74, V75, V84)

**Files:**
- Create: `pages/admin/robots/robots.ts` + `robots.test.ts`, `pages/admin/robots/partials/{CreateRobotCard,IssueKeyDialog,RobotKeys,RevokeKeyDialog,DeleteRobotDialog}.vue`
- Modify: `pages/admin/robots/Index.vue`

**Interfaces:**
- **Consumes:** Task 3 props (`keys`, `active_keys_count`, `apiKeyMaxTtlDays`, `flash.apiKeyIssued`, `admin.robots.keys.destroy`); `useHeldFlash`, `useUrlParam`, `ROLE_OPTIONS`, `permissionLabel`, `SecretReveal`, `formatDay`, `formatDateTime`.
- **Produces, in `robots.ts`:**
  - `INDEX_COPY`: title „Robots“; lead „Maschinen-/Service-Accounts für die REST-API. Sie melden sich nur per API-Key an.“; „Robot anlegen“; columns Name, Rolle, Scope, Organisation, Keys; filters Rolle, Organisation; „Global“, „Organisation“; `activeKeys(n)` „{n} aktiv“, „keine“; „Key ausstellen“; empty „Noch keine Robots angelegt.“, filtered-empty; `keysToggleLabel(name)` „API-Keys von {name}“; `deleteLabel(name)` „Robot {name} löschen“.
  - `robotCountLabel(shown, total)` → „3 Robots“ / „1 Robot“ / „{x} von {y}“.
  - `CREATE_COPY`: Name + „CI-Runner“; Organisation + „Bitte wählen“; Rolle; „Global (Super-Admin)“ + „Statt auf die gewählte Organisation begrenzt, erhält der Robot vollen Zugriff auf alle Organisationen und die Instanz-Verwaltung.“; „Robot anlegen“.
  - `KEYS_COPY`: columns „Key-Name“, Recht, Erstellt, „Läuft ab“, „Zuletzt genutzt“; „Widerrufen“; `revokedOn(day)` `widerrufen am ${formatDay(day)}`; „abgelaufen“; „nie“; `revokeKeyLabel(name)` „Key {name} widerrufen“.
  - `KEY_DIALOG`: `title(robot)` `API-Key für ${robot} ausstellen`; „Key-Name“ + „deploy-key“; Recht with „Lesen“/„Schreiben“; „Abbrechen“, „Key erstellen“.
  - `keyExpiryNote(days: number, today: Date): string | null` → null at 0, else `Der Key läuft nach ${days} Tagen ab, am ${dd.mm.yyyy}. Das ist die Höchstdauer dieser Instanz.`
  - `REVEAL_COPY`: `title(owner)` `Neuer API-Key für ${owner} erstellt`; note „Dieser Key wird nur einmal angezeigt. Bewahren Sie ihn sicher auf.“; „Key kopieren“; `expiryDetail(day, days)` `Läuft am ${formatDay(day)} ab. Diese Instanz erlaubt Keys höchstens ${days} Tage.` (null without `expires_at`); dismiss „Ich habe den Key gespeichert“.
  - `revokeKeyDialog({ key, robot, permission, lastUsed: string | null })`: title „API-Key wirklich widerrufen?“; subject the key; description `${robot} · ${permissionLabel(permission)} · ${lastUsed ? 'zuletzt ' + lastUsed : 'nie genutzt'}. Er funktioniert danach sofort nicht mehr. Der Key bleibt als „widerrufen“ in der Liste.`; „Widerrufen“, „Abbrechen“. The page passes `formatDateTime(last_used_at_iso)`. `REVOKE_KEY_FAILED = 'Der API-Key konnte nicht widerrufen werden.'` (plan copy).
  - `deleteRobotDialog({ name, role, organization, activeKeys })`: title „Robot wirklich löschen?“; subject the name; description `${roleLabel(role)} · ${organization ?? '—'}. ` + 0 „Er hat keine aktiven API-Keys.“ (plan copy), 1 „Sein aktiver API-Key funktioniert danach nicht mehr. Abläufe, die ihn nutzen, schlagen fehl.“ (plan copy), n „Seine {n} aktiven API-Keys funktionieren danach nicht mehr. Abläufe, die sie nutzen, schlagen fehl.“; „Löschen“, „Abbrechen“. `DELETE_ROBOT_FAILED = 'Der Robot konnte nicht gelöscht werden.'` (plan copy).
  - `keyDraftKey(robotId)` → `kontorfix.robot-key-draft.${robotId}`; `readKeyDraft(storage: Storage, robotId): { name: string; permission: 'read' | 'write' } | null`, `writeKeyDraft(storage, robotId, draft): void`, `clearKeyDraft(storage, robotId): void` (bad JSON reads as null).
- **`Index.vue`:**
  - The reveal: `useHeldFlash(() => flash.plainApiKey ? { key: flash.plainApiKey, owner: flash.apiKeyIssued?.owner ?? '', expires_at: flash.apiKeyIssued?.expires_at ?? null } : null)`; `SecretReveal` with `REVEAL_COPY`; after a new value it waits a tick and calls `show()`; dismiss calls `clear()`. Every visit on the page passes `preserveState: true`.
  - `PageHeader` with lead and „Robot anlegen“, which toggles `CreateRobotCard` (today's fields and POST, brix parts).
  - `useTableState` keeps `sort`, `direction`, `q`, `role`, `org` (org options `computed`). Rolle `roleLabel`; Scope `Badge tone="info"` „Global“ or muted „Organisation“; Organisation or `—`; Keys a ghost button `activeKeys(active_keys_count)` with `aria-expanded` (`keysToggleLabel`), „keine“ when `keys` is empty; actions „Key ausstellen“ and a delete icon button.
  - The open key list is the DataTable `expanded` slot (`expandedKeys` = the one open id) rendering `RobotKeys`.
- **`RobotKeys.vue`**: a small brix table: name mono (+ `revokedOn` greyed and struck when revoked), `permissionLabel` `Badge`, `formatDay(created_at)`, „Läuft ab“ (`formatDay`, `Badge tone="danger"` „abgelaufen“ when expired, `—` when null), `RelativeTime` on `last_used_at_iso` or „nie“, „Widerrufen“ ghost button only when not revoked.
- **`IssueKeyDialog.vue`**: open while `useUrlParam('key')` names a robot on the page; closing sets it null and clears the draft. Name `Input` (id `key_name_{id}`) and Recht `SegmentedChoice`, both written to `sessionStorage` through `writeKeyDraft` on input and restored with `readKeyDraft` on open; `keyExpiryNote(apiKeyMaxTtlDays, new Date())` as a muted line; submit `useForm.post(route('admin.robots.keys.store', id), { preserveScroll, preserveState: true, onSuccess: close + clearKeyDraft })`; field errors in place.
- **`RevokeKeyDialog.vue`, `DeleteRobotDialog.vue`**: upstream shape, `tone="danger"`, `preserveState: true`.

- [ ] Vitest: `keyExpiryNote(0, d)` null and `(90, new Date('2026-12-18T10:00:00'))` → „… am 18.03.2027. …“; `expiryDetail`; `revokeKeyDialog` with and without last use; `deleteRobotDialog` 0, 1, 2; the draft helpers round-trip, clear, and bad JSON; `robotCountLabel`; `activeKeys`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `RobotManagement`, `CredentialPasswordConfirmation`, `UserDirectoryOrgScope`, `FormValidationE2E`.
- [ ] Commit `feat(admin): rebuild the robots page with key lists and a key dialog in the url`.

### Task 13: OIDC-Provider list (V74, V75, V85, V86, V87)

**Files:**
- Create: `pages/admin/oidc/oidc.ts` + `oidc.test.ts`, `pages/admin/oidc/partials/{TrustDialog,RotateSecretDialog,DeleteProviderDialog}.vue`
- Modify: `pages/admin/oidc/Index.vue`

**Interfaces:**
- **Consumes:** Task 4 props (`redirect_uri`, `identities_count`, `admin.oidc.edit`); `COPY_LABELS_DE`.
- **Produces, in `oidc.ts`:**
  - `INDEX_COPY`: title „OIDC-Provider“; lead „Anmeldung über einen externen Identity-Provider. Aktive Provider erscheinen als Knopf auf der Anmeldeseite.“; „Provider hinzufügen“; columns Name, Issuer, Status, Registrierung, „E-Mail-Vertrauen“, „Redirect-URI“; filter Aktiv with „Ja“/„Nein“/„Alle“; „Aktiv“/„Aus“, „Erlaubt“/„Gesperrt“, „Vertraut“/„Nein“; „Kopieren“; empty „Noch keine OIDC-Provider angelegt.“, filtered-empty; `editLabel(name)` „{name} bearbeiten“; `ROTATE_LABEL = 'Client-Secret rotieren'`, `ROTATE_TITLE = 'Client-Secret rotieren — bestehende SSO-Verknüpfungen bleiben erhalten'`; `deleteLabel(name)` „Provider {name} löschen“; `trustSwitchLabel(name)` „E-Mail-Vertrauen für {name}“.
  - `providerCountLabel(shown, total)` → „3 Provider“ / „{x} von {y}“.
  - `shortRedirectUri(uri)` → `…` + the path (`…/auth/oidc/entra/callback`).
  - `trustDialog({ name, issuer, next: boolean })`: on → title „E-Mail-Zusicherung vertrauen?“, description `${issuer}. Der Provider darf dann ein bestehendes Konto allein anhand einer als verifiziert zugesicherten E-Mail-Adresse beanspruchen und automatisch verknüpfen. Ein weniger vertrauenswürdiger Provider könnte so eine fremde Adresse behaupten und sich als dieses Konto anmelden.`, confirm „Vertrauen“, tone `danger`; off → title „Vertrauen entziehen?“, description `${issuer}. Bestehende Konten werden dann nicht mehr automatisch über die E-Mail-Adresse verknüpft. Schon verknüpfte Konten bleiben verknüpft.`, confirm „Vertrauen entziehen“, tone `default`; subject the name, „Abbrechen“. `TRUST_FAILED = 'Das E-Mail-Vertrauen konnte nicht geändert werden.'` (plan copy).
  - `ROTATE_COPY`: title „Client-Secret rotieren“; „Neues Client-Secret“; „Anzeigen“/„Verbergen“; `ROTATE_EMPTY = 'Bitte geben Sie das neue Client-Secret ein.'`; note „Bestehende SSO-Verknüpfungen bleiben erhalten. Tragen Sie das Secret zuerst beim Provider ein.“; „Abbrechen“, „Rotieren“.
  - `deleteProviderDialog({ name, slug, issuer, identities })`: title „OIDC-Provider wirklich löschen?“; subject the name; description `${slug} · ${host of issuer}. ` + 0 „Kein Konto ist mit diesem Provider verknüpft.“ (plan copy), 1 „Die 1 SSO-Verknüpfung dieses Providers wird mit gelöscht. Das Konto bleibt bestehen, meldet sich aber nicht mehr über diesen Provider an.“ (plan copy), n „Die {n} SSO-Verknüpfungen dieses Providers werden mit gelöscht. Die Konten bleiben bestehen, melden sich aber nicht mehr über diesen Provider an.“, then „ Soll der Provider nur pausieren, schalten Sie unter Bearbeiten „Aktiv“ aus. Die Verknüpfungen bleiben dann erhalten.“; „Löschen“, „Abbrechen“. `DELETE_PROVIDER_FAILED = 'Der OIDC-Provider konnte nicht gelöscht werden.'` (plan copy).
- **`Index.vue`:** `PageHeader` with lead and add; `useTableState` keeps `sort`, `direction`, `q`, `active`, search name/slug/issuer.
  - Name bold + slug mono muted under it; Issuer mono wrapping; Status `Badge` success „Aktiv“ / neutral „Aus“; Registrierung `Badge` warning „Erlaubt“ / neutral „Gesperrt“; E-Mail-Vertrauen a `Switch` (`trustSwitchLabel`, bound to the server value) + `Badge` warning „Vertraut“ / neutral „Nein“; the switch opens `TrustDialog` with `next`; Redirect-URI `shortRedirectUri` mono + `CopyButton` of the full value inside `LabelScope`.
  - Actions: edit (`Link` to `admin.oidc.edit`), rotate (`aria-label` `ROTATE_LABEL`, `title` `ROTATE_TITLE`), delete; each named. No Secret column (V85).
- **`TrustDialog.vue`**: ConfirmDialog via `useConfirmVisit({ failed: TRUST_FAILED })`, `router.patch(route('admin.oidc.trust', id), { trusts_email_claim: next }, callbacks)`.
- **`RotateSecretDialog.vue`**: brix `Dialog`; `FormField` „Neues Client-Secret“ with `Input type="password"` and a ghost toggle „Anzeigen“/„Verbergen“; an empty submit shows `ROTATE_EMPTY` without sending; `router.patch(route('admin.oidc.secret', id), { client_secret }, { preserveScroll, onError: (e) => error = e.client_secret, onSuccess: close + clear })`; `Button` „Rotieren“ with `loading`; the value is cleared whenever the dialog closes.
- **`DeleteProviderDialog.vue`**: upstream shape, `tone="danger"`.

- [ ] Vitest: `shortRedirectUri`; `trustDialog` both directions (words and tone); `deleteProviderDialog` 0, 1, 14; `providerCountLabel`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `OidcProviderAdmin`, `OidcProviderTrust`, `OidcSecretRotation`.
- [ ] Commit `feat(admin): rebuild the OIDC provider list with risk tones and dialogs`.

### Task 14: OIDC-Provider forms: add and edit (V70, V87, V88)

**Files:**
- Create: `pages/admin/oidc/partials/{RedirectUriField,DiscoveryOverwriteDialog}.vue`
- Modify: `pages/admin/oidc/Create.vue`, `Edit.vue` (from the Task 4 stub), `Form.vue`, `oidcForm.ts` (type only), `oidc.ts` + test (additions only)

**Interfaces:**
- **Consumes:** `redirectUriTemplate`, the edit props, `admin.oidc.update` (Task 4); `postJson`, `JsonPostResult`; `ROLE_OPTIONS`.
- **Produces:**
  - `oidcForm.ts`: `OidcFormData.client_secret` stays a string; on edit an empty string means keep. Existing exports unchanged.
  - `oidc.ts`:
    - `FORM_COPY`: titles „OIDC-Provider hinzufügen“ / „OIDC-Provider bearbeiten“; crumbs „OIDC-Provider“ › „Hinzufügen“ / the provider's name; sections „Verbindung“, „Endpunkte“, „Kontoanlage“, „Sicherheit“; every field label of inventory §7 (Name, Slug + „keycloak“, Client-ID, Client-Secret, Issuer + `https://idp.example.com`, Authorization-Endpoint, Token-Endpoint, „Userinfo-Endpoint (optional)“, JWKS-URI, Scopes + `openid email profile`, „Standard-Organisation (optional)“, Standard-Rolle, Aktiv, „Selbstregistrierung erlauben“, „E-Mail-Zusicherung vertrauen“); `SECRET_KEEP = 'leer lassen = gespeichertes Secret behalten'`; `SECRET_ROTATE_HINT = 'Für einen Wechsel gibt es auch „Client-Secret rotieren“ in der Liste.'`; „Redirect-URI“ + „Tragen Sie diese Adresse beim Provider als erlaubte Redirect-URI ein. Ändern Sie den Slug, ändert sie sich mit.“; registration hint „An: Wer sich zum ersten Mal über diesen Provider anmeldet, bekommt ein neues Konto.“; defaults hint „Gilt für Konten, die sich selbst registrieren.“; Aktiv hint „Aus: Der Knopf verschwindet von der Anmeldeseite. Verknüpfungen bleiben erhalten.“; `TRUST_WARNING` = today's full sentence (inventory §9 item 13; the mockup shows it cut short, the contract keeps it); „Abbrechen“, „Anlegen“, „Speichern“.
    - `redirectUriFor(template, slug)` → `{slug}` replaced, an empty slug as `…`.
    - `DISCOVERY_COPY`: „Aus Discovery laden“, „Lade…“; `NO_ISSUER = 'Bitte zuerst eine Issuer-URL eingeben.'`; `discovered(host)` `Endpunkte übernommen von ${host}. Prüfen Sie sie vor dem Speichern.`; throttled „Zu viele Abrufe in kurzer Zeit. Bitte warten Sie eine Minute.“; fallback „Discovery ist fehlgeschlagen.“; dialog title „Eingetragene Endpunkte ersetzen?“, lead „Discovery liefert für diese Felder andere Werte:“, „bisher“, „neu“, „Behalten“, „Ersetzen“.
    - `type DiscoveredEndpoints = { issuer: string; authorization_endpoint: string; token_endpoint: string; userinfo_endpoint: string | null; jwks_uri: string }`.
    - `discoveryOutcome(result: JsonPostResult): { kind: 'ok'; endpoints: DiscoveredEndpoints } | { kind: 'error'; tone: 'danger' | 'warning'; text: string }` — `invalid` → `message` or the fallback; `throttled` → warning; `failed` or an `ok` body without the four strings → fallback.
    - `ENDPOINT_FIELDS = ['authorization_endpoint', 'token_endpoint', 'userinfo_endpoint', 'jwks_uri'] as const`.
    - `discoveryConflicts(current: Record<EndpointField, string>, found: DiscoveredEndpoints): { field: EndpointField; before: string; after: string }[]` — a field conflicts when it is filled and differs from the found value (`null` counts as `''`).
    - `mergeDiscovery(current, found, replaceConflicts: boolean): Record<'issuer' | EndpointField, string>` — the issuer always takes the normalised value (or keeps the typed one when empty); empty and equal fields take the found value; conflicting fields take it only with `replaceConflicts`.
- **`Form.vue`** (prop `mode: 'create' | 'edit'`, `hasSecret`, `redirectUriTemplate`): the injection stays; four `Card` sections:
  - Verbindung: Name, Slug, `RedirectUriField` (`redirectUriFor` live from the typed slug, mono, `CopyButton` of the full value in `LabelScope`, the hint), Client-ID, Client-Secret `Input type="password"` (edit: placeholder `SECRET_KEEP` + `SECRET_ROTATE_HINT`, never pre-filled).
  - Endpunkte: Issuer `Input` + `Button` „Aus Discovery laden“ (`loading`, label „Lade…“ while running); then `postJson(route('admin.oidc.discover'), { issuer })` → `discoveryOutcome`; on `ok` with conflicts open `DiscoveryOverwriteDialog`, else merge at once; success `Callout tone="success"` `discovered(host)`, error `Callout` with the outcome tone; the four endpoint fields and Scopes.
  - Kontoanlage: „Selbstregistrierung erlauben“ `Switch` + hint; Standard-Organisation clearable `SearchSelect` (empty → `''`, no „Keine“ option); Standard-Rolle `Select` + the defaults hint.
  - Sicherheit: Aktiv `Switch` + hint; trust `Switch` with `Callout tone="warning"` `TRUST_WARNING` only while it is on.
  - Every field's server error via `FormField`.
- **`DiscoveryOverwriteDialog.vue`**: brix `Dialog` listing the conflicts as `DescriptionList` rows (label, bisher, neu in mono); „Behalten“ → `mergeDiscovery(…, false)`, „Ersetzen“ → `true`.
- **`Create.vue`:** defaults unchanged (`openid email profile`, everything off, role `member`); transform `userinfo_endpoint`/`default_organization_id` `'' → null`; POST as today.
- **`Edit.vue`:** `PageHeader` „OIDC-Provider bearbeiten“ with real crumbs; `useForm` from the props with `client_secret: ''`; the same transform plus `client_secret: '' → null`; `form.put(route('admin.oidc.update', id), { preserveScroll, onSuccess: () => form.reset('client_secret') })`; footer `Button`s „Abbrechen“ (index) and „Speichern“.

- [ ] Vitest: `redirectUriFor` (slug, empty); `discoveryOutcome` for `ok`, an `ok` body missing `jwks_uri`, `invalid` with and without `message`, `throttled`, `failed`; `discoveryConflicts` (empty field, equal field, differing field, typed userinfo vs `null`); `mergeDiscovery` keep and replace, issuer normalised, empty issuer from discovery keeps the typed one. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `OidcProviderAdmin`, `OidcProviderEdit`, `FormPages`, `FormValidationE2E`, `CreateFormRedirect`, `OidcRequiresTls`.
- [ ] Commit `feat(admin): OIDC provider forms in sections with an edit page and safe discovery`.

### Task 15: Nav and terminology (V89)

**Files:**
- Modify: `lib/consoleNav.ts` + `consoleNav.test.ts`; any remaining „OIDC / SSO“ or customer-page „diese Organisation“ string in the four page directories (`grep`)

**Interfaces:**
- **Produces:** in „Verwaltung“ (super only) the entries `['Kunden', 'Nutzer', 'Robots', 'OIDC-Provider']`, icons unchanged.

- [ ] Vitest (`consoleNav.test.ts`): the super „Verwaltung“ section is exactly those four labels; `navCurrent(nav, '/admin/oidc/abc/edit')` is `/admin/oidc`; the customer-admin case has no „Verwaltung“. Fail, implement, pass.
- [ ] `grep -rn "OIDC / SSO\|diese Organisation\|dieser Organisation" resources/js/pages/admin/{organizations,users,robots,oidc} resources/js/lib` → only the user-side „Organisation“ uses V89 keeps remain; fix any other.
- [ ] Run the gates.
- [ ] Commit `feat(admin): one name per thing in the Verwaltung nav`.

### Task 16: Whole-group check

**Files:** none new; fixes go into the file they belong to, each with its own commit.

- [ ] `grep -rnE "@/components/ui/|InputError|window\.(confirm|prompt)|copper|verdigris|emerald-|red-[0-9]|sidebar-border/|bg-muted/(30|50)|break-all" resources/js/pages/admin/{organizations,users,robots,oidc}` → no hits.
- [ ] `grep -rn "kontorfix/DataTable.vue" resources/js/pages` → only `settings/AccessTokens.vue` and `settings/ApiKeys.vue`.
- [ ] Full gates: `ddev exec npx vitest run </dev/null`; `ddev exec npm run types`, `lint:check`, `check:props`, `build`; `ddev exec vendor/bin/pint --test`; `ddev exec vendor/bin/phpstan analyse`; `ddev exec php artisan test --filter='Organization|User|Robot|Oidc|Slug|RegistryType|Licence|FormPages|FormValidation|CreateFormRedirect|OperatorBoundary|AdminMutation|HumanDirectory|CredentialPasswordConfirmation|ApiKey|TokenDeprovisioning' </dev/null`. All green.
- [ ] Look at every rebuilt page in light and dark and at phone width (the Kunde tab list scrolls sideways, the robots key list and the OIDC table stay readable). Walk the five Review Focus paths by hand once, the robot key detour included (log in fresh so `password.confirm` asks).
- [ ] Report: plan-copy sentences used, brix gaps (ConfirmDialog without a refusal-only state, no warning tone, SaveBar without a changed-fields list), the hosts touched of each shared part, and any test whose assertion changed with its reason.
