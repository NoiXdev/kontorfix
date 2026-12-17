# brix group 5c: Admin, Upstreams, Domains, Retention, Sweeper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the pages below on brix from the approved mockups, with the owner-approved decisions V45–V51:
- `admin/upstreams/{Index,Create,Edit}`;
- `admin/domains/Index`;
- `admin/retention/{Index,Form,DryRun}`;
- `admin/oci/Sweeper`.

**Architecture:**
- **Backend first.** One task makes the two server changes the decisions need:
  - a `sweep_pending` prop and an honest second POST on the sweeper (V51);
  - a readable attribute name for allowlist line errors (V46).
- **Then one task per page or page family.** Copy and pure logic go into tested `.ts` modules next to the pages, as in 5a and 5b.
- **Existing copy modules keep every export unchanged:** `retention/policies.ts`, `oci/sweeper.ts`, `packages/dockerRetention.ts` and `groups/registryLinks.ts`. New helpers are added beside them.
- **One rules editor.** The policy form adopts the shared `RetentionRulesEditor` (V31/V49). Its own markup copy is deleted.
- **Console toasts already exist.** The console-wide ShellToasts (V20) already show every flash. No page mounts a toast.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- page: PageHeader, Card, Badge, Callout, StatTile, EmptyState, Tooltip, StatusDot;
- tables: DataTable, FilterBar, SearchField, SearchSelect, SelectField, ResultCount;
- forms: FormField, Input, Textarea, SegmentedChoice, Switch, Button;
- dialogs: Dialog, ConfirmDialog.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 5, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-5-admin-registry/inventory-c-rest.md`. §7 is the contract checklist. Of §8, only the proposals that became V45–V51 are in scope.
**Approved mockups:** `.superpowers/brainstorm/50072-1797359985/content/admin-5c1.html` (V45–V47) and `admin-5c2.html` (V48–V51).
**Decisions:** `.superpowers/sdd/group-5-admin-registry/decisions.md`. Earlier decisions V20–V44 hold.
**Pattern pages (already on brix):**
- `pages/admin/groups/Index.vue`: DataTable, FilterBar and `useTableState`;
- `pages/admin/groups/partials/DeleteRegistryDialog.vue`: ConfirmDialog with `onHttpException`;
- `pages/admin/packages/DockerTags.vue`: the rules editor, the dashed preview and the apply dialog.

## Global Constraints

- **Contract.**
  - Inertia names, routes, verbs and every prop of inventory §1–§5 stay. Props are only added: `sweep_pending` on the sweeper.
  - Payloads stay as `buildUpstreamPayload` builds them. The only change: `enabled` is sent from Edit (V46).
  - Server flags (`shield`, `untagged`, `can_manage`, `is_instance_default`, `auth.can.super`) are never re-derived in the browser.
  - A changed test says why in its commit body.
- **Copy.**
  - Every export of `policies.ts`, `sweeper.ts`, `dockerRetention.ts`, `registryLinks.ts` stays byte-identical.
  - Template-only strings of a rebuilt page move unchanged into that page's module (inventory §7 item 12), unless a V-decision changes them. V34: every visible „Gruppe“ becomes „Registry“.
  - New copy is the mockup's, placed in a `.ts` module with a vitest and no brix import.
  - German. Keep each sentence's register.
- **Colours.** In a file a task rebuilds, use theme roles only:
  - no raw palette, no hex;
  - no `copper`/`verdigris`, no `border-sidebar-border/…`;
  - no shadcn `@/components/ui/*` import;
  - `text-destructive` is allowed for plain danger text;
  - light-mode text reaches 4.5:1.
- **lib modules.** `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`. Icons come from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`. For a label override, spread `@noix-dev/brix-core/catalogues/de.json` as `LabelScope.vue` does.
- **brix tables.** `TableCell` and `TableHead` default to `whitespace-nowrap`.
  - Long or prose cells get `class="whitespace-normal break-words"`. That means upstream URL, hostname, policy rules, Begründung, and the tag names in the dry run.
  - Never use `break-all`.
- **brix dialogs.**
  - Use `ConfirmDialog` with `open`, `title`, `subject`, `description`, `warning`, `confirmLabel`, `cancelLabel`, `tone`, `busy`, `error`.
  - Its content lives in its own ref, separate from the `open` boolean, so it never blanks while closing.
  - A refusal Inertia cannot show is caught with `onHttpException` (return `false`) and set as `error`. This is the `DeleteRegistryDialog.vue` pattern.
- **brix gaps.** No `node_modules` patches. A gap becomes a small kontorfix part plus a note in the task report.
- **Shared parts stay intact in their other hosts.** A task touching one names its hosts in the report:
  - `RetentionRulesEditor` (DockerTags);
  - `useRetentionPreview` and `previewTransport` (DockerTags, ScanBlocking);
  - `useTableState` (other admin indexes);
  - `registryLinks.ts` (registry page tabs);
  - old `components/kontorfix/DataTable.vue`: still used by other admin pages, so do not delete it.
- **Not in scope:**
  - inventory §8 items 4 (queued apply), 10 (allowlist chips), 12, 14 (server search for the picker), 15 and 16;
  - any change to `DockerTags.vue` beyond what the editor needs: none expected.
- **Gates**, in order:
  - `ddev exec npx vitest run </dev/null` (only inside DDEV);
  - `ddev exec npm run types`, then `lint:check`, `check:props`, `build`;
  - when PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse`, and the touched Pest files via `ddev exec php artisan test --filter=… </dev/null`.
  - Pest runs serially, never `--parallel`.
- **Commits.**
  - Conventional Commits, one per task, on branch `feat/brix-admin-rest` cut from `main`.
  - Body lines at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **Allowlist lines map to the right line.** `buildUpstreamPayload` drops blank lines, so the server's `allowed_packages.N` refers to the N-th non-blank line, not to textarea line N+1.
   - Input with a blank first line and a too-long third entry: the error must name the textarea line of that entry.
   - Owner: Task 3.
2. **Upstream credentials stay safe.**
   - The redacted URL echoes back unchanged.
   - The token is never pre-filled.
   - The remove switch shows only with `has_auth`.
   - The host-change error shows on the token field.
   - Toggling „Aktiv“ alone does not touch the URL or the token.
   - Owner: Task 3.
3. **Sweeper state.**
   - A POST while a sweep is pending flashes the "already running" sentence and queues nothing.
   - The page polls only while `sweep_pending` is true and stops at the budget.
   - When pending turns false, the figures and the last run refresh in the same reload.
   - Owner: Tasks 1 and 8.
4. **Retention refusals show in place.**
   - Deleting the instance default (409) shows the server's reason in the dialog.
   - An apply that fails (5xx) keeps the dialog open with an error and the input intact.
   - Owner: Tasks 5 and 7.
5. **The editor in its second host.**
   - The policy form edits, saves and previews through `RetentionRulesEditor` with its own `idPrefix`.
   - DockerTags keeps working unchanged: its vitest and its Pest pass, and nothing in it changes.
   - `canSave` and the set-level `rules` error still show.
   - Owner: Task 6.

---

### Task 1: Backend for V46 and V51

**Files:**
- Create: `app/Support/Oci/SweepPending.php`
- Modify: `app/Http/Controllers/Admin/OciSweeperController.php`, `app/Http/Requests/Admin/StoreUpstreamRequest.php`, `app/Http/Requests/Admin/UpdateUpstreamRequest.php`
- Test: `tests/Feature/Admin/OciSweeperPageTest.php`, `tests/Feature/Admin/UpstreamCrudTest.php`

**Interfaces (Produces):**
- **`final class SweepPending`** has `public function __invoke(): bool`.
  - It is true while `SweepOciStorage`'s unique lock is held.
  - Probe the lock under the key `Illuminate\Bus\UniqueLock::getKey(new SweepOciStorage)` on the cache store the job's lock uses (the default one). Use `Cache::lock($key, 1)`: if `get()` succeeds, release it at once and return false; otherwise return true.
  - The docblock says why the lock is the source: `ShouldBeUnique` holds it from dispatch until the job finishes, so no second flag can disagree with it.
- **`show`** adds the prop `sweep_pending: bool`.
- **`run`**:
  - when `SweepPending` is true: `back()->with('success', 'Eine Bereinigung läuft bereits. Die Zahlen aktualisieren sich, sobald sie fertig ist.')`, with no dispatch;
  - otherwise as today.
- **Both upstream requests** get `attributes()` with `'allowed_packages.*' => 'Paketname'`.

- [ ] Pest, failing first:
  - `sweep_pending` is false on a fresh GET.
  - After a POST (with `Queue::fake()`), a GET shows `sweep_pending` true. Releasing the lock via `(new UniqueLock(Cache::driver()))->release(new SweepOciStorage)` makes it false again.
  - A second POST while pending flashes the sentence above and `Queue::assertPushed(SweepOciStorage::class, 1)`.
  - An upstream store with a 191-character allowlist entry fails on `allowed_packages.0`, and the message contains „Paketname“.
- [ ] Implement. Run Pint, PHPStan, and the Pest files `OciSweeperPage`, `UpstreamCrud`, `UpstreamTokenRetarget`.
- [ ] Commit `feat(admin): report a pending storage sweep, name allowlist entries`.

### Task 2: Upstreams index (V45)

**Files:**
- Create: `pages/admin/upstreams/upstreams.ts` + `upstreams.test.ts`
- Modify: `pages/admin/upstreams/Index.vue`

**Interfaces (Produces):**
- **`upstreams.ts`** imports `UPSTREAM_TYPES`, `upstreamPolicyLabel` and `UPSTREAM_POLICY_OPTIONS` from `../groups/registryLinks` and re-uses them.
- **`INDEX_COPY`:**
  - title „Upstreams“ and lead „Woher eine Registry Pakete holt, die sie selbst nicht hat.“;
  - add „Upstream hinzufügen“;
  - columns Registry, Typ, URL, Policy, Priorität, Aktiv, Auth;
  - filter labels Registry, Typ, Policy, Aktiv; „Ja“ and „Nein“; „Token“;
  - empty „Noch keine Upstreams angelegt.“, filtered-empty „Keine Treffer für diese Filter.“;
  - aria labels „Upstream bearbeiten“ and „Upstream löschen“.
- **`deleteUpstreamDialog(url: string, typeLabel: string, registry: string | null)`** →
  - `title` „Upstream wirklich löschen?“;
  - `subject` the URL;
  - `description` `${typeLabel} · Registry ${registry}` (without the registry part when it is null), followed by „Die Registry fragt diesen Upstream danach nicht mehr. Ein gespeicherter Token geht mit.“;
  - `confirmLabel` „Löschen“, `cancelLabel` „Abbrechen“.
- **`DELETE_UPSTREAM_FAILED = 'Der Upstream konnte nicht gelöscht werden.'`**
- **`Index.vue`**, structured like `groups/Index.vue`:
  - brix `PageHeader` with action, then `FilterBar` and `DataTable`; `useTableState` keeps its keys (`sort`, `direction`, `q`, `group`, `type`, `policy`, `active`) and the numeric priority sort.
  - The type filter options are `UPSTREAM_TYPES`, labelled by `useRegistryTypes`.
  - The Registry cell is a `Link` to `admin.groups.show` (`—` when null).
  - Badges: the type as `TypeBadge`; policy as `Badge` (strict `warning`, proxy `neutral`); Aktiv as `StatusDot` with Ja/Nein; Auth as `Badge` „Token“ or `—`.
  - Row actions: an edit link and a delete icon button that opens `ConfirmDialog tone="danger"`. Delete with `preserveScroll`. A 403/5xx shows `DELETE_UPSTREAM_FAILED` in the dialog.

- [ ] Vitest: the dialog with and without a registry. Fail, implement, pass.
- [ ] Rebuild `Index.vue`. Run the gates and `UpstreamCrudTest`.
- [ ] Commit `feat(admin): rebuild the upstreams index on brix`.

### Task 3: Upstream form, create and edit (V46)

**Files:**
- Modify:
  - `app/Http/Controllers/Admin/UpstreamController.php` (`edit` gains `enabled`);
  - `pages/admin/upstreams/upstreamForm.ts`;
  - `pages/admin/upstreams/upstreams.ts` (add `FORM_COPY`, `URL_HELP`);
  - `pages/admin/upstreams/Form.vue`, `Create.vue`, `Edit.vue`.
- Test: `pages/admin/upstreams/upstreamForm.test.ts` (new), `upstreams.test.ts`

**Interfaces:**
- **Consumes:** `UPSTREAM_TYPES`, `UPSTREAM_POLICY_OPTIONS` and `INDEX_COPY` from Task 2.
- **Produces, in `upstreamForm.ts`:**
  - `UpstreamFormData` gains `enabled: boolean`. Create defaults it to `true`; Edit takes it from a new optional `upstream.enabled` prop.
    - Edit's props lack `enabled` today: add it in `UpstreamController@edit` (additive), with a Pest assertion in `FormPagesTest`.
    - `buildUpstreamPayload` sends `enabled` only when the form is in edit mode. Add a second parameter `mode: 'create' | 'edit'`, and update both callers.
  - `allowlistLines(text: string): number[]` gives, for each entry `buildUpstreamPayload` keeps, its 1-based textarea line.
  - `allowlistErrors(errors: Record<string, string>, text: string): string[]` maps each `allowed_packages.N` error to `Zeile ${line}: ${message}`, in order. The plain `allowed_packages` error comes first, unprefixed.
- **Produces, in `upstreams.ts`:**
  - `FORM_COPY`: titles „Upstream hinzufügen“ and „Upstream bearbeiten“; labels Registry, Typ, URL, Policy, Auth-Token, Priorität, „Allowlist (ein Paket pro Zeile)“;
    - placeholders `https://repo.packagist.org`, „für private Upstreams“, „Leer lassen, um den bestehenden Token zu behalten“ and „Bitte wählen“;
    - „Gespeicherten Token entfernen“, „Aktiv“ with hint „Ein inaktiver Upstream wird nicht gefragt. Die Einstellungen bleiben erhalten.“;
    - „Strict holt nur Pakete aus der Allowlist.“;
    - „lässt sich nachträglich nicht ändern“;
    - buttons „Anlegen“, „Speichern“, „Abbrechen“, „Zurück zur Liste“, „Mehr“, „Weniger“.
  - `URL_HELP = { first, rest }`: today's paragraph (`Form.vue:65-72`) split after its first sentence, wording unchanged. `first + ' ' + rest` must equal today's text with the `<code>` element's text inlined.
- **The form, on brix.**
  - Registry: `SearchSelect` on create; on edit, fixed text linking to the registry plus the „lässt sich …“ note.
  - Typ and Policy: `SegmentedChoice` over `UPSTREAM_TYPES` and `UPSTREAM_POLICY_OPTIONS`.
  - URL: `FormField` with `URL_HELP.first`, and a „Mehr“ toggle that reveals `rest` (`aria-expanded`).
  - Allowlist: `Textarea`, strict only, with `allowlistErrors` listed under it.
  - Token: `Input type="password"`.
  - Remove switch only with `has_auth`.
  - „Aktiv“ switch on edit only.
  - Footer: `Button`s. Create shows „Abbrechen“ (link to the index) and „Anlegen“. Edit shows „Zurück zur Liste“ and „Speichern“.
  - The provide/inject wiring stays. The Edit save already toasts via ShellToasts; check that it does.

- [ ] Vitest (Review Focus 1):
  - `buildUpstreamPayload` for proxy and strict, create and edit.
  - `allowlistLines('\nfoo\n\nbar')` → `[2, 4]`.
  - `allowlistErrors` with `allowed_packages.1` on that text → `['Zeile 4: …']`.
  - `URL_HELP` round-trip.
  - Fail, implement, pass.
- [ ] Rebuild the three pages. Run the gates and the Pest files `FormPagesTest`, `UpstreamCrudTest`, `UpstreamTokenRetargetTest`, `UpstreamUrlRedactionTest`.
- [ ] Commit `feat(admin): rebuild the upstream form on brix with an active switch`.

### Task 4: Domains index (V47)

**Files:**
- Create: `pages/admin/domains/domains.ts` + test
- Modify: `pages/admin/domains/Index.vue`

**Interfaces (Produces):**
- **`DOMAINS_COPY`:**
  - title „Domains“; lead „Eine Registry ist unter {url} erreichbar, sobald DNS und Reverse-Proxy auf diesen Host zeigen.“ as `domainsLead()` returning `{ before, code: 'https://<Hostname>/', after }`;
  - the operator sentence: `` `${INSTANCE_OPERATOR_DOMAIN_SENTENCE} Bitte wenden Sie sich an den Betreiber.` ``, built from `dockerSetup.ts`, so it reads exactly as today's page;
  - „Domain hinzufügen“; columns Hostname and Registry; filter „Registry“;
  - empty „Noch keine Domains angelegt.“;
  - dialog labels Registry and Hostname, placeholder `packages.kunde.de`, „Bitte wählen“, „Abbrechen“, „Anlegen“;
  - aria label „Domain entfernen“.
- **`removeDomainPageDialog(hostname: string, registry: string | null)`** →
  - title „Domain wirklich entfernen?“;
  - subject the hostname;
  - description „Die Registry „{registry}“ ist danach unter https://{hostname}/ nicht mehr erreichbar. Unter ihrer Standard-Adresse bleibt sie erreichbar.“ (when `registry` is null: „Danach ist unter https://{hostname}/ keine Registry mehr erreichbar.“);
  - confirm „Entfernen“, cancel „Abbrechen“.
- **`REMOVE_DOMAIN_PAGE_FAILED = 'Die Domain konnte nicht entfernt werden.'`**
- **`Index.vue`:**
  - `PageHeader` with the lead and with the add button only for `auth.can.super`;
  - non-super viewers get the operator `Callout tone="info"`;
  - `FilterBar` with search and a Registry `SearchSelect`; `DataTable` with a wrapping hostname and the registry as a link;
  - the add dialog is a brix `Dialog` with FormFields. It resets the form and errors on every close (`form.reset(); form.clearErrors()`) and closes on success;
  - remove goes through ConfirmDialog with `preserveScroll`.

- [ ] Vitest: both dialog variants. Fail, implement, pass.
- [ ] Rebuild. Run the gates and the Pest files `DomainCrudTest`, `DomainOwnershipTest`.
- [ ] Commit `feat(admin): rebuild the domains page on brix`.

### Task 5: Retention index (V48)

**Files:**
- Create: `pages/admin/retention/retentionPages.ts` + test
- Modify: `pages/admin/retention/Index.vue`

**Interfaces (Produces):**
- **`retentionPages.ts`.**
  - `RETENTION_INDEX_COPY`: title „Aufbewahrungsrichtlinien“; lead; „Neue Richtlinie“; columns Name, Regeln, Repositories; empty text; „Instanz-Vorgabe“; „Veröffentlicht“; „nur lesend“; the tooltip „Instanz-Vorgabe — zuerst in den Systemeinstellungen entfernen.“; aria labels `Probelauf für ${name}`, `${name} bearbeiten`, `${name} löschen`, „Löschen nicht möglich“. All of these strings stay as today.
  - `deletePolicyDialog(name: string)` → title „Richtlinie löschen?“; subject the name; description „Pakete, die sie nutzen, behalten danach alle Tags.“; confirm „Löschen“; cancel „Abbrechen“.
  - `DELETE_POLICY_REFUSED`: the server's 409 sentence verbatim, „Diese Richtlinie ist die Instanz-Vorgabe. Bitte zuerst die Vorgabe in den Systemeinstellungen entfernen.“
  - `DELETE_POLICY_FAILED = 'Die Richtlinie konnte nicht gelöscht werden.'`
- **`Index.vue`:**
  - `PageHeader` with the „Neue Richtlinie“ action only with `can_manage`.
  - brix `Table` family or `DataTable` without sort or search. Rules render as a list, one `describe()` string per line.
  - Badges: Instanz-Vorgabe as `tone="info"`, Veröffentlicht as `tone="success"`.
  - `—` for a null count.
  - Actions with `can_manage`, else „nur lesend“. The disabled delete sits in a brix `Tooltip` around a focusable wrapper.
  - Delete through ConfirmDialog with `preserveScroll`: a 409 sets `DELETE_POLICY_REFUSED`, another error sets `DELETE_POLICY_FAILED`.
  - `EmptyState` for no policies.

- [ ] Vitest: the dialog words; `DELETE_POLICY_REFUSED` equals the server string (paste it into the test). Fail, implement, pass.
- [ ] Rebuild. Run the gates and `RetentionPolicyAdminTest`.
- [ ] Commit `feat(admin): rebuild the retention index on brix`.

### Task 6: Policy form with the shared editor (V49)

**Files:**
- Modify: `pages/admin/retention/Form.vue`, `pages/admin/retention/retentionPages.ts` (+ test)
- Read only: `components/kontorfix/RetentionRulesEditor.vue`, `pages/admin/packages/DockerTags.vue` (preview markup, lines ~630–680)

**Interfaces:**
- **Consumes:**
  - `RetentionRulesEditor` with `v-model`, `ruleTypes`, `headingLevel` 2, `idPrefix="policy"`;
  - `hasRequiredRule` from `lib/retentionRules`;
  - `useRetentionPreview`;
  - `formatPushedAt` and `decisionBadge` from `dockerRetention.ts`;
  - `DRY_RUN_EXPLANATION` and `RULES_REQUIRED` from `policies.ts`.
- **Produces, in `retentionPages.ts`:**
  - `POLICY_FORM_COPY`: titles „Neue Richtlinie“ and „Richtlinie bearbeiten“; the lead; Name; placeholder „z. B. Standard, Nur Releases“; the publish switch label and hint; „Speichern“; „Abbrechen“; „Probelauf“; „Repository“; „Bitte wählen“; „Probelauf starten“; „Läuft …“; „Repository wählen, um zu sehen, welche Tags entfernt würden.“; „Der Probelauf ist fehlgeschlagen.“. All of these stay as today.
  - `pickerBoundHint(count: number): string | null` → „Die ersten 200 Docker-Repositories, nach Name.“ when `count >= 200`, else null.
- **`Form.vue`:**
  - The own rule markup and its local split/merge state are replaced by `RetentionRulesEditor`. `form.rules` is the editor's `v-model`.
  - Keep: the `canSave` hint (`RULES_REQUIRED`), the set-level `rules` error under the editor, and the `is_global` `Switch` in a `FormField`.
  - Footer: „Abbrechen“ links to the index, and „Speichern“ is disabled while processing or when `!hasRequiredRule`.
  - Breadcrumbs: the last crumb links to the edit route (edit) or the create route, never `#`.
- **The preview card** is visually DockerTags' dashed `border-primary bg-primary/10` block. Inside:
  - `DRY_RUN_EXPLANATION`;
  - the summary list;
  - a repository `SearchSelect` with `pickerBoundHint` under it;
  - a „Probelauf starten“ `Button` with `loading`;
  - the error as `Callout tone="danger"`;
  - a decisions `Table` with `formatPushedAt` dates and `decisionBadge` badges;
  - the last result kept but dimmed (`opacity-60`, `aria-busy`) while loading.
  - Debounce, abort, `runNow` and cancel-on-empty behave as today.

- [ ] Vitest: `pickerBoundHint(199)` → null, `(200)` → the sentence. Fail, implement, pass.
- [ ] Rebuild. Run the gates, `RetentionPolicyAdminTest`, and `useRetentionPreview.test.ts`. Check DockerTags in the report.
- [ ] Commit `feat(admin): build the policy form on the shared rules editor`.

### Task 7: Dry run (V50)

**Files:**
- Modify: `pages/admin/retention/DryRun.vue`, `pages/admin/retention/retentionPages.ts` (+ test)

**Interfaces (Produces):**
- **In `retentionPages.ts`:**
  - `repositoryCount(n)` → „1 Repository“ / „{n} Repositories“.
  - `DRY_RUN_TILES = { removed: 'Würden entfernt', kept: 'Bleiben erhalten', evaluated: 'Ausgewertet' }`.
  - `truncationNotice(n)` → „{n} weitere(s) …“ with real plurals: „1 weiteres Repository fällt ebenfalls unter diese Richtlinie, wurde hier aber nicht ausgewertet. Der echte Lauf erfasst alle.“ / „{n} weitere Repositories fallen ebenfalls unter diese Richtlinie, wurden hier aber nicht ausgewertet. Der echte Lauf erfasst alle.“
  - `reportLine(removed, kept)` → „{removed} entfernt · {kept} {bleibt|bleiben}“.
  - `applyPolicyDialog(name, removed, truncated)` → `{ title: 'Richtlinie „{name}“ anwenden?', description, warning: NO_SPACE_FREED_YET, confirmLabel: 'Anwenden', cancelLabel: 'Abbrechen' }`.
    - When `truncated === 0`, `description` is `${tagCount(removed)} ${wird|werden} entfernt. Beim Anwenden wird neu ausgewertet — pusht jemand zwischenzeitlich, zählt der Stand von jetzt.`.
    - When `truncated > 0`, it is `Mindestens ${tagCount(removed)} ${wird|werden} entfernt — ${repositoryCount(truncated)} ${ist|sind} darin noch nicht gezählt. Beim Anwenden …` (same tail).
  - `APPLY_FAILED = 'Das Anwenden ist fehlgeschlagen. Es wurde nichts oder nur ein Teil entfernt; der Probelauf zeigt den aktuellen Stand.'`
  - `NO_GOVERNED = 'Kein Repository fällt unter diese Richtlinie.'` and `NO_TAGS_ROW = 'Keine Tags.'` (unchanged).
- **`DryRun.vue`:**
  - `PageHeader` with the destructive „Jetzt anwenden“ action, disabled at `totals.removed === 0`;
  - both explanation sentences;
  - three `StatTile`s (`tagCount` for removed and kept, `repositoryCount` for evaluated);
  - `Callout tone="warning"` with `truncationNotice` when truncated;
  - one disclosure per repository (brix `Disclosure` if it exists, else a `details`/`summary` styled with theme roles), open when `removed_count > 0`, its header showing the name and `reportLine`;
  - the decision table uses `formatPushedAt`, `decisionBadge`, and `—` for a missing reason;
  - real breadcrumbs.
- **Apply.**
  - `ConfirmDialog tone="danger"` with `busy`. If the brix ConfirmDialog has a `progress` prop, pass `null` for an indeterminate bar; otherwise note the gap.
  - It stays open while running.
  - `onHttpException`: on status ≥ 500, set `APPLY_FAILED`, return false, and keep the dialog open.
  - `onSuccess` closes it. The counts flash already shows via ShellToasts.

- [ ] Vitest: every plural branch of `repositoryCount`, `truncationNotice`, `reportLine` and `applyPolicyDialog` (0, 1, 2; truncated 0, 1, 14). Fail, implement, pass.
- [ ] Rebuild. Run the gates and `RetentionPolicyAdminTest`.
- [ ] Commit `feat(admin): rebuild the retention dry run on brix`.

### Task 8: Sweeper (V51)

**Files:**
- Create: `composables/useSweepAwait.ts` + test
- Modify: `pages/admin/oci/Sweeper.vue`, `pages/admin/oci/sweeper.ts` (+ test, additions only)

**Interfaces:**
- **Consumes:**
  - `sweep_pending` from Task 1;
  - `SWEEPER_EXPLANATION`, `GRACE_HELD_CAPTION` and `SWEEP_CONFIRMATION`;
  - `formatBytes` from `lib/bytes`;
  - the polling schedule pattern of `useScanAwait.ts` (delays 2s, 3s, 5s, 8s, 13s, 21s, then 30s up to a 600 s budget).
- **Produces, in `sweeper.ts`:**
  - `SWEEPER_COPY`: title „Speicherbereinigung“; „Jetzt bereinigen“; the four tile labels and their short captions („warten auf den nächsten Lauf (Budget: {n} pro Lauf)“ as `budgetCaption(n)`, „abgebrochene Pushes, deren Reste entfernt werden“, „beim Push angelegt, nie ein Image erhalten“); the short grace caption „Kein Fehler: laufende Pushes sind geschützt.“ with „Warum?“ revealing `GRACE_HELD_CAPTION`; „Schonfrist“ and „{h} Stunden“; „in den Systemeinstellungen ändern“; „Automatisch“ and „täglich um 03:40 Uhr“; „Letzter Lauf“; „Noch kein Lauf, der etwas entfernt hat.“; „Speicherbereinigung starten?“; „Bereinigen“; „Wird eingereiht …“; „Abbrechen“.
  - `RUNNING_NOTICE = { title: 'Bereinigung läuft im Hintergrund.', body: 'Die Zahlen unten aktualisieren sich, sobald sie fertig ist.' }`
  - `NOTHING_TO_SWEEP = 'Gerade gibt es nichts zu bereinigen.'`
  - `hasWork(p)` → true when any of `manifests_removed`, `blobs_remaining`, `uploads_removed`, `repositories_removed` is > 0.
  - `lastRunLine(props)` → „{m} Manifest|Manifeste, {b} Blob|Blobs, {u} Session|Sessions, {r} Repository|Repositories entfernt“, followed by „ · {formatBytes(bytes)} freigegeben“ when `bytes_reclaimed > 0`.
- **Produces, in `useSweepAwait.ts`:**
  - `SWEEP_POLL_DELAYS_MS`;
  - `useSweepAwait(isPending: () => boolean, reload: () => void)`. While `isPending()` is true it schedules `reload` on the delays, and stops when pending turns false or the budget runs out. It clears its timer on unmount.
  - The page's `reload` is `router.reload({ only: ['sweep_pending', 'pending', 'last_run'] })`.
- **`Sweeper.vue`:**
  - `PageHeader` with „Jetzt bereinigen“, disabled when `sweep_pending` or `!hasWork(pending)`. The reason shows next to it: `NOTHING_TO_SWEEP`, or nothing extra while running, since the notice explains it.
  - The running `Callout` with a `StatusDot` while `sweep_pending`.
  - Four `StatTile`s. The grace tile has an alt accent and a „Warum?“ toggle.
  - The facts as a `dl`:
    - Schonfrist, with a `Link` to `admin.system.show`;
    - Automatisch;
    - Letzter Lauf as relative time, with the exact time in `title`, plus `lastRunLine`, or the „Noch kein Lauf …“ line.
  - The dialog is `ConfirmDialog tone="default"` with `busy` („Wird eingereiht …“).
  - After `onSuccess` the page's `sweep_pending` is true, so polling starts.

- [ ] Vitest:
  - the delay schedule sums to the budget;
  - the poller stops on false;
  - `hasWork` with all zero and with one non-zero;
  - `lastRunLine` singular and plural, with and without bytes;
  - `budgetCaption`.
  - Fail, implement, pass.
- [ ] Rebuild. Run the gates and `OciSweeperPageTest`.
- [ ] Commit `feat(admin): rebuild the storage sweeper on brix with a running state`.
