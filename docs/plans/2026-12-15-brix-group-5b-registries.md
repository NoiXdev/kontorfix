# brix group 5b: Admin, Registries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the admin registry pages (`admin/groups/Index`, `admin/groups/Show`) and their parts on brix from the approved mockups, with the owner-approved decisions V34–V44.

**Architecture:**
- **Backend first.** One task makes every server change the decisions need:
  - the "Registry" wording in flashes (V34);
  - the registry delete guard for shared packages (V36);
  - the token mint returning to the registry page, and the token list (V44).
  - The pages then build on fixed props.
- **Shared parts before the pages that use them.** `PackagePicker` and `GroupSheet` come before the Index.
- **Show.vue is split.** It is 931 lines today. It becomes a shell with header, tiles and URL tabs, plus one partial per tab. Each tab task moves its tab out of `Show.vue` into `pages/admin/groups/partials/`.
- **Copy and logic in tested modules.** German copy and the V-decisions go into tested `.ts` modules next to the pages, as in 5a. `packageAssignment.ts` and `scanBlocking.ts` keep every sentence.
- **Left for later groups.** `ActivityTimeline` (group 7) is embedded unchanged in the Aktivität tab. `RegistrySetup` is already brix (group 4) and only gets the V43 Docker-note variant.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, `@noix-dev/brix-core` (`toast`), Pest, Vitest. brix parts used:
- page: PageHeader, Card, Badge, Callout, Tabs, StatTile/StatSummary, EmptyState;
- tables: DataTable (with `expanded` slot and `expandedKeys`), Table, FilterBar, SearchField, RowActions;
- forms: FormField, Input, Select/SelectField, SearchSelect, SegmentedChoice, Switch/SwitchField, UntilDatePicker, Button, Chip;
- dialogs: Dialog (`edge="end"`), ConfirmDialog.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 5, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-5-admin-registry/inventory-b-groups.md`. §6 is the contract checklist and §7 lists the proposals; only those that became V34–V44 are in scope.
**Approved mockups:** `.superpowers/brainstorm/75575-1797321582/content/admin-5b1.html` (V34–V40) and `admin-5b2.html` (V41–V44). The decisions are in `.superpowers/sdd/group-5-admin-registry/decisions.md`. Earlier decisions V20–V33 hold. Of these, the console-wide ShellToasts (V20) already show every flash on Show.

## Global Constraints

- **Contract.**
  - Inertia names `admin/groups/{Index,Show}` and every prop of inventory §1–§2 stay. Props are only added: `shared_locked_count` on Index rows, `expires_at` on Show tokens.
  - Route names, verbs and the payload keys of inventory §6.1 stay. Every Show write keeps `preserveScroll`.
  - Server flags (inventory §6.2) are never re-derived in the browser.
  - A changed test says why in its commit body.
- **Copy.**
  - Every sentence in `packageAssignment.ts`, `scanBlocking.ts`, `registrySetup.ts`, `dockerSetup.ts` (except the new V43 variant), `portalTokens.ts` and `packageForm.ts` stays unchanged.
  - New copy is the mockup's, placed in a `.ts` module with a vitest and no brix import.
  - Template-only strings of a rebuilt page move into that page's module unchanged, unless a V-decision changes them. V34 changes every visible "Gruppe" to "Registry".
  - German. Keep the register each sentence has today.
- **Colours.** In a file a task rebuilds, theme roles only:
  - no raw palette, no hex, no `copper`/`verdigris` utilities, no `border-sidebar-border/…`, and no `variant="destructive"` from shadcn;
  - `text-destructive` is allowed for plain danger text (5a Ruling R1);
  - status goes through `StatusPill`, severity through `lib/severity.ts` `severityBadge`;
  - light-mode text reaches at least 4.5:1.
- **lib modules.** `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`. Icons come from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`, because it pulls brix's English table into the entry chunk. For a label override, spread the `de.json` catalogue the way `AvailableUntilField.vue` and `LabelScope.vue` do.
- **brix tables.** `TableCell` and `TableHead` default to `whitespace-nowrap`.
  - Every prose or long cell gets `class="whitespace-normal break-words"`. Long cells are domains, `url_path`, upstream URLs, the availability note and the editor row.
  - Never use `break-all`.
