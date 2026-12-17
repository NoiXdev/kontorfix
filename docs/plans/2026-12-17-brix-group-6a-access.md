# brix group 6a: Admin, Zugriff (Tokens, Git-Tokens, Mirror-Quellen, Webhooks, Benachrichtigungen) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the pages below on brix from the approved mockups, with the owner-approved decisions V52–V69:
- `admin/tokens/{Index,Create}`;
- `admin/git-credentials/{Index,Create,Edit}`;
- `admin/mirror-sources/{Index,Create,Edit}`;
- `admin/webhooks/{Index,Create,IncomingCreate}` and the new `admin/webhooks/Edit`;
- `admin/notification-recipients/{Index,Create}`, plus the sidebar entry and the digest link.

**Architecture:**
- **Backend first, in three tasks.**
  - Tokens revoke instead of delete and carry status, kind and owner (V52, V54, V58); the git-token test is throttled and its 422 names the field in German (V59).
  - Mirror sources carry `has_auth`, a redacted URL and `packages_count`, and accept `remove_auth_token` (V61, V67); recipients need an event and get an Aktiv toggle route (V65); both Create pages name the target organization (V64).
  - Webhooks get the full lifecycle (V53): enable/disable for outgoing and incoming, an edit page, a test ping, redelivery of a failed delivery; plus `?tab=ausgehend` after store (V62), ISO twins and ids (V63) and server-side URL redaction (V66).