- **brix dialogs.**
  - `ConfirmDialog` takes `open`, `title`, `subject`, `description`, `warning`, `confirmLabel`, `cancelLabel`, `tone`, `busy` and `error`.
  - Its content lives in its own ref and `open` is a separate boolean, so the dialog never blanks while it closes.
  - `Tabs` is controlled through `useUrlTab`, with `kind="tabs"`.
- **brix gaps.** No `node_modules` patches. A brix gap becomes a small kontorfix part plus a note in the task report.
- **Shared parts must keep working in their other hosts.** Each task that touches one names the host in its report:
  - `PackagePicker` only in GroupSheet and the Show Pakete tab;
  - `OrgPortalHint` in GroupSheet and Show;
  - `RegistrySetup` and `dockerSetup.ts` in the portal Registry page;
  - `StatusPill`, `TypeBadge` and `SharedBadge` in the package pages;
  - `previewTransport.ts` in `useRetentionPreview`;
  - `DataTable.vue` (old) in the other index pages, which this plan does not touch.
- **Not in scope.** Inventory proposal 8's "drop the Tokens-tab form", proposal 14 beyond V36, the Aktivität tab, and the upstream edit link.
- **Gates**, in order:
  - Vitest: `ddev exec npx vitest run </dev/null`, only inside DDEV.
  - `ddev exec npm run types`, then `lint:check`, `check:props`, `build`.
  - When PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse`, and the touched Pest files with `ddev exec php artisan test --filter=… </dev/null`.
  - Pest runs serially, never `--parallel`.
- **Commits.**
  - Conventional Commits, one commit per task, on branch `feat/brix-admin-registries`, cut from `main`.
  - Body lines are at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **Token mint lands where it started.** Each case:
   - Tokens tab: callout on the Tokens tab, nothing inserted in Einrichtung.
   - Einrichtung „Erstellen & einsetzen“: token inserted in the snippets, no Tokens-tab callout.
   - `admin/tokens/create`: still lands on the tokens index with the plaintext.
   - A `password.confirm` detour returns to the registry page.
   - Owner: Tasks 1 and 8.
2. **V36 both ways.**
   - A customer admin with a shared package assigned gets 403 on delete, and the dialog disables „Löschen“ before that.
   - An operator, or a customer admin with only own packages, deletes.
   - A shared package that is assigned but lapsed counts too (same set as `detachPackage`).
   - Owner: Tasks 1 and 4.
3. **Tabs in the URL.**
   - Every write returns to its tab via `back()`.
   - `?tab=unknown` lands on Bearbeiten.
   - A tab switch keeps other query keys.
   - The Docker note's Domains hint matches what the viewer can do.
   - Owner: Tasks 5 and 7.
4. **Package table blocks.** Each note or editor row stays under its package with the separator rule:
   - one editor open at a time;
   - errors only on the submitted row;
   - a past date warns against the server's `today`, not the browser's;
   - a lapsed row still lists;
   - a quick-create shows the package without reload, once.
   - Owner: Task 6.
5. **Refusals become visible without losing input.** On a 422 the domain and upstream inputs keep their values. An attach refusal keeps the picked chips. Owner: Tasks 6 and 7.

---

### Task 1: Backend for V34, V36, V44

**Files:**
- Modify: `app/Http/Controllers/Admin/GroupController.php`: the `store` flash becomes „Registry „{name}“ angelegt.“ and the `destroy` flash „Registry gelöscht.“. `destroy` gets the V36 guard. Index rows get `shared_locked_count`, and the Show `tokens` gain `expires_at` and leave out revoked tokens.
- Modify: `app/Http/Controllers/Admin/TokenController.php` (`store`)
- Test: `tests/Feature/Admin/GroupCrudTest.php`, `tests/Feature/Admin/RegistryDeleteSharedGuardTest.php` (new), `tests/Feature/Admin/TokenCrudTest.php`, `tests/Feature/Admin/GroupDetailTest.php`

**Interfaces (Produces):**
- **Index row** gains `shared_locked_count: int`. It counts the assigned packages whose assignment the viewer may not shrink, using the same set `assertSharedAssignmentsUnchanged` compares: `unmanageableSharedPackageIds(current, administeredOrgIds)`. It is 0 when `administersEveryOrganization()`. Compute it for all rows in a bounded number of queries; a test asserts the query count does not grow with rows.
- **`destroy`** calls `assertSharedAssignmentsUnchanged($assigned, [])` before `delete()`, so it gets the same 403 as `detachPackage`.
- **Show `tokens[]`**: `{id, name, ability, last_used_at (relative)|null, expires_at (Y-m-d)|null}`, from `$group->tokens()->notRevoked()`.
- **`TokenController@store`**: when `group_id` is set and `url()->previous()` starts with `route('admin.groups.show', $group_id)`, it returns `back()` with the same `plainTextToken` and `success` flashes. Otherwise it redirects to the index as today. Mirror the comment style of `UpstreamController@store:75-92`.

- [ ] Pest, failing first:
  - **delete guard:** a customer admin gets 403 and the registry remains; also with only a lapsed shared assignment; an operator deletes; a customer admin with own packages deletes.
  - **`shared_locked_count`:** 2 for the customer, 0 for the operator.
  - **flash texts:** both new strings asserted.
  - **token mint:** a mint with the group page as referer redirects back with `plainTextToken`; `TokenCrudTest.php:24` stays green.
  - **token list:** a revoked token is absent from Show `tokens`, and `expires_at` is present.
- [ ] Implement. Pint, PHPStan, the touched Pest files. Commit `feat(admin): guard registry deletes, keep token mints on the registry page`.

### Task 2: PackagePicker on brix (V41 picker, V37 hidden quick-create)

**Files:**
- Create: `components/kontorfix/packagePicker.ts` + test
- Modify: `components/kontorfix/PackagePicker.vue`

**Interfaces (Produces):**
- **`packagePicker.ts`:**
  - `PICKER_COPY`: every template string of today's picker (inventory §3.2), unchanged.
  - `SEARCH_LIMIT = 8`.
  - `searchLimitHint(count: number): string | null` → „Die ersten 8 Treffer. Suche genauer eingeben für weitere.“ when `count >= SEARCH_LIMIT`, else null.
  - `withoutPicked<T extends {id: string}>(results: T[], picked: T[]): T[]`.
- **`PackagePicker.vue`:** the props `createButton` and `createGroupId` and `v-model` stay. It gains `emit('created', pkg)` after a successful quick-create.
  - Without `createGroupId`, the no-hit „Neues Paket anlegen“ link and the panel are not rendered.
  - The search URL comes from `route('admin.package-search')`.
  - A loading state shows while a request is in flight (`aria-busy` on the results).
  - A `group_ids` error, if one ever arrives, renders as the general error.
  - Rebuild on brix as listed in inventory §3.2: SearchField or Input with a result list, Chips with an accessible remove, SegmentedChoice for the type, FormField/Input, Callout danger/success for the probe, `Button loading`.
  - Stale-response dropping and probe-first for git types stay.

- [ ] Vitest for the three functions (`searchLimitHint(7)` → null, `(8)` → the sentence). Fail, implement, pass.
- [ ] Rebuild the component. Gates. Commit `feat(admin): rebuild the package picker on brix`.

### Task 3: GroupSheet as a brix side dialog (V34, V37)

**Files:**
- Create: `components/kontorfix/groupSheet.ts` + test
- Modify: `components/kontorfix/GroupSheet.vue`, `components/kontorfix/OrgPortalHint.vue` (brix `Callout tone="neutral"` and a link, same sentence)

**Interfaces (Produces):**
- **`groupSheet.ts`:**
  - `slugFromName(name: string): string`: lowercase, runs of non-`[a-z0-9]` → `-`, trimmed of `-`, as today's `GroupSheet.vue:106-121`.
  - `SHEET_COPY`: title „Neue Registry“, the lead „Jede Registry hat einen eigenen Endpunkt.“, the field labels, „Standard (Betreiber)“, both switch labels and the portal help, „Abbrechen“, „Anlegen“.
- **`GroupSheet.vue`:** brix `Dialog edge="end"`. Its props, emits, payload, slug auto-fill until edited, URL preview and reset on close stay as today. Every field error renders through `FormField :error`, including `portal_enabled` and `package_ids`. It uses `PackagePicker` without `createGroupId`.

- [ ] Vitest: `slugFromName('Kadenz GmbH')` → `kadenz-gmbh`, `('  Ä--b ')` → `b`. Compare with today's function first and keep its exact behaviour. Fail, implement, pass.
- [ ] Rebuild. Gates. Commit `feat(admin): rebuild the new-registry sheet on brix`.

### Task 4: Registry index (V34, V35, V36)

**Files:**
- Create: `pages/admin/groups/registries.ts` + test, `pages/admin/groups/partials/DeleteRegistryDialog.vue`
- Modify: `pages/admin/groups/Index.vue`, `lib/consoleNav.ts` (nav label „Registries“), `lib/consoleSearch.ts` (visible „Gruppe“ words, if any)

**Interfaces (Produces):**
- **`registries.ts`:**
  - `INDEX_COPY`: h1 „Registries“, the lead „Jede Registry hat einen eigenen {url}-Endpunkt.“ as a function of the URL label, „Neue Registry“, column labels, filter labels, „Öffentlich“, „Privat“, „Sammlung“ with its title, empty „Noch keine Registries angelegt.“, and filtered-empty „Keine Treffer für diese Filter.“.
  - `deleteRegistryDialog(name: string, urlPath: string, lockedCount: number)` → `{ title: 'Registry wirklich löschen?', subject, description, warning, blocked: boolean }`.
    - `description`: „Mit ihr gehen die Paket-Zuweisungen (die Pakete selbst bleiben), ihre Domains, Upstreams und alle Tokens, die nur für diese Registry gelten. Clients, die sie nutzen, erhalten danach einen 404.“
    - `warning`: „Das lässt sich nicht rückgängig machen.“ when not blocked. When blocked it is „Diese Registry führt {n} vom Betreiber bereitgestellte(s) Paket(e). Über deren Zuweisung entscheidet der Betreiber, daher kann sie nicht gelöscht werden.“, with the singular for 1.
- **`DeleteRegistryDialog.vue`:**
  - props `open` and `target: {id, name, url_path, shared_locked_count} | null`;
  - `ConfirmDialog tone="danger"` with confirm disabled when blocked;
  - `router.delete(route('admin.groups.destroy', id), { preserveScroll: true })` with `busy`, and a 403 shown via `error`.
- **`Index.vue`:**
  - brix `PageHeader`, then `FilterBar` (search, org `SearchSelect`, visibility `Select`, Zurücksetzen, count);
  - brix `DataTable` with `useTableState` kept;
  - the Domains cell wraps;
  - visibility and Sammlung as `Badge`;
  - a trash icon button „Registry löschen“ opening the dialog;
  - `GroupSheet` from Task 3.

- [ ] Vitest: `deleteRegistryDialog` blocked and not blocked, singular and plural. Fail, implement, pass.
- [ ] Rebuild. Check in the review package that no visible „Gruppe“ is left on the page, in the nav or in the sheet. Gates. Commit `feat(admin): rebuild the registry index on brix`.

### Task 5: Registry page shell and the Bearbeiten tab (V34, V38, V39)

**Files:**
- Create: `pages/admin/groups/registryPage.ts` + test, `pages/admin/groups/partials/RegistryEdit.vue`
- Modify: `pages/admin/groups/Show.vue`: replace its local `formatBytes` with `lib/bytes.ts`

**Interfaces (Produces):**
- **`registryPage.ts`:**
  - `REGISTRY_TABS = ['bearbeiten','pakete','domains','upstreams','tokens','einrichtung','aktivitaet'] as const`, with fallback `'bearbeiten'`;
  - `TAB_LABELS` (the seven labels) and `TAB_HEADINGS` (an h2 per tab, e.g. „Registry bearbeiten“, „Pakete“, „Domains“, „Upstreams“, „Tokens“, „Einrichtung“, „Aktivität“);
  - `headerLead(urlPath: string, organization: string | null)` → „Erreichbar unter …“ plus „ · Kunde / Org: {org}“;
  - `STAT_COPY` with the Downloads hint „aller Pakete, auch über andere Registries“;
  - `slugConfirmDialog(oldUrl: string, newUrl: string)` → `{ title: 'Slug der Registry ändern?', description, confirmLabel: 'Slug ändern' }`. The description is today's consequence paragraph (inventory §2.3), unchanged.
  - `slugChanged(original: string, current: string): boolean`;
  - `EDIT_COPY`: today's form strings, with „Gruppe“ → „Registry“ in the portal help.
- **`Show.vue` shell:**
  - `PageHeader` with the name, `Badge` Privat/Öffentlich and Sammlung, and „Aktivität ansehen“ as a `Link` only when `auth.can.super`;
  - `StatSummary`/`StatTile`s;
  - brix `Tabs kind="tabs"` through `useUrlTab(() => REGISTRY_TABS, 'bearbeiten')`;
  - each panel starts with its `h2`.
  - The tabs not yet rebuilt keep their current markup inside their panel until Tasks 6–8 move them.
- **`RegistryEdit.vue`:**
  - the form on brix (`FormField`, `Input`, `SwitchField`), `OrgPortalHint`, the slug sentences;
  - every field error shown, including `portal_enabled`;
  - save → when `slugChanged`, open a ConfirmDialog first, otherwise `form.put` directly;
  - then `ScanBlocking` (Task 5 keeps today's ScanBlocking; Task 9 rebuilds it).

- [ ] Vitest for every function, including the slug confirm text against today's `window.confirm` text minus its first line. Fail, implement, pass.
- [ ] Build. Gates. Commit `feat(admin): rebuild the registry page shell and edit tab on brix`.

### Task 6: Pakete tab (V41, V42 package)

**Files:**
- Create: `pages/admin/groups/partials/RegistryPackages.vue`, `pages/admin/groups/partials/DetachPackageDialog.vue`
- Modify: `pages/admin/groups/packageAssignment.ts` + test (additions only), `pages/admin/groups/Show.vue`

**Interfaces (Produces):**
- **`packageAssignment.ts` additions:**
  - `attachErrorMessage(errors: Record<string,string>): string | null` reads `package_ids`, then `version_min`.
  - `editorErrors(errors, submittedId, rowId): string[]` reads `available_until`, then `package_ids` with today's prefix, then `version_min`, only for the submitted row.
  - `detachDialog(name: string, ownedByRegistryOrg: boolean)` → `{ title: 'Paket aus der Registry entfernen?', subject, description: 'Die Registry liefert das Paket danach nicht mehr aus. Das Paket selbst bleibt erhalten.', warning, confirmLabel: 'Entfernen' }`. The warning is „Erst danach ist der Name frei: Anfragen gehen dann wieder an den Upstream.“, or, when the name is owned by the registry's organisation, today's owned-name release sentence.
- **`RegistryPackages.vue`:**
  - The assign box: `PackagePicker` with `create-button` and `createGroupId`. On `created` it calls `router.reload({ only: ['packages','stats'] })`. The attach refusal shows as a `Callout tone="danger"` under the box, and the picks stay.
  - brix `DataTable` with `expanded` slot and `expandedKeys` for the note and editor rows, keeping the separator rule.
  - The type cell uses `useRegistryTypes().label`.
  - `RowActions` or icon buttons, hidden (not disabled) for non-manageable rows, with today's aria-labels.
  - `UntilDatePicker` with `openEnd` (label „Verfügbar bis“) and no `min`.
  - Detach goes through `DetachPackageDialog`.
  - Every sentence comes from `packageAssignment.ts`.

- [ ] Vitest for the three additions, including that `editorErrors` returns nothing for another row. Fail, implement, pass.
- [ ] Build and move the tab out of `Show.vue`. Gates. Commit `feat(admin): rebuild the registry packages tab on brix`.

### Task 7: Domains and Upstreams tabs (V42, V43)

**Files:**
- Create: `pages/admin/groups/registryLinks.ts` + test, `pages/admin/groups/partials/RegistryDomains.vue`, `pages/admin/groups/partials/RegistryUpstreams.vue`
- Modify: `components/kontorfix/dockerSetup.ts` + test, `components/kontorfix/RegistrySetup.vue`, `pages/admin/groups/Show.vue`

**Interfaces (Produces):**
- **`registryLinks.ts`:**
  - `DOMAIN_COPY`: today's strings.
  - `removeDomainDialog(host)` → title „Domain entfernen?“ and a description saying the registry no longer answers under it.
  - `UPSTREAM_COPY`.
  - `upstreamPolicyLabel(p: 'proxy'|'strict')` → „Proxy“ or „Strict“.
  - `UPSTREAM_TYPE_OPTIONS`: composer/npm/python with registry type labels passed in.
  - `removeUpstreamDialog(url)` → title „Upstream entfernen?“.
- **`dockerSetup.ts`:** `dockerDomainNote(audience, canAttachDomain = true)`. The operator text is unchanged when `true`. When `false` it ends with the operator-sentence variant, i.e. hostnames are entered by the instance operator. The customer text is unchanged.
- **`RegistrySetup.vue`:** an optional prop `canAttachDomain` passed through. The portal page does not pass it.
- **Domain and upstream forms:** `useForm` with `post(…, { preserveScroll, onSuccess: reset })`, so errors render via `FormField :error` and inputs keep their values on 422. Removal goes through `ConfirmDialog tone="danger"`.

- [ ] Vitest: the label and dialog functions; `dockerDomainNote('operator', false)` differs and `('operator', true)` equals today's text. Fail, implement, pass.
- [ ] Build and move both tabs out. Gates. Commit `feat(admin): rebuild the registry domains and upstreams tabs on brix`.

### Task 8: Tokens tab and Einrichtung (V44)

**Files:**
- Create: `pages/admin/groups/partials/RegistryTokens.vue`
- Modify: `pages/admin/groups/registryPage.ts` + test, `pages/admin/groups/Show.vue`

**Interfaces:**
- **Consumes:** the Task 1 token props; from `portalTokens.ts`: `TOKEN_EXPIRY_CHOICES`, `withExpiry`, `abilityChoices(true)`, `abilityLabel`, `revokeDialog`, `REVOKE_DIALOG_LABELS`, `newTokenCallout`.
- **`registryPage.ts` additions:**
  - `TOKEN_COPY`: column labels „Name“, „Recht“, „Zuletzt genutzt“, „Läuft ab“, empty „Noch keine Tokens erstellt.“, „nie“.
  - `tokenExpiryLabel(expiresAt: string | null)` → `formatDay` or „nie“.
- **`RegistryTokens.vue`:**
  - The callout shows only when this tab's form set its own `awaitingToken` and `flash.plainTextToken` arrives, the same pattern as `RegistrySetup.vue:187-216`. CopyButton.
  - The table: name mono, ability label, last used or „nie“, expiry.
  - The form: Name, Recht, „Läuft ab“ (`withExpiry`) → `admin.tokens.store` with `preserveScroll`.
  - Revoke goes through `ConfirmDialog`.
- **Einrichtung panel:** `RegistrySetup` as today, plus `canAttachDomain = auth.can.super`.

- [ ] Vitest for `tokenExpiryLabel`. Fail, implement, pass.
- [ ] Build and move the tab out. Check that `Show.vue` now only holds the shell. Gates. Commit `feat(admin): rebuild the registry tokens tab on brix`.

### Task 9: ScanBlocking on brix (V40)

**Files:**
- Modify: `pages/admin/groups/partials/ScanBlocking.vue`, `pages/admin/groups/scanBlocking.ts` + test (move the two hint sentences from the `.vue` into it unchanged), `composables/previewTransport.ts` + test

**Interfaces (Produces):**
- **`scanBlocking.ts`:** `instanceOffHint(storedSeverity: Severity | null): string`, which returns today's two sentences, and `SCAN_COPY` with today's template strings.
- **`previewTransport.ts`:** a 429 throws `Error('Zu viele Vorschau-Anfragen. Bitte einen Moment warten und erneut versuchen.')` instead of the body's `message`. Other statuses are unchanged.
- **`ScanBlocking.vue`:**
  - its heading stays an h3, under the Bearbeiten panel's h2 „Registry bearbeiten“;
  - `SelectField` for severity, `FormField` + `Input type="number"` for grace;
  - `Callout tone="warning"` for the hint;
  - the preview inside a `role="status"` region;
  - save via a brix `Button`.
  - Debounce, abort, mount-time preview, cap and payload stay.

- [ ] Vitest: both hint sentences byte-equal to today's; a 429 → the German sentence; a 422 → its `message` as before. Fail, implement, pass.
- [ ] Rebuild. Check that `useRetentionPreview` still behaves (its tests). Gates. Commit `feat(admin): rebuild scan blocking on brix`.