- **Then one shared-helpers task** (held reveals, a JSON post, instant toggles, date and plural helpers, copy-button labels).
- **Then one task per page family.** Copy and pure logic go into tested `.ts` modules next to the pages: `tokens/tokens.ts`, `git-credentials/gitCredentials.ts`, `mirror-sources/mirrorSources.ts`, `webhooks/webhooks.ts`, `notification-recipients/recipients.ts` (inventory §8.17).
- **Existing modules keep every export unchanged:** `tokenForm.ts`, `gitCredentialForm.ts`, `mirrorSourceForm.ts`, `webhookForm.ts`, `recipientForm.ts` (types may gain fields), `portalTokens.ts`, `registryPage.ts`. The token page reuses `portalTokens.ts` and `TOKEN_COPY` instead of copying them; the webhook page imports `webhookEventOptions` and `incomingWebhookProviderOptions` instead of redeclaring them.
- **Console toasts already exist.** ShellToasts (V20) shows every `flash.success`. No page mounts a toast; error toasts use brix `toast.error`.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- page: PageHeader, Card, Badge, Callout, EmptyState, Tooltip, StatusDot, RelativeTime, JsonViewer, Disclosure, Tabs;
- tables: DataTable (with `expandedKeys` and `rowActions`), FilterBar, SearchField, SearchSelect, SelectField, ResultCount;
- forms: FormField, Input, SegmentedChoice, Switch, Checkbox, Button;
- copy: CopyField (`once`, `masked`), CopyButton;
- dialogs: ConfirmDialog.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 6, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-6-admin-access/inventory-a-access.md`. §7 is the contract checklist. Of §8, only the proposals that became V52–V67 are in scope; V68 and V69 answer the plan's open questions.
**Approved mockups:** `.superpowers/brainstorm/46787-1797509352/content/admin-6a1.html` (tokens, git tokens, mirror sources) and `admin-6a2.html` (webhooks, recipients, nav).
**Decisions:** `.superpowers/sdd/group-6-admin-access/decisions.md`; details per V in `proposals-6a.md`. Earlier decisions V1–V51 hold, V34 included on the token pages. V68: the token list's Status filter starts at „Aktiv“ and is applied on the server. V69: the webhook edit page can remove a stored secret.
**Pattern pages (already on brix):**
- `pages/admin/upstreams/Index.vue`: DataTable, FilterBar, `useTableState`, `StatusDot` Ja/Nein, "Token" badge;
- `pages/admin/upstreams/partials/DeleteUpstreamDialog.vue`: ConfirmDialog + `useConfirmVisit`, words in their own ref;
- `pages/admin/upstreams/Form.vue`: write-only token, „Gespeicherten Token entfernen“, fixed registry on edit;
- `pages/admin/groups/Show.vue` + `partials/RegistryTokens.vue`: `useUrlTab` + brix `Tabs`; the held token reveal; expiry select;
- `components/kontorfix/RetentionRulesEditor.vue`: `LabelScope` override.

## Global Constraints

- **Contract.**
  - Inertia names, routes, verbs, flash keys (`success`, `plainTextToken`, `incomingWebhookSecret`, `incomingWebhookUrl`) and every prop of inventory §1–§5 stay. Props and routes are only added; the additions are listed per backend task.
  - One prop value changes shape on purpose: outgoing webhook `url` on the index and in `audit.outgoing` is redacted (V66), and mirror `url` on the index is userinfo-redacted (V61). The full value stays only on the edit pages.
  - One prop narrows on purpose: the token index answers only active tokens unless `?status=` asks otherwise (V68); today it already leaves out revoked ones.
  - One redirect changes on purpose: webhook `store` goes to `admin.webhooks.index` with `tab=ausgehend` (V62).
  - Token mint payload stays `{name, organization_id, group_id ('' or uuid), ability}`, plus `expires_at` only for a chosen expiry (`withExpiry`, V58). The password-confirm detour is untouched.
  - Server flags (`is_own`, `badge`, `status`, `kind`, `has_auth`, `has_secret`, `enabled`, `success`, `signature_valid`) are never re-derived in the browser.
  - A changed test says why in its commit body.
- **Copy.**
  - Template-only strings of a rebuilt page move unchanged into that page's module (inventory §7 item 12), unless a V-decision changes them.
  - Changes by decision: V34 — every visible „Gruppe“ on the token pages becomes „Registry“, „Alle Gruppen“ becomes „Alle Registries“ (confirmed by the owner); V57 — confirm questions become dialog titles with a subject and a description; V61 — the mirror edit placeholder; V62 — „Eingehende Webhooks“ / „Ausgehende Webhooks“ become h2 under one h1 „Webhooks“; V67 — real plurals and provider labels.
  - New copy is the mockup's, verbatim, placed in a `.ts` module with a vitest and no brix import. Where the mockup shows no text for a state the plan needs (0 and 1 packages in a delete dialog, the incoming-delete description), the plan's sentence is marked "plan copy" and named in the task report.
  - German, formal register („Sie“). Keep each sentence's register.
- **Colours.** In a file a task rebuilds, use theme roles only:
  - no raw palette (`emerald-*`, `red-*`), no hex;
  - no `copper`/`verdigris`, no `border-sidebar-border/…`, no `bg-muted/30|40`, no `text-[10px] uppercase` chips;
  - no shadcn `@/components/ui/*` import, no `InputError` (brix `FormField` error);
  - `text-destructive` is allowed for plain danger text;
  - light-mode text reaches 4.5:1.
- **lib modules.** `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`. Icons come from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`. The copy-button labels („Kopiert!“, „Anzeigen“, the Sie-register key hints) are overridden through `components/kontorfix/LabelScope.vue` with `COPY_LABELS_DE` (Task 4), around every reveal and copy button of this group.
- **brix tables.** `TableCell` and `TableHead` default to `whitespace-nowrap`.
  - Long or prose cells get `class="whitespace-normal [overflow-wrap:anywhere]"` (as upstreams): token names, git host, mirror URL, webhook URLs, incoming URLs, recipient e-mail, the audit repo URL.
  - Never use `break-all`.
  - brix `DataTable` has no row class: a revoked token row is greyed inside each cell slot (`text-muted-foreground`). Note the gap in the report.
- **brix dialogs.**
  - Every former `window.confirm` (7) becomes `ConfirmDialog` driven by `useConfirmVisit` (V57): `open`, `title`, `subject`, `description`, `confirmLabel`, `cancelLabel`, `tone`, `busy`, `error`.
  - Words live in their own ref, taken when the dialog opens; `open` is a separate boolean, the target stays set while it closes (the `DeleteUpstreamDialog.vue` pattern).
  - ConfirmDialog has no slot: a secondary line from the mockup (org · registry · right, provider · host) is the first sentence of `description`, as `deleteUpstreamDialog` does.
  - On the two pages that hold a reveal (tokens, webhooks), every mutating visit passes `preserveState: true` next to the `useConfirmVisit` callbacks, so the page does not remount and the held reveal survives (V56).
- **brix gaps.** No `node_modules` patches. A gap becomes a small kontorfix part plus a note in the task report.
- **Shared parts stay intact in their other hosts.** A task touching one names its hosts in the report:
  - `useTableState` (domains, groups, packages, upstreams, portal pages): Task 4 adds an opt-in filter `default`; a filter without one behaves byte-for-byte as before;
  - `useConfirmVisit` (domains, upstreams, retention, sweeper);
  - `useUrlTab` / `lib/urlTabs.ts` (groups/Show);
  - `composables/previewTransport.ts` (`useRetentionPreview`, ScanBlocking): `postPreviewJson` stays byte-identical;
  - `portalTokens.ts`, `registryPage.ts` (portal Registry, RegistryTokens): read only;
  - `lib/dates.ts` (many): additions only;
  - `lib/consoleNav.ts` (both shells);
  - old `components/kontorfix/DataTable.vue`, `components/ui/{tabs,checkbox,switch,searchable-select}`: still used elsewhere or left for a cleanup pass, so do not delete them.
- **Not in scope:**
  - group 6b pages (organizations, users, robots, oidc), except the one link in `organizations/Show.vue` (Task 11);
  - inventory §8 items not mapped to a V-number: test mail for recipients, §8.20 test gaps beyond what the tasks add, §8.21 picker clamp, cross-tenant filtering in `DispatchOutgoingWebhooks` (§8.15; the UI only says it, V64);
  - the API (`routes/api.php` webhooks, `Api/V1/RegistryTokenController`): unchanged.
- **Gates**, in order:
  - `ddev exec npx vitest run </dev/null` (only inside DDEV);
  - `ddev exec npm run types`, then `lint:check`, `check:props`, `build`;
  - when PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse`, and the touched Pest files via `ddev exec php artisan test --filter=… </dev/null`.
  - Pest runs serially, never `--parallel`.
- **Commits.**
  - Conventional Commits, one per task, on branch `feat/brix-admin-access` cut from `main`.
  - Body lines at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **Revoked means revoked, and stays visible.**
   - DELETE sets `revoked_at` and keeps the row; a second DELETE keeps the first time.
   - `findByPlainText` refuses the token at once; the dashboard count and the registry Tokens tab (both `notRevoked()`) do not change.
   - The token index is not paginated, so the server filters by Status (V68): with no `status` it ships no revoked or expired rows, and an ever-growing pile of revoked scanner tokens never reaches the default page.
   - Under „Widerrufen“ or „Alle“ (`status=revoked|all`) the row shows as „widerrufen am …“, greyed, without a revoke button.
   - Owner: Tasks 1 and 5.
2. **One-time values survive and never leak.**
   - The token and the incoming secret + URL stay after sort, filter, search, revoke, delete, toggle and regenerate; only „Schließen“ or leaving the page clears them.
   - After „Secret neu erzeugen“ the reveal scrolls into view and takes focus.
   - Full outgoing URLs reach the browser only on the edit page; the webhook secret and the mirror token never; a mirror URL's userinfo is `***` on the index.
   - Owner: Tasks 3, 4, 5, 7, 8.
3. **Server gates of the new webhook routes.**
   - Every new route is super-only and passes `assertCanTouchWebhook` (outgoing) the way delete does.
   - A disabled webhook refuses test and redelivery with 409; a successful delivery refuses redelivery with 422.
   - A failed test ping does not reach the failure digest.
   - Owner: Task 3.
4. **Honest messages.**
   - The git test shows `errors.repository_url[0]` on 422, the throttle sentence on 429, „Test fehlgeschlagen.“ only for network/5xx.
   - The mirror type lock says the server's sentence, in the right number, before submit.
   - Recipients and webhooks without an event are refused with „Wählen Sie mindestens ein Event.“
   - Owner: Tasks 1, 2, 6, 7, 10, 11.
5. **Tabs and targets.**
   - Creating an outgoing webhook lands on „Ausgehend“; delete, toggle, test and redelivery come back to the tab they were sent from (Referer-based `back()` keeps `?tab=`).
   - A click on a recent delivery opens its audit entry, expanded and scrolled into view.
   - Owner: Tasks 3, 8, 9.
6. **Defaults and removals (V68, V69).**
   - A first visit to Tokens shows only active tokens, filtered by the server, with a clean URL (no `status=`); „Alle“ writes `status=all` and shows revoked rows; „Zurücksetzen“ returns to „Aktiv“. No other table changes behaviour.
   - „Gespeichertes Secret entfernen“ clears the secret, so deliveries go out unsigned; sent together with a new secret, the update is refused and nothing changes.
   - Owner: Tasks 3, 4, 5, 10.

---

### Task 1: Backend for V52, V54, V58, V68 (tokens) and V59 (git-token test)

**Files:**
- Create: `app/Enums/TokenStatus.php`, `app/Enums/TokenKind.php`
- Modify: `app/Models/RegistryToken.php`, `app/Http/Controllers/Admin/TokenController.php`, `routes/web.php` (line 153), `lang/de/validation.php` (`attributes`)
- Test: `tests/Feature/Admin/TokenCrudTest.php`, `tests/Feature/Admin/CrossOrgWriteProtectionTest.php`, `tests/Feature/Admin/TokenOrgScopeGuardTest.php`, `tests/Feature/Admin/GitCredentialHostBindingTest.php`

**Interfaces (Produces):**
- **`enum TokenStatus: string`** `Active = 'active'`, `Expired = 'expired'`, `Revoked = 'revoked'`.
- **`enum TokenKind: string`** `Personal = 'personal'`, `Scanner = 'scanner'`.
- **`RegistryToken::status(): TokenStatus`** — Revoked when `revoked_at` is set (wins over expiry), Expired when `expires_at` is not after `now()`, else Active.
- **`RegistryToken::kind(): ?TokenKind`** — Scanner when `for_scanner`, else Personal when `user_id` is set, else null.
- **`TokenController@destroy`**: after the scope guard, `forceFill(['revoked_at' => now()])->save()` only when `revoked_at` is null (`revoked_at` is not fillable). Flash stays „Token widerrufen.“. The docblock says why: the UI and the flash say „widerrufen“, and revoked rows are kept for audit (`scopeNotRevoked`).
- **`RegistryToken::scopeInStatus(Builder $query, ?TokenStatus $status)`**: null or Active → not revoked and (`expires_at` null or after `now()`); Expired → not revoked and `expires_at` not after `now()`; Revoked → `revoked_at` set. The same boundaries as `status()`.
- **`TokenController@index`**: replaces `notRevoked()` with the Status filter (V68), scope filter and `latest()` stay, eager-load `user:id,name`.
  - It reads `status` from the query: absent or unknown → active only; `expired`, `revoked` → those rows; `all` → every row (no `inStatus`).
  - The list is not paginated (`->get()`), so this is what keeps revoked scanner tokens (one per scan) off the default page.
  - Each row gains:
    - `status` (`TokenStatus` value);
    - `kind` (`TokenKind` value or null);
    - `owner` (`user.name` for a personal token, else null);
    - `revoked_at` (`Y-m-d` or null).
    - Existing keys stay as they are, including `expires_at` as `Y-m-d` and `last_used_at_iso`.
- **Route** `git-credentials/{gitCredential}/test` gains `->middleware('throttle:10,1')`, with the comment `packages.probe` has.
- **`lang/de/validation.php` attributes:** `'repository_url' => 'Repository-URL'` (this also names the field in the package forms' messages; say so in the commit body).

- [ ] Pest, failing first:
  - `TokenCrudTest`: replace „revokes tokens by deletion“ with „revokes a token by marking it and keeps the row“: DELETE redirects, flash `Token widerrufen.`, `fresh()->revoked_at` not null, `RegistryToken::findByPlainText($plain)` null.
  - „keeps the first revocation time“: `travelTo` two moments; the second DELETE leaves `revoked_at` at the first.
  - Status filter, with one active, one expired (`expires_at` yesterday via `forceFill`) and one revoked token:
    - no `status` → `has('tokens', 1)`, the active one, status `active`;
    - `?status=all` → 3 rows with statuses `active`, `expired`, `revoked`; the revoked row's `revoked_at` is today as `Y-m-d`;
    - `?status=revoked` → only the revoked one; `?status=expired` → only the expired one.
  - „marks personal and scanner tokens with their owner“: `issue(..., owner: User named 'Jana Becker')` → `kind` `personal`, `owner` `Jana Becker`; a `for_scanner` token → `scanner`, `owner` null; a plain token → both null.
  - „accepts an expiry from the admin form“: POST with `expires_at` = today + 90 days → stored `expires_at->toDateString()` equals it.
  - `CrossOrgWriteProtectionTest` line 65: `expect($own->fresh()->revoked_at)->not->toBeNull()`. `TokenOrgScopeGuardTest` line 25: also `->revoked_at` stays null.
  - `GitCredentialHostBindingTest`: the mismatch answers `assertJsonPath('errors.repository_url.0', $cred->hostMismatchMessage())`; an `http://` URL answers `errors.repository_url.0` = `Das Feld Repository-URL muss eine gültige URL sein.`; with `Process::fake`, ten POSTs pass and the eleventh answers 429.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `TokenCrud`, `TokenOrgScopeGuard`, `CrossOrgWriteProtection`, `ScopeFiltering`, `GitCredentialHostBinding`, `GitCredentialManagement`, `DashboardStats` and `Dashboard` (token count), `GroupDetail`, `PersonalTokenFlow`.
- [ ] Commit `feat(admin): keep revoked tokens and name the git test's refusals`. Body: why `TokenCrudTest` and `CrossOrgWriteProtectionTest` changed (V52).

### Task 2: Backend for V61, V64 (recipients), V65 and the V55 link target

**Files:**
- Create: `app/Http/Requests/Admin/SetEnabledRequest.php`
- Modify:
  - `app/Http/Controllers/Concerns/ScopesToAdministeredOrgs.php` (`creationTarget()`);
  - `app/Http/Controllers/Admin/MirrorSourceController.php`, `app/Http/Requests/Admin/MirrorSourceRequest.php`;
  - `app/Http/Controllers/Admin/NotificationRecipientController.php`, `app/Http/Requests/Admin/StoreNotificationRecipientRequest.php`;
  - `routes/web.php` (recipients resource).
- Test: `tests/Feature/Admin/MirrorSourceCrudTest.php`, `tests/Feature/Admin/NotificationRecipientCrudTest.php`, `tests/Feature/Admin/NotificationRecipientOrgScopeTest.php`

**Interfaces (Produces):**
- **`creationTarget(): array{name: string, from_scope: bool}`** in the trait: the organization `resolveCreationOrg(null)` would pick — the active scope (`OrgScope::creationOrganizationId()`), else the caller's home organization — with `from_scope` true only for the first. Used by both Create pages (here and Task 3).
- **`SetEnabledRequest`**: `enabled` `['required', 'boolean']`. Reused by Task 3.
- **Mirror sources:**
  - index rows: `url` → `CredentialUrl::redact($s->url)`; new `has_auth` => `(bool) $s->auth_token`.
  - edit `source` gains `has_auth` and `packages_count` (`packages()->count()`); `url` stays the stored value.
  - `MirrorSourceRequest`: `'remove_auth_token' => ['sometimes', 'boolean']`.
  - update: a filled `auth_token` replaces; else a true `remove_auth_token` sets it to null; else keep (the upstream rule). Store ignores `remove_auth_token`.
  - The type-lock sentence gets its number right: `1` → „Der Typ kann nicht geändert werden, solange 1 Paket diese Quelle nutzt.“, otherwise „Der Typ kann nicht geändert werden, solange {n} Pakete diese Quelle nutzen.“ (V67). Task 7 pins the same two strings.
- **Recipients:**
  - `StoreNotificationRecipientRequest`: `'events' => ['required', 'array', 'min:1']`; `messages()` maps `events.required` and `events.min` to „Wählen Sie mindestens ein Event.“. Existing rows without events stay untouched.
  - Route: the resource gains `update` → `PUT|PATCH admin/notification-recipients/{notification_recipient}`, name `admin.notification-recipients.update`.
  - `update(SetEnabledRequest, NotificationRecipient)`: the same `abort_unless(in_array(… scopedOrgIds()))` 403 as `destroy`; sets only `enabled`; `back()->with('success', 'Empfänger aktualisiert.')`.
  - index gains `cadence_organization_id` (`OrgScope::creationOrganizationId()`, null in „all“): the page links „Ausfall-Digest“ to that organization, else to the organizations list.
  - create gains `target_organization` (`creationTarget()`).

- [ ] Pest, failing first:
  - Mirror: a factory source with url `https://deploy:secret@repo.example.com/composer` and a token → index `url` `https://***@repo.example.com/composer`, `has_auth` true; without a token `has_auth` false; edit `source.url` is the stored URL, `has_auth` true, `packages_count` 2.
  - Mirror update: blank token + `remove_auth_token: true` → `fresh()->auth_token` null; a new token + `remove_auth_token: true` → the new token.
  - Mirror type lock with one package: the error contains `solange 1 Paket diese Quelle nutzt`. The existing two-package case still passes.
  - Recipients: store with `events: []` and without `events` fails on `events` with „Wählen Sie mindestens ein Event.“.
  - PATCH `enabled: false` → `fresh()->enabled` false, flash `Empfänger aktualisiert.`; a body with `email` changes nothing else; a recipient of an org outside the scope → 403; a non-super admin → 403.
  - Create: scoped to `$otherOrg` → `target_organization.name` is its name and `from_scope` true; unscoped super-admin → home org, `from_scope` false. Index `cadence_organization_id` follows the same scope.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `MirrorSourceCrud`, `MirrorSourceOrgScopeGuard`, `NotificationRecipientCrud`, `NotificationRecipientOrgScope`, `CreateFormRedirect`, `SendNotificationDigest`.
- [ ] Commit `feat(admin): mirror token state, recipient events and an active toggle`.

### Task 3: Backend for V53, V62, V63, V64 (webhooks), V66 and V69

**Files:**
- Create: `app/Support/WebhookUrl.php`, `app/Http/Requests/Admin/UpdateWebhookRequest.php`, `resources/js/pages/admin/webhooks/Edit.vue` (stub, see below), `tests/Unit/WebhookUrlTest.php`, `tests/Feature/Admin/WebhookLifecycleTest.php`
- Modify: `app/Http/Controllers/Admin/WebhookController.php`, `app/Http/Requests/Admin/StoreWebhookRequest.php`, `app/Jobs/DeliverWebhook.php`, `routes/web.php` (super group)
- Test: `tests/Feature/Admin/WebhookCrudTest.php`, `CreateFormRedirectTest.php`, `WebhookAccessBoundaryTest.php`, `WebhookOrgScopeTest.php`, `IncomingWebhookManagementTest.php`

**Interfaces (Produces):**
- **`final class WebhookUrl`**, `public const MARKER = '••••'`, `public static function redact(string $url): string`:
  - keeps scheme, host and port, drops userinfo;
  - keeps the first path segment; when anything follows it (more segments, a query, a fragment), appends `/••••`;
  - a value `parse_url` cannot read comes back as `MARKER`. The docblock says why: chat hooks carry their token in the path (V66).
- **Routes** (super group; the `webhooks/create` order comment is updated, since `webhooks/{webhook}/edit` now exists):
  - resource `webhooks` → `only(['index', 'store', 'edit', 'update', 'destroy'])`: `GET admin/webhooks/{webhook}/edit` `admin.webhooks.edit`, `PUT|PATCH admin/webhooks/{webhook}` `admin.webhooks.update`;
  - `PATCH admin/webhooks/{webhook}/enabled` → `toggle`, `admin.webhooks.toggle`;
  - `POST admin/webhooks/{webhook}/test` → `test`, `throttle:10,1`, `admin.webhooks.test`;
  - `POST admin/webhook-deliveries/{delivery}/redeliver` → `redeliver`, `throttle:10,1`, `admin.webhook-deliveries.redeliver`;
  - `PATCH admin/incoming-webhooks/{incoming}/enabled` → `toggleIncoming`, `admin.incoming-webhooks.toggle`.
- **`StoreWebhookRequest::messages()`**: `events.required` and `events.min` → „Wählen Sie mindestens ein Event.“
- **`UpdateWebhookRequest extends StoreWebhookRequest`**: parent rules without `organization_id`, `secret` nullable (blank keeps) plus `prohibited_if_accepted:remove_secret`, `'remove_secret' => ['sometimes', 'boolean']` and `'enabled' => ['sometimes', 'boolean']` (V69). A new secret and the removal together are refused, not resolved: `messages()` maps `secret.prohibited_if_accepted` to „Ein neues Secret und „Gespeichertes Secret entfernen“ schließen sich aus.“ (plan copy).
- **`WebhookController`:**
  - `index`: webhook rows `url` → `WebhookUrl::redact`; `recent_deliveries[]` gains `id` and `delivered_at_iso`; `audit.outgoing[]` gains `webhook_id`, `delivered_at_iso`, and its `url` is redacted; `audit.incoming[]` gains `incoming_webhook_id` and `received_at_iso`.
  - `create`: prop `target_organization` (`creationTarget()`).
  - `store`: `redirect()->route('admin.webhooks.index', ['tab' => 'ausgehend'])`, flash unchanged.
  - `edit(Webhook)`: `assertCanTouchWebhook`; renders `admin/webhooks/Edit` with `webhook: {id, url (stored, full), events, enabled, has_secret, organization}`. Never the secret.
  - `update(UpdateWebhookRequest, Webhook)`: guard; sets `url`, `events`, `enabled` when sent; a true `remove_secret` sets `secret` to null, else a filled `secret` replaces, blank keeps; organization never changes; `back()` „Webhook aktualisiert.“.
  - `toggle(SetEnabledRequest, Webhook)`: guard; sets `enabled`; `back()` „Webhook aktualisiert.“.
  - `test(Webhook)`: guard; `abort_unless($webhook->enabled, 409, WEBHOOK_DISABLED)`; dispatches `DeliverWebhook($webhook, DeliverWebhook::PING, ['event' => 'ping', 'webhook_id' => …, 'occurred_at' => ISO])`; `back()` „Test-Ping eingereiht.“.
  - `redeliver(WebhookDelivery $delivery)`: guard on its webhook; `abort_if($delivery->success, 422, 'Nur eine fehlgeschlagene Zustellung lässt sich erneut senden.')`; 409 when the webhook is disabled; dispatches `DeliverWebhook($webhook, $delivery->event, $delivery->payload ?? [])`; `back()` „Zustellung eingereiht.“.
  - `toggleIncoming(SetEnabledRequest, IncomingWebhook)`: sets `enabled`; `back()` „Eingehender Webhook aktualisiert.“.
  - `private const WEBHOOK_DISABLED = 'Der Webhook ist ausgeschaltet. Schalten Sie ihn unter „Ausgehend“ ein und versuchen Sie es erneut.'`
- **`DeliverWebhook`**: `public const PING = 'ping'`; `failed()` returns early for a ping, so a test does not feed the failure digest. Tries and backoff unchanged.
- **`Edit.vue` stub**: `AppLayout` + `PageHeader` „Webhook bearbeiten“ and the typed `webhook` prop, so `assertInertia` finds the page (`inertia.testing.ensure_pages_exist` is true). Task 10 builds it out.

- [ ] Pest, failing first:
  - `WebhookUrlTest` (unit):
    - `https://chat.kadenz.example/hooks/T04QK2B/B07ZP1R/x9Lm2Qv8sKd3` → `https://chat.kadenz.example/hooks/••••`;
    - `https://alt.example/hook` → unchanged;
    - `https://ci.acme.example/kontorfix/abc?token=x` → `https://ci.acme.example/kontorfix/••••`;
    - `https://hooks.example.com?key=abc` → `https://hooks.example.com/••••`;
    - `https://user:pw@h.example/a` → `https://h.example/a`;
    - `http://h.example:8080/a/b` → `http://h.example:8080/a/••••`.
  - `WebhookLifecycleTest`:
    - toggle off and on: `enabled` follows, flash `Webhook aktualisiert.`; incoming toggle the same with `Eingehender Webhook aktualisiert.`, and a disabled incoming hook answers 404 at its receiver URL.
    - edit: props carry the full URL, `has_secret`, no `secret` key; scoped to another org → 403.
    - update: url and events change; blank secret keeps it, a new one replaces it; `remove_secret: true` → `fresh()->secret` null and the index row's `has_secret` false; a new secret + `remove_secret: true` → error on `secret` with the sentence above, secret unchanged; `events: []` fails with „Wählen Sie mindestens ein Event.“.
    - test: `Queue::fake()` → `DeliverWebhook` pushed with `event` `ping`; a disabled webhook → 409, nothing pushed.
    - redeliver: a failed delivery → pushed with its event and payload, flash `Zustellung eingereiht.`; a successful one → 422; a disabled webhook → 409.
    - `Event::fake([WebhookDeliveryFailed::class])`: `failed()` of a ping dispatches nothing; of `sync.failed` dispatches once.
    - index: a webhook with a token path shows `https://chat.example/hooks/••••`; `recent_deliveries.0` has `id` and `delivered_at_iso`; `audit.outgoing.0` has the redacted `url` and `webhook_id`; `audit.incoming.0` has `received_at_iso` and `incoming_webhook_id`.
    - delete from `/admin/webhooks?tab=ausgehend` (`->from(...)`) redirects back there.
    - create carries `target_organization` (scoped and unscoped, as in Task 2).
  - `CreateFormRedirectTest` line 149: `assertRedirect(route('admin.webhooks.index', ['tab' => 'ausgehend']))` (V62, say why in the body).
  - `WebhookAccessBoundaryTest`: a customer-org admin gets 403 on edit, update, toggle, test, redeliver and the incoming toggle.
  - `WebhookCrudTest` line 9 still passes with the redacted URL; adjust only its URL assertion if it compares the full value.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `WebhookUrl`, `WebhookLifecycle`, `WebhookCrud`, `WebhookOrgScope`, `WebhookAccessBoundary`, `IncomingWebhookManagement`, `CreateFormRedirect`, `FormPages`, `OutgoingWebhook`, `WebhookDeliveryFailedEvent`, `WebhookSsrf`.
- [ ] Commit `feat(admin): webhook lifecycle with edit, toggle, test ping and redelivery`.

### Task 4: Shared helpers (V56, V68)

**Files:**
- Create: `composables/useHeldFlash.ts` + test, `composables/useToggleVisit.ts` + test, `lib/counts.ts` + test, `lib/copyLabels.ts` + test
- Modify: `composables/previewTransport.ts` + `previewTransport.test.ts` (additions only), `lib/dates.ts` + `dates.test.ts` (additions only), `composables/useTableState.ts` + `useTableState.test.ts` (opt-in `default`, V68)

**Interfaces (Produces):**
- **`useHeldFlash<T>(read: () => T | null): { held: Ref<T | null>; clear: () => void }`** — an immediate watch: a non-null value replaces `held`, null is ignored. The docblock says why: the session flash is gone on the next request, and every table interaction is one (inventory 0.5).
- **`postJson(url: string, body: Record<string, unknown>): Promise<JsonPostResult>`** in `previewTransport.ts`, sharing `xsrfToken()` and the headers with `postPreviewJson`, which stays byte-identical. It never rejects.
  - `type JsonPostResult = { kind: 'ok'; data: Record<string, unknown> } | { kind: 'invalid'; errors: Record<string, string[]>; message: string | null } | { kind: 'throttled' } | { kind: 'failed' }`;
  - 2xx → `ok`; 422 → `invalid`; 429 → `throttled`; any other status or a network error → `failed`.
- **`useToggleVisit(failed: string, notify?: (message: string) => void)`** → `{ pending: Ref<ReadonlySet<string>>; toggle: (id: string, send: (callbacks: ToggleVisitCallbacks) => void) => void }`.
  - `notify` defaults to brix `toast.error`.
  - Callbacks: `preserveScroll: true`, `preserveState: true`, `onError`/`onHttpException`/`onNetworkError` → `notify(failed)` and `false`, `onFinish` → removes `id` from `pending`.
  - A second `toggle` for a pending id sends nothing.
- **`packageCount(n: number): string`** → „1 Paket“, „0 Pakete“, „14 Pakete“.
- **`COPY_LABELS_DE`**: `{ copied: 'Kopiert!', copyReveal: 'Anzeigen', copyPressKeys: 'Drücken Sie {keys} zum Kopieren.', copyRevealFirst: 'Zeigen Sie den Wert an und drücken Sie dann {keys} zum Kopieren.' }`, typed `Partial<UiLabels>` via `import type`. Docblock: inventory §7.3 keeps „Kopiert!“, §0.4 the „Sie“ register.
- **`useTableState`, `FilterDef.default?: string`** (V68), opt-in, only as far as the URL needs it (the server does the filtering, Task 1; the client `match` agrees with it):
  - the initial value is the URL param, else `default`;
  - a value equal to `default` is not written to the URL, so the default view keeps a clean URL;
  - for a filter with a default, „no filter“ is `FILTER_ALL = 'all'` (exported), written as `?{name}=all` and matching every row, since an empty param already means the default;
  - `hasActiveFilters` compares against `default`; `reset()` returns to it.
- **`formatDateTime(iso: string, options?: { seconds?: boolean; timeZone?: string }): string`** → `17.12.2026, 09:14` or `17.12.2026, 09:14:07` (`Intl.DateTimeFormat('de-DE')`).

- [ ] Vitest, failing first:
  - `useHeldFlash`: initial value held; source → null keeps it; a new value replaces; `clear()` empties; after `clear()` a null source stays null.
  - `postJson` with a mocked `fetch`: 200 → `ok` with the body; 422 `{message, errors: {repository_url: ['x']}}` → `invalid` with both; 429 → `throttled`; 500 and a rejected fetch → `failed`.
  - `useToggleVisit`: pending while sent, cleared on finish; a 500 calls `notify` with the sentence; a second toggle while pending sends nothing (the `useConfirmVisit.test.ts` style).
  - `useTableState.test.ts`: with `default: 'active'` and no param the value is `active` and `syncUrl` writes no `status`; `setFilter('status', FILTER_ALL)` writes `status=all` and matches every row; a reload with `?status=all` keeps `all`; `reset()` returns to `active` and `hasActiveFilters` is false there; the existing cases stay green unchanged.
  - `packageCount(0|1|2)`; `COPY_LABELS_DE` exact values; `formatDateTime('2026-12-17T09:14:07+00:00', { timeZone: 'UTC' })` with and without seconds.
  - Fail, implement, pass.
- [ ] Run the gates and `useRetentionPreview.test.ts`, `previewTransport.test.ts`.
- [ ] Commit `feat(admin): shared helpers for held reveals, json posts and toggles`.

### Task 5: Tokens (V34, V52, V54, V56, V57, V58, V67, V68)

**Files:**
- Create: `pages/admin/tokens/tokens.ts` + `tokens.test.ts`, `pages/admin/tokens/partials/RevokeTokenDialog.vue`
- Modify: `pages/admin/tokens/Index.vue`, `Create.vue`, `Form.vue`

**Interfaces:**
- **Consumes:** Task 1 props (`status`, `kind`, `owner`, `revoked_at`); `useHeldFlash`, `COPY_LABELS_DE` (Task 4); `abilityChoices`, `abilityLabel`, `newTokenCallout`, `revokeDialog`, `REVOKE_DIALOG_LABELS`, `tokenCountLabel`, `TOKEN_EXPIRY_CHOICES`, `withExpiry` (`portalTokens.ts`); `TOKEN_COPY`, `tokenExpiryLabel` (`registryPage.ts`).
- **Produces, in `tokens.ts`:**
  - `INDEX_COPY`: title „Tokens“; add „Token erstellen“; columns Name, Organisation, Registry, Recht, „Zuletzt genutzt“, „Läuft ab“; filter labels Organisation, Registry, Recht, Status; „Alle“; „Tokens filtern“; „Suchen…“ and „Nach Name suchen“; „Zurücksetzen“; empty „Noch keine Tokens erstellt.“, filtered-empty „Keine Treffer für diese Filter.“; „nie“; „Alle Registries“.
  - `TOKEN_STATUS_OPTIONS`: `active` „Aktiv“, `expired` „Abgelaufen“, `revoked` „Widerrufen“; `TOKEN_STATUS_DEFAULT = 'active'` (V68).
  - `TOKEN_BADGES`: „Persönlich“, „Scanner“, „automatisch angelegt“, „abgelaufen“, „widerrufen“; `revokedOn(day)` → `am ${formatDay(day)}`.
  - `revokeTokenLabel(name)` → `Token ${name} widerrufen`.
  - `revokeTokenDialog(row: { name; organization: string | null; group: string | null; ability })` → `{ title, subject, description, confirmLabel, cancelLabel }`: title and the sentence from `revokeDialog(name)`; description `${organization ?? '—'} · ${group ?? 'Alle Registries'} · ${abilityLabel(ability)}. Er funktioniert danach sofort nicht mehr. Builds, die ihn nutzen, schlagen fehl. Der Token bleibt als „widerrufen“ in der Liste.`; labels from `REVOKE_DIALOG_LABELS`.
  - `REVOKE_TOKEN_FAILED = TOKEN_COPY.revokeFailed`; `REVOKE_TOKEN_FORBIDDEN = 'Der Token konnte nicht widerrufen werden. Er gehört zu einer Organisation, die Sie nicht verwalten.'`
  - `groupOptionsFor(groups: { id; name; organization_id }[], organizationId: string | null)` → `{ value, label }[]` of that organization (all when null). Used by the filter and the form.
  - `FORM_COPY`: title „Token erstellen“, crumbs „Tokens“ › „Erstellen“; labels Name, Organisation, Registry, Recht, „Läuft ab“; placeholder `kadenz-ci`; „Bitte wählen“; „Alle Registries“; `groupHint(org: string | null)` → `Nur Registries von ${org}. Ein Wechsel der Organisation setzt die Registry zurück.` (null → null); „Abbrechen“, „Erstellen“.
- **`Index.vue`:**
  - The reveal: `useHeldFlash(() => page.props.flash.plainTextToken ?? null)`. `Callout` „Neuer Token erstellt“ inside `LabelScope :labels="COPY_LABELS_DE"`, `CopyField once` with `newTokenCallout().copyLabel`, the `warning` slot carrying `newTokenCallout().note`, „Schließen“ calls `clear()`.
  - `PageHeader` with „Token erstellen“ (link to `admin.tokens.create`).
  - `useTableState` keeps `sort`, `direction`, `q`, `org`, `group`, `ability` and adds `status` with `default: 'active'` (V68, Task 4). A change goes to the controller as `?status=` through `useTableState`'s `router.get`, and the server filters (Task 1); search over `name`; date sort on `last_used_at_iso` and `expires_at`.
  - Filters: Organisation `SearchSelect`; Registry `SearchSelect` over `groupOptionsFor(groups, org filter)`, cleared when the org filter changes to an org it does not belong to; Recht `SelectField` with „Alle“; Status `SelectField` with „Alle“ (`FILTER_ALL`) + `TOKEN_STATUS_OPTIONS`, starting at „Aktiv“.
  - `ResultCount` with `tokenCountLabel` (the total is what the server sent for this status).
  - Cells: name in mono, wrapping, struck through and muted when revoked; under it the kind badge (`Persönlich` `tone="info"` + owner, `Scanner` neutral + „automatisch angelegt“) or „widerrufen“ + `revokedOn`. Organisation or `—`. Registry, or „Alle Registries“. Recht as neutral `Badge`. „Zuletzt genutzt“ as `RelativeTime` on `last_used_at_iso`, or „nie“. „Läuft ab“: `—` when revoked; `Badge tone="danger"` „abgelaufen“ + `tokenExpiryLabel` when expired; else `tokenExpiryLabel`.
  - Actions: a revoke icon button (`revokeTokenLabel(name)`) only when `status !== 'revoked'`.
- **`RevokeTokenDialog.vue`**: the `DeleteUpstreamDialog` shape with `useConfirmVisit({ failed: REVOKE_TOKEN_FAILED, statusSentences: { 403: REVOKE_TOKEN_FORBIDDEN } })`, `tone="danger"`, `router.delete(route('admin.tokens.destroy', id), { ...callbacks, preserveState: true })`.
- **`Create.vue` + `Form.vue`:**
  - The provide/inject wiring stays.
  - Fields in `FormField`s: Name `Input`; Organisation `SearchSelect`; Registry `SearchSelect` with „Alle Registries“ (`''`) + `groupOptionsFor`, `groupHint` under it, reset on org change (the watch stays); Recht `SegmentedChoice` over `abilityChoices(true)`; „Läuft ab“ `SelectField` over `TOKEN_EXPIRY_CHOICES`, its state beside the form (default `never`), its error read as in `RegistryTokens.vue`.
  - Submit `form.transform((d) => withExpiry(d, expiry, new Date())).post(route('admin.tokens.store'))`.
  - Footer `Button`s „Abbrechen“ (link) and „Erstellen“ (`loading`).

- [ ] Vitest: `revokeTokenDialog` with a registry and with `group: null`; `groupOptionsFor` with and without an org; `groupHint(null)` and with a name; `revokedOn('2026-12-10')` → „am 10.12.2026“; the status options; `TOKEN_STATUS_DEFAULT === 'active'`, and the „Alle“ option's value is `FILTER_ALL`. Fail, implement, pass.
- [ ] Rebuild the three pages. Run the gates and the Pest files `TokenCrud`, `FormPages`, `CredentialPasswordConfirmation`. Check `RegistryTokens.vue` and portal Registry still pass their vitests.
- [ ] Commit `feat(admin): rebuild the tokens pages on brix`.

### Task 6: Git-Tokens (V57, V59, V60, V67)

**Files:**
- Create: `pages/admin/git-credentials/gitCredentials.ts` + test, `pages/admin/git-credentials/partials/{DeleteCredentialDialog,CredentialTestPanel}.vue`
- Modify: `pages/admin/git-credentials/Index.vue`, `Create.vue`, `Edit.vue`, `Form.vue`

**Interfaces:**
- **Consumes:** `postJson`, `JsonPostResult`, `packageCount` (Task 4); the `providers` prop (labels from `GitProvider::metadata()`).
- **Produces, in `gitCredentials.ts`:**
  - `INDEX_COPY`: title „Git-Tokens“; lead „Zugriffs-Tokens für private Repositories, wiederverwendbar und Paketen zuweisbar.“; add „Token hinterlegen“; columns Name, Provider, Host, Organisation, Freigabe, Pakete, „Zuletzt genutzt“; filters Provider, Organisation; „Global“, „Freigegeben“, „Testen“; empty „Noch keine Git-Tokens hinterlegt.“, filtered-empty; „nie“; `readOnlyNote(org)` → „Nur lesend — verwaltet von {org}“; `editLabel(name)` „{name} bearbeiten“, `deleteLabel(name)` „{name} löschen“, `testLabel(name)` „{name} testen“.
  - `credentialCountLabel(shown, total)` → „3 Git-Tokens“ / „1 Git-Token“ / „{x} von {y}“.
  - `providerLabel(providers: { value; label }[], value: string)` → the label, else the raw value.
  - `deleteCredentialDialog({ name, providerLabel, host: string | null, packagesCount: number })`: title „Git-Token wirklich löschen?“; subject the name; description `${providerLabel}${host ? ' · ' + host : ''}. ` + consequence:
    - 0: „Kein Paket nutzt diesen Token.“ (plan copy);
    - 1: „1 Paket verliert seine Anmeldung und schlägt bei der nächsten Synchronisierung fehl, bis es einen neuen Token erhält.“ (plan copy, the mockup's sentence in the singular);
    - n: „{n} Pakete verlieren ihre Anmeldung und schlagen bei der nächsten Synchronisierung fehl, bis sie einen neuen Token erhalten.“;
    - „Löschen“, „Abbrechen“.
  - `DELETE_CREDENTIAL_FAILED = 'Der Git-Token konnte nicht gelöscht werden.'`
  - `TEST_COPY`: label „Repository-URL zum Testen (HTTPS)“, placeholder `https://github.com/acme/private.git`, „Test starten“, „Teste…“, „Kann bis zu 30 Sekunden dauern.“
  - `testOutcome(result: JsonPostResult): { tone: 'success' | 'danger' | 'warning'; text: string }`:
    - `ok` with `data.ok === true` → success „Erreichbar — der Token funktioniert.“;
    - `ok` otherwise → danger, `data.error` if a string, else „Zugriff fehlgeschlagen.“;
    - `invalid` → danger, `errors.repository_url[0]`, else `message`, else „Test fehlgeschlagen.“;
    - `throttled` → warning „Zu viele Tests in kurzer Zeit. Bitte warten Sie eine Minute.“;
    - `failed` → danger „Test fehlgeschlagen.“.
  - `FORM_COPY`: every git form string of inventory §7.12 unchanged (titles, crumbs „Hinzufügen“/„Bearbeiten“, Name + placeholder, Organisation, Provider, Host + both placeholders + hint, Benutzername + „(optional)“ + placeholder, Token + suffix + placeholder, the global switch + hint, „Freigegeben für“, „Keine weiteren Organisationen vorhanden.“, „Abbrechen“, „Speichern“, „Bitte wählen“).
- **`Index.vue`:**
  - `PageHeader` with lead and „Token hinterlegen“.
  - `useTableState` keeps `sort`, `direction`, `q`, `provider`, `org`; `FilterBar` with search, Provider `SelectField` (labels), Organisation `SearchSelect`, `ResultCount`.
  - Cells: Name bold; Provider as neutral `Badge` with `providerLabel`; Host mono, wrapping (`—` when null); Organisation or `—`; Freigabe `Badge tone="info"` „Global“ / neutral „Freigegeben“ / `—`; Pakete `packageCount` or `—` for foreign rows; „Zuletzt genutzt“ `RelativeTime` on `last_used_at_iso`, „nie“, or `—` for foreign rows.
  - Actions for `is_own` rows: a ghost „Testen“ button (`aria-expanded`, `aria-label` `testLabel`), edit and delete icon buttons with `editLabel`/`deleteLabel`. Foreign rows: `readOnlyNote` in muted text.
  - The test row is the DataTable `expanded` slot with `expandedKeys` = the one open id. Opening another resets URL and result.
- **`CredentialTestPanel.vue`** (props `credentialId`, `name`): `FormField` id `test-url-{id}` + mono `Input`, Enter runs; `Button` „Test starten“ with `loading` and the label „Teste…“ while running, disabled while empty; „Kann bis zu 30 Sekunden dauern.“ while running; the result as `Callout` with `testOutcome`'s tone and text. The URL comes from `route('admin.git-credentials.test', id)` in the component, the call from `postJson`.
- **`DeleteCredentialDialog.vue`**: the upstream dialog shape, `failed: DELETE_CREDENTIAL_FAILED`, `tone="danger"`.
- **Form:**
  - brix `FormField`s; Organisation `SearchSelect` only on create with more than one org; Provider `SelectField`; Host with the provider-default placeholder and the hint; Token `Input type="password"`, never pre-filled.
  - Sharing box only for an operator target: `Switch` + hint; unless global, a `fieldset` with legend „Freigegeben für“ and a brix `Checkbox` per share target (id `share-{id}`, owner org filtered out), or the empty sentence; errors of `is_global`, `shared_organization_ids` and `shared_organization_ids.*` shown.
  - The host-change error stays on `host`. Footer `Button`s „Abbrechen“ and „Speichern“.

- [ ] Vitest: every branch of `testOutcome` (7 cases); `deleteCredentialDialog` with 0, 1, 3 packages and a null host; `credentialCountLabel`; `readOnlyNote`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `GitCredentialManagement`, `GitCredentialHostBinding`, `GitCredentialSharing`, `GitCredentialUnboundHost`, `GitCredentialOrgScopeGuard`, `FormPages`, `FormValidationE2E`.
- [ ] Commit `feat(admin): rebuild the git token pages on brix with an honest test`.

### Task 7: Mirror-Quellen (V57, V61, V67)

**Files:**
- Create: `pages/admin/mirror-sources/mirrorSources.ts` + test, `pages/admin/mirror-sources/partials/DeleteSourceDialog.vue`
- Modify: `pages/admin/mirror-sources/Index.vue`, `Create.vue`, `Edit.vue`, `Form.vue`, `mirrorSourceForm.ts` (`MirrorSourceFormData` gains `remove_auth_token: boolean`)

**Interfaces:**
- **Consumes:** Task 2 props (`has_auth`, redacted `url`, edit `has_auth` and `packages_count`); `packageCount`; `TypeBadge`; `useRegistryTypes`.
- **Produces, in `mirrorSources.ts`:**
  - `INDEX_COPY`: title „Mirror-Quellen“; lead unchanged; add „Quelle anlegen“; columns Name, Typ, URL, Organisation, Auth, Pakete, „Zuletzt genutzt“; filters Typ, Organisation; „Token“; empty „Noch keine Mirror-Quellen angelegt.“, filtered-empty; „nie“; `editLabel(name)`, `deleteLabel(name)`.
  - `sourceCountLabel(shown, total)` → „4 Mirror-Quellen“ / „1 Mirror-Quelle“ / „{x} von {y}“.
  - `deleteSourceDialog({ name, url, packagesCount })`: title „Mirror-Quelle wirklich löschen?“; subject the name; description `${url}. ` + consequence:
    - 0: „Kein Paket nutzt diese Quelle.“ (plan copy);
    - 1: „1 Paket verliert seine Quelle und schlägt bei der nächsten Synchronisierung fehl, bis es eine neue Quelle erhält.“ (plan copy);
    - n: „{n} Pakete verlieren ihre Quelle und schlagen bei der nächsten Synchronisierung fehl, bis sie eine neue Quelle erhalten.“;
    - „Löschen“, „Abbrechen“.
  - `DELETE_SOURCE_FAILED = 'Die Mirror-Quelle konnte nicht gelöscht werden.'`
  - `typeLockedReason(n: number): string | null` → null at 0, else the two server sentences of Task 2 exactly.
  - `FORM_COPY`: titles „Quelle anlegen“ / „Quelle bearbeiten“, crumbs „Mirror-Quellen“ › „Anlegen“ / „Bearbeiten“; Name + „z. B. Packagist Spiegel“; Organisation + „lässt sich nachträglich nicht ändern“; Typ; Registry-URL + `https://repo.example.com`; „Token (optional)“ / „Token (leer lassen = unverändert)“; „Gespeicherten Token entfernen“; „Bitte wählen“; „Abbrechen“, „Speichern“.
  - `tokenPlaceholder(mode: 'create' | 'edit', hasAuth: boolean)` → create „leer = keine Authentifizierung“; edit „Ein Token ist gespeichert.“ / „Kein Token gespeichert.“.
- **`Index.vue`:** `PageHeader` with lead and add; `useTableState` keeps `sort`, `direction`, `q`, `type`, `org`; Typ as `TypeBadge`; URL mono, wrapping; Auth `Badge tone="info"` „Token“ or `—`; Pakete `packageCount(packages_count ?? 0)`; `RelativeTime` or „nie“; named icon actions; delete through `DeleteSourceDialog` (`tone="danger"`, `preserveScroll`).
- **Form:**
  - Organisation: `SearchSelect` on create with more than one org; on edit fixed text (name from `organizations`) + „lässt sich nachträglich nicht ändern“.
  - Typ: `SegmentedChoice` over `types`, disabled on edit with `typeLockedReason(packages_count)` as its hint when non-null; the server `type` error still shows.
  - Registry-URL mono `Input`; the URL-safety error shows on it.
  - Token `Input type="password"` with the mode label and `tokenPlaceholder`; on edit with `has_auth`, a `Switch` „Gespeicherten Token entfernen“ bound to `remove_auth_token`.
  - Footer `Button`s. Edit save keeps the existing `back()` toast.

- [ ] Vitest: `typeLockedReason(0|1|14)` (paste the server strings); `deleteSourceDialog` 0, 1, 14; `tokenPlaceholder` three cases; `sourceCountLabel`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `MirrorSourceCrud`, `MirrorSourceOrgScopeGuard`.
- [ ] Commit `feat(admin): rebuild the mirror source pages on brix with token state`.

### Task 8: Webhooks index: tabs, reveal, incoming and outgoing (V53, V56, V57, V62, V63 links, V64, V66, V67)

**Files:**
- Create: `pages/admin/webhooks/webhooks.ts` + `webhooks.test.ts`; `pages/admin/webhooks/partials/{WebhookReveal,IncomingTab,OutgoingTab,RegenerateDialog,DeleteIncomingDialog,DeleteWebhookDialog}.vue`
- Modify: `pages/admin/webhooks/Index.vue`

**Interfaces:**
- **Consumes:** Task 3 props and routes; `useHeldFlash`, `useToggleVisit`, `COPY_LABELS_DE`, `packageCount` (Task 4); `useUrlTab`; `webhookEventOptions`, `incomingWebhookProviderOptions`, `WebhookEventKey` (`webhookForm.ts`).
- **Produces, in `webhooks.ts`:**
  - `WEBHOOK_TABS = ['eingehend', 'ausgehend', 'audit'] as const`, `type WebhookTab`.
  - `PAGE_COPY`: title „Webhooks“; tab labels „Eingehend“, „Ausgehend“, „Audit“; list label „Webhook-Bereiche“.
  - `REVEAL_COPY`: „Secret erstellt — nur jetzt sichtbar“; „Endpoint-URL (im Git-Host eintragen)“; „Secret (im Git-Host als Webhook-Secret hinterlegen)“; strip „Das Secret wird nur einmal angezeigt. Bewahren Sie es sicher auf.“; „URL kopieren“; „Secret kopieren“; „Schließen“.
  - `incomingProviderLabel(value)` from `incomingWebhookProviderOptions` (V67); `webhookEventLabel(event: string)` from `webhookEventOptions`, `ping` → „Test“, unknown → the raw value.
  - `INCOMING_COPY`: h2 „Eingehende Webhooks“; lead unchanged; „Endpunkt anlegen“; columns Name, Provider, URL, Aktiv, „Zuletzt empfangen“; filters Provider, Aktiv with „Ja“/„Nein“/„Alle“; empty „Noch keine eingehenden Endpunkte angelegt.“, filtered-empty; „nie“; „ausgeschaltet: Pushes werden abgelehnt“; `copyUrlLabel(name)` „URL von {name} kopieren“; `regenerateLabel(name)` „Secret für {name} neu erzeugen“; `deleteLabel(name)`; `activeLabel(name)` „{name} aktiv“; `LEGACY_SUMMARY = { before: 'Legacy-Endpunkte (globales ', code: 'KONTORFIX_INCOMING_WEBHOOK_SECRET', after: ')' }`; `legacyStatus(configured)` → „Konfiguriert. Die neuen Endpunkte oben sind der empfohlene Weg.“ / „Kein globales Secret gesetzt. Die neuen Endpunkte oben sind der empfohlene Weg.“; `legacyCopyLabel(providerLabel)` „{provider}-URL kopieren“.
  - `endpointCountLabel(shown, total)` → „3 Endpunkte“ / „1 Endpunkt“ / „{x} von {y}“.
  - `regenerateDialog({ name, providerLabel, lastReceived: string | null })`: title „Neues Secret erzeugen?“; subject the name; description `${providerLabel} · ${lastReceived ? 'zuletzt empfangen ' + lastReceived : 'noch nie empfangen'}. Das alte wird ungültig. Bis das neue Secret im Git-Host eingetragen ist, werden Pushes dieses Endpunkts abgelehnt.`; „Neu erzeugen“, „Abbrechen“. `REGENERATE_FAILED = 'Das Secret konnte nicht neu erzeugt werden.'`
  - `deleteIncomingDialog({ name, providerLabel })`: title „Eingehenden Webhook wirklich löschen?“; subject the name; description `${providerLabel}. Pushes an diesen Endpunkt werden danach abgelehnt.` (plan copy); „Löschen“, „Abbrechen“. `DELETE_INCOMING_FAILED = 'Der eingehende Webhook konnte nicht gelöscht werden.'`
  - `OUTGOING_COPY`: h2 „Ausgehende Webhooks“; „Webhook hinzufügen“; fan-out note „Jeder aktive Webhook erhält die Ereignisse aller Organisationen dieser Instanz. Die Spalte „Organisation“ nennt nur, wem er gehört.“; columns URL, Organisation, Events, Auth, Aktiv, „Letzte Zustellungen“; filter Aktiv; „Signiert“; „Noch keine Zustellungen.“; empty „Noch keine Webhooks angelegt.“, filtered-empty; menu „Test senden“, „Test wird eingereiht…“, hint „Ausgeschaltet — zuerst einschalten.“, „Bearbeiten“, „Löschen“; „wird zugestellt“; `menuLabel(url)` „Aktionen für {url}“; `activeLabel(url)` „{url} aktiv“; `openDeliveryLabel(event, when)` „Zustellung {event} {when} im Audit öffnen“.
  - `webhookCountLabel(shown, total)` → „3 Webhooks“ / „1 Webhook“ / „{x} von {y}“.
  - `deleteWebhookDialog({ url, events })`: title „Webhook wirklich löschen?“; subject the (redacted) URL; description `${events.map(webhookEventLabel).join(', ')}. Das Ziel erhält danach keine Ereignisse mehr. Seine Zustellungen verschwinden auch aus dem Audit.`; „Löschen“, „Abbrechen“. `DELETE_WEBHOOK_FAILED = 'Der Webhook konnte nicht gelöscht werden.'`
  - `TOGGLE_FAILED = 'Die Änderung konnte nicht gespeichert werden.'`; `TEST_FAILED = 'Der Test konnte nicht eingereiht werden.'`
  - `deliveryAnchor(id: string)` → `zustellung-${id}`.
  - `pingSettled(knownPingIds: readonly string[], deliveries: readonly { id: string; event: string }[]): boolean` → true when a `ping` delivery is there whose id was not known at the click.
  - `PING_SETTLE_MS = 5000`.
- **`Index.vue`:**
  - One `PageHeader` h1 „Webhooks“; the reveal above the tabs; brix `Tabs` with `tab = useUrlTab(() => WEBHOOK_TABS, 'eingehend')`; each panel opens with its h2 and its add button.
  - The reveal holds `useHeldFlash(() => flash.incomingWebhookSecret ? { secret, url } : null)`. After a new value it waits a tick, scrolls the reveal into view (`block: 'start'`) and focuses its heading (`tabindex="-1"`).
  - `openDelivery: Ref<string | null>`: `OutgoingTab` emits `open-delivery(id)`; the page sets it, switches to `audit`, and after a tick scrolls `#${deliveryAnchor(id)}` into view. Task 9's `AuditTab` reads it; until then the Audit panel keeps today's markup, rebuilt on brix roles only.
- **`WebhookReveal.vue`**: `Callout` inside `LabelScope :labels="COPY_LABELS_DE"`; a `CopyField` for the URL (label „URL kopieren“) and a `CopyField masked once` for the secret (label „Secret kopieren“, `warning` slot = the strip); „Schließen“ calls `clear()`.
- **`IncomingTab.vue`:**
  - `useTableState` with prefix `in` (`in_sort`, `in_direction`, `in_q`, `in_provider`, `in_enabled`); search over `name` and `url`.
  - Cells: Name bold, plus „ausgeschaltet: Pushes werden abgelehnt“ muted when disabled; Provider label; URL mono wrapping with a `CopyButton` (`copyUrlLabel`); Aktiv `Switch` (`activeLabel`, disabled while pending) through `useToggleVisit(TOGGLE_FAILED)` → `router.patch(route('admin.incoming-webhooks.toggle', id), { enabled }, callbacks)`; „Zuletzt empfangen“ `RelativeTime` on `last_received_at_iso` or „nie“.
  - Actions: regenerate and delete icon buttons with names, each opening its dialog. Regenerate posts with `{ ...callbacks, preserveState: true }`.
  - Legacy: a brix `Disclosure` with the summary parts (code in mono), `legacyStatus`, and four rows of provider label + mono URL + `CopyButton`.
- **`OutgoingTab.vue`:**
  - `Callout tone="info"` with the fan-out note above the table (V64).
  - `useTableState` with prefix `out` (`out_sort`, `out_direction`, `out_q`, `out_enabled`); search over `url`.
  - Cells: URL mono wrapping (already redacted); Organisation plain text or `—`, never a link or filter; Events as neutral `Badge`s; Auth `Badge tone="info"` „Signiert“ or `—`; Aktiv `Switch` via `useToggleVisit` → `admin.webhooks.toggle`.
  - „Letzte Zustellungen“: a list; a pending-ping first line („Test · wird zugestellt“ with a neutral `StatusDot`) while the row is pending; then per delivery a button (`openDeliveryLabel`) with a `Badge` (`success` → success, a code → danger, `—` neutral), `webhookEventLabel`, and `RelativeTime` on `delivered_at_iso`; else „Noch keine Zustellungen.“.
  - Row menu through DataTable `rowActions`: „Test senden“ (disabled with the hint when `!enabled`; label „Test wird eingereiht…“ while posting), „Bearbeiten“ (href `admin.webhooks.edit`), „Löschen“ (`danger`).
  - Test: `router.post(route('admin.webhooks.test', id), {}, { preserveScroll, preserveState: true, … })`; failure → `toast.error(TEST_FAILED)`. On success the row is pending with the ping ids it knew; one `router.reload({ only: ['webhooks', 'audit'] })` after `PING_SETTLE_MS`; `pingSettled` ends pending. The timer is cleared on unmount. No polling.
- **Dialogs:** `RegenerateDialog`, `DeleteIncomingDialog`, `DeleteWebhookDialog` in the upstream shape, `tone="danger"`, each visit with `preserveState: true`.

- [ ] Vitest: `webhookEventLabel` (known, `ping`, unknown); `incomingProviderLabel('github')` → „GitHub“; `regenerateDialog` with and without a last receipt; `deleteWebhookDialog` with two events; `deleteIncomingDialog`; `legacyStatus` both; the three count labels at 1 and 3 and filtered; `pingSettled` (no ping, known ping, new ping); `deliveryAnchor`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `WebhookCrud`, `WebhookLifecycle`, `IncomingWebhookManagement`, `FormPages`.
- [ ] Commit `feat(admin): rebuild the webhook tabs on brix with toggles and held secrets`.

### Task 9: Webhooks audit and redelivery (V53, V63)

**Files:**
- Create: `pages/admin/webhooks/partials/{AuditTab,RedeliverDialog}.vue`
- Modify: `pages/admin/webhooks/Index.vue`, `pages/admin/webhooks/webhooks.ts` (+ test, additions only)

**Interfaces:**
- **Consumes:** `openDelivery`, `deliveryAnchor`, `webhookEventLabel`, `incomingProviderLabel` (Task 8); `formatDateTime`, `packageCount` (Task 4); the audit ISO and id props (Task 3); `admin.webhook-deliveries.redeliver`.
- **Produces, in `webhooks.ts`:**
  - `AUDIT_COPY`: sr-only h2 „Audit“; filters „Webhook“ and „Status“, „Alle“, „Erfolgreich“, „Fehlgeschlagen“; „Zurücksetzen“; `incomingHeading(n)` „Eingehend (letzte {n})“; `outgoingHeading(n)` „Ausgehend (letzte {n})“; „Noch keine eingehenden Ereignisse.“; „Noch keine ausgehenden Zustellungen.“; `attemptLabel(n)` „Versuch {n}“; „Signatur gültig“ / „Signatur ungültig“; `senderIp(ip)` „Absender-IP {ip}“; JSON label „Nutzlast“; „Erneut zustellen“; hint „Sendet dieselbe Nutzlast noch einmal an die aktuelle URL.“.
  - `auditWebhookOptions(incoming: { id; name }[], outgoing: { id; url }[])` → „Alle“ (`all`), then `in:{id}` labelled by name, then `out:{id}` labelled by the redacted URL.
  - `filterAudit(audit, { webhook: string; status: 'all' | 'ok' | 'failed' })` → `{ incoming, outgoing, shown, total }`. Incoming „ok“ is `signature_valid`, outgoing „ok“ is `success` (the pill colours of today). Client-side over the loaded entries only.
  - `auditCountLabel(shown, total, filtered)` → „{x} von {y}“ while filtered.
  - `redeliverDialog({ url, event, firstAt: string })`: title „Zustellung erneut senden?“; subject the URL; description `${webhookEventLabel(event)} · zuerst am ${firstAt}. Die gespeicherte Nutzlast geht noch einmal an die aktuelle URL des Webhooks, mit bis zu drei Versuchen. Das Ergebnis erscheint als neuer Eintrag im Audit.`; „Erneut zustellen“, „Abbrechen“. The page passes `formatDateTime(delivered_at_iso)`.
  - `REDELIVER_DISABLED = 'Der Webhook ist ausgeschaltet. Schalten Sie ihn unter „Ausgehend“ ein und versuchen Sie es erneut.'`; `REDELIVER_FAILED = 'Die Zustellung konnte nicht eingereiht werden.'`
- **`AuditTab.vue`** (props `audit`, `webhooks`, `incoming`, `openDelivery`):
  - `FilterBar` with Webhook and Status `SelectField`s, `ResultCount`, „Zurücksetzen“ while filtered. The filters are local refs, not URL state.
  - Two sections with h3 headings over the loaded count (unchanged from today).
  - Incoming entry: a brix `Disclosure` (id `ereignis-{id}`). Summary: status `Badge` (success when `signature_valid`, else danger; text `status_code` or `—`), provider label, „· {source}“, mono repo URL or `—`, end `packageCount(matched_packages)` · `RelativeTime` on `received_at_iso`. Panel: „Signatur gültig|ungültig“ · `senderIp` (when present) · `formatDateTime(received_at_iso, { seconds: true })`, then `JsonViewer` of the payload.
  - Outgoing entry: `Disclosure` with id `deliveryAnchor(id)`, open when it is `openDelivery`. Summary: status `Badge`, event label, redacted URL mono, end `attemptLabel` · `RelativeTime`. Panel: the `error` line in `text-destructive`, `JsonViewer`, and for `!success` a „Erneut zustellen“ `Button` with the hint, opening `RedeliverDialog`.
  - The empty sentences stay.
- **`RedeliverDialog.vue`**: `tone="default"`, `useConfirmVisit({ failed: REDELIVER_FAILED, statusSentences: { 409: REDELIVER_DISABLED } })`, `router.post(route('admin.webhook-deliveries.redeliver', id), {}, { ...callbacks, preserveState: true })`.

- [ ] Vitest: `filterAudit` by webhook (in and out), by status, both, none; `auditWebhookOptions` order and values; `redeliverDialog` words; `incomingHeading(50)`; `senderIp`. Fail, implement, pass.
- [ ] Rebuild the panel. Run the gates and the Pest files `WebhookLifecycle`, `IncomingWebhookManagement`.
- [ ] Commit `feat(admin): webhook audit with filters, exact times and redelivery`.

### Task 10: Webhook forms: add, edit, incoming (V53, V64, V66, V69)

**Files:**
- Modify: `pages/admin/webhooks/Create.vue`, `Edit.vue` (from the Task 3 stub), `Form.vue`, `IncomingCreate.vue`, `IncomingForm.vue`, `webhookForm.ts` (adds `WebhookEditFormData`), `webhooks.ts` (+ test, additions only)

**Interfaces:**
- **Consumes:** `target_organization` and the edit props (Task 3); `admin.webhooks.update`, `admin.webhooks.test`; `webhookEventOptions`, `incomingWebhookProviderOptions`.
- **Produces:**
  - `webhookForm.ts`: `WebhookEditFormData = WebhookFormData & { enabled: boolean }`; existing exports unchanged.
  - `webhooks.ts`:
    - `FORM_COPY`: „Webhook hinzufügen“, „Webhook bearbeiten“; crumbs „Webhooks“ › „Hinzufügen“ / „Bearbeiten“; URL + `https://hooks.example.com/kfx`; edit hint „Steht im Pfad ein Token, wird die URL in der Liste und im Audit gekürzt angezeigt.“; „Secret (optional)“ / „Secret (leer lassen = unverändert)“; `SIGNATURE_HINT = { before: 'Mit Secret trägt jede Zustellung eine Signatur im Header ', code: 'X-Kontorfix-Signature', after: '.' }`; Events; Organisation + „lässt sich nachträglich nicht ändern“; Aktiv + „Ein ausgeschalteter Webhook erhält nichts. Die Einstellungen bleiben erhalten.“; „Test senden“, „Test wird eingereiht…“, „Ausgeschaltet — zuerst einschalten.“; „Abbrechen“, „Anlegen“, „Speichern“.
    - `secretPlaceholder(hasSecret)` → „Ein Secret ist gespeichert.“ / „Kein Secret gespeichert.“.
    - `REMOVE_SECRET = { label: 'Gespeichertes Secret entfernen', hint: 'Zustellungen gehen danach ohne Signatur hinaus.' }` (V69, plan copy for the hint).
    - `webhookTargetNote({ name, from_scope })` → scoped: „Wird in {name} angelegt, der oben gewählten Organisation. Er erhält die Ereignisse aller Organisationen dieser Instanz.“; unscoped: „Wird in {name} angelegt, Ihrer eigenen Organisation, weil oben „Alle Organisationen“ gewählt ist. Er erhält die Ereignisse aller Organisationen dieser Instanz.“
    - `INCOMING_FORM_COPY`: „Eingehenden Endpunkt anlegen“; crumbs „Webhooks“ › „Eingehenden Endpunkt anlegen“; Name + „GitHub – acme/tools“; Provider; the one-time note unchanged; „Abbrechen“, „Anlegen“.
- **`Form.vue`** (prop `mode: 'create' | 'edit'`, `hasSecret`): URL `Input` (+ edit hint); Secret `Input type="password"` with the mode label, `secretPlaceholder` on edit, the signature hint with the header in mono; Events as a `fieldset` with legend „Events“ and a brix `Checkbox` per `webhookEventOptions`, the `events` error under it; on edit an Aktiv `Switch` + hint, and with `hasSecret` a `Switch` „Gespeichertes Secret entfernen“ + its hint bound to `remove_secret` (V69); while it is on, the secret input is cleared and disabled. `WebhookEditFormData` gains `remove_secret: boolean` (default false).
- **`Create.vue`**: `Callout tone="info"` with `webhookTargetNote`; submit as today (`secret: '' → null`); „Abbrechen“ links to `route('admin.webhooks.index', { tab: 'ausgehend' })`.
- **`Edit.vue`**: `PageHeader` „Webhook bearbeiten“, real crumbs; the organization as fixed text + note; the form with `enabled`; footer „Test senden“ (posts to `admin.webhooks.test`, disabled with the hint while the stored webhook is disabled, `loading` with „Test wird eingereiht…“; failure → `toast.error(TEST_FAILED)`), „Abbrechen“ (index, `tab=ausgehend`), „Speichern“ (`put` with `secret: '' → null`, `preserveScroll`, `onSuccess` resets `secret`).
- **`IncomingCreate.vue` + `IncomingForm.vue`**: Name `Input`; Provider `SegmentedChoice` over `incomingWebhookProviderOptions`; the note as `FormField` hint; footer `Button`s.

- [ ] Vitest: `webhookTargetNote` both; `secretPlaceholder` both; `REMOVE_SECRET` words; `SIGNATURE_HINT` joins to the mockup sentence. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `FormPages`, `WebhookCrud`, `WebhookLifecycle`, `CreateFormRedirect`, `FormValidationE2E`, `IncomingWebhookManagement`.
- [ ] Commit `feat(admin): webhook forms on brix with an edit page`.

### Task 11: Benachrichtigungen, nav entry and digest link (V55, V57, V64, V65)

**Files:**
- Create: `pages/admin/notification-recipients/recipients.ts` + test, `pages/admin/notification-recipients/partials/DeleteRecipientDialog.vue`
- Modify: `pages/admin/notification-recipients/Index.vue`, `Create.vue`, `Form.vue`; `lib/consoleNav.ts` + `consoleNav.test.ts`; `pages/admin/organizations/Show.vue` (the cadence hint only)

**Interfaces:**
- **Consumes:** Task 2 (`admin.notification-recipients.update`, `cadence_organization_id`, `target_organization`, the `events` rule); `useToggleVisit`; the shared `notificationEventMeta`.
- **Produces, in `recipients.ts`:**
  - `INDEX_COPY`: title „Benachrichtigungsempfänger“; add „Empfänger hinzufügen“; columns E-Mail, Name, Organisation, Events, Aktiv; filter Aktiv with „Ja“/„Nein“/„Alle“; „Keine Events“, „Erhält keine Mail.“; empty „Noch keine Empfänger angelegt.“, filtered-empty; `deleteLabel(email)` „Empfänger {email} löschen“; `activeLabel(email)` „{email} aktiv“.
  - `RECIPIENTS_LEAD = { before: 'Wer den periodischen Digest zu fehlgeschlagenen Hintergrundläufen per E-Mail erhält. Wie oft er kommt, legt jede Organisation unter „', link: 'Ausfall-Digest', after: '“ fest.' }`.
  - `recipientCountLabel(shown, total)` → „{n} Empfänger“ / „{x} von {y}“.
  - `eventLabel(meta: { value; label }[], value)` → the label, else the raw value (never a hard-coded list).
  - `deleteRecipientDialog({ email, name, organization })`: title „Empfänger wirklich löschen?“; subject the address; description `${[name, organization].filter(Boolean).join(' · ')}. Diese Adresse erhält danach keinen Ausfall-Digest mehr.` (only the sentence when both are null); „Löschen“, „Abbrechen“.
  - `DELETE_RECIPIENT_FAILED = 'Der Empfänger konnte nicht gelöscht werden.'`; `TOGGLE_RECIPIENT_FAILED = 'Der Empfänger konnte nicht aktualisiert werden.'`
  - `FORM_COPY`: title „Empfänger hinzufügen“, crumbs „Benachrichtigungsempfänger“ › „Hinzufügen“; E-Mail + `ops@example.com`; „Name (optional)“; Events; Aktiv; „Abbrechen“, „Anlegen“.
  - `recipientTargetNote({ name, from_scope })` → „Wird in {name} angelegt, der oben gewählten Organisation.“ / „Wird in {name} angelegt, Ihrer eigenen Organisation, weil oben „Alle Organisationen“ gewählt ist.“
- **`Index.vue`:**
  - `PageHeader` with the lead: „Ausfall-Digest“ is a `Link` to `admin.organizations.show` + `#org-cadence` when `cadence_organization_id` is set, else to `admin.organizations.index`.
  - `useTableState` keeps prefix `r` (`r_sort`, `r_direction`, `r_q`, `r_enabled`); search over `email`, `name`.
  - Cells: E-Mail mono wrapping; Name or `—`; Organisation or `—`; Events as neutral `Badge`s, or `Badge tone="warning"` „Keine Events“ + „Erhält keine Mail.“ muted; Aktiv `Switch` via `useToggleVisit(TOGGLE_RECIPIENT_FAILED)` → `router.patch(route('admin.notification-recipients.update', id), { enabled }, callbacks)`.
  - Delete through `DeleteRecipientDialog` (`tone="danger"`, `preserveScroll`).
- **`Create.vue` + `Form.vue`**: `Callout tone="info"` with `recipientTargetNote`; E-Mail `Input type="email"`; Name; Events `fieldset` + brix `Checkbox` per `notificationEventMeta`, the `events` error under it; Aktiv `Switch` in a `FormField`, default on; transform `name: '' → null` stays; footer `Button`s.
- **`consoleNav.ts`**: in „Zugriff“, after Webhooks and also only with `can.super`: `{ label: 'Benachrichtigungen', to: '/admin/notification-recipients', icon: BellRing }`.
- **`organizations/Show.vue`**: in the cadence hint, „Empfänger“ becomes an Inertia `Link` to `admin.notification-recipients.index`. Nothing else in the file changes.

- [ ] Vitest:
  - `consoleNav.test.ts`: super „Zugriff“ is exactly `['Tokens', 'Git-Tokens', 'Mirror-Quellen', 'Webhooks', 'Benachrichtigungen']`; the customer-admin case stays `['Tokens', 'Git-Tokens', 'Mirror-Quellen']`; `navCurrent(nav, '/admin/notification-recipients/create')` is `/admin/notification-recipients`.
  - `recipients.ts`: `deleteRecipientDialog` with name + org, org only, neither; `recipientTargetNote` both; `recipientCountLabel`; `eventLabel` with an unknown value.
  - Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `NotificationRecipientCrud`, `NotificationRecipientOrgScope`, `CreateFormRedirect`, `OrganizationCadence`, `OrganizationAdmin`.
- [ ] Commit `feat(admin): rebuild the recipients pages and add them to the nav`.
