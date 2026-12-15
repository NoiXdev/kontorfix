# brix group 5a: Admin, Pakete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the admin package pages (Index, Create, Show, DockerTags) and their partials on brix from the approved mockups. Add the owner-approved decisions V20–V33, starting with brix toasts across the whole console.

**Architecture:**
- **Toasts first.** The group 4 portal toast logic becomes one shell toast host. Every console page mounts it, and `FlashToast` leaves all 22 admin pages in the same task.
- **Shared libs and parts before pages.** These come first:
  - URL tabs, one byte formatter, sync-status words;
  - `StatusPill`, `RetentionRulesEditor`, `LizenzEditor` and `Freigaben`.
  - Each keeps working in its other hosts.
- **Pages.** They keep their Inertia names and props. German copy and the V-decisions go into tested `.ts` modules next to the pages, as in group 4 (inventory PROPOSAL 13).
- **One backend change.** `PackageController@destroy` sends a delete made from the package's own page to the index, because `back()` would land on a 404 (V32).
- **Left for later groups.** These stay as they are:
  - `ActivityTimeline` with `ActivityDetailDialog` and `JsonViewer` (group 7, also on `admin/activity` and `groups/Show`), embedded unchanged in a brix `Card`;
  - `PackagePicker` (5b) and the old `DataTable.vue`, which other index pages still use.
  - `ReadmeContent.vue` is deleted, since Show was its last importer.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, `@noix-dev/brix-core` (`toast`), Pest, Vitest. brix parts used:
- page and content: PageHeader, Card, Badge, Callout, Tabs, Prose, StatTile/StatSummary, DescriptionList, EmptyState;
- tables: DataTable, Table, Pagination, FilterBar, SearchField;
- forms: Select, SearchSelect, SegmentedChoice, RadioGroup, Checkbox, Switch, Textarea, Input, FormField, UntilDatePicker, Button, RepeatableRows;
- copying: CodeSnippet, CopyButton;
- dialogs and toasts: Dialog, ConfirmDialog, ToastHost.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 5, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-5-admin-registry/inventory-a-packages.md`. §8 is the contract checklist and §9 lists the proposals. Only the proposals that became V-decisions are in scope. The sibling inventories `inventory-b-groups.md` and `inventory-c-rest.md` name the other hosts of the shared parts.
**Approved mockups:** `.superpowers/brainstorm/75575-1797321582/content/admin-5a1.html` (V20–V24) and `admin-5a2.html` (V25–V33). The decisions are in `.superpowers/sdd/group-5-admin-registry/decisions.md`.

## Global Constraints

- **Contract.** These stay:
  - the Inertia names `admin/packages/{Index,Create,Show,DockerTags}` and every prop of inventory §1–§4, including `sourceModes` on Index, which the page does not read;
  - the route names, the payload fields of inventory §8.1, and `preserveScroll` on every in-page write.
  - A changed test says why in its commit body.
- **Copy.**
  - Every sentence in the tested modules stays unchanged. These are `packageForm.ts`, `partials/freigaben.ts`, `dockerSetup.ts`, `scanFindings.ts`, `retention/policies.ts` and `portalTokens.ts`.
  - New copy is the mockup's, placed in a `.ts` module with a vitest and no brix import.
  - Template-only strings of a rebuilt page move into that page's module unchanged, unless a V-decision changes them.
  - A sentence with inline markup (`<strong>`, `<code>`) may stay in the template when its variable part comes from the module. List such sentences in the task report.
  - German. Keep the register each sentence has today.
- **Colours.** In a file a task rebuilds, theme roles only:
  - no raw palette, no hex, and no `copper`/`verdigris`/`destructive` utilities;
  - no `border-sidebar-border/…` and no `variant="destructive"` from shadcn;
  - status maps onto brix `Badge` `tone`, and severity onto `lib/severity.ts` `severityBadge`;
  - `Badge hue="orange"` is the brand's verdigris and never shows status, and `teal` is copper;
  - light-mode text reaches at least 4.5:1.
  - Task 1's tag removals in other groups' pages restyle nothing.
- **lib modules.** `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`. Icons come from `lucide-vue-next`, since brix-vue exports none.
- **brix tables.** `TableCell` and `TableHead` default to `whitespace-nowrap`.
  - Every prose or long cell gets `class="whitespace-normal break-words"`. Long cells are the `sync_error`, `url_path`, dist file names, the bounds' second line, the emptied sentence, the scan cell and the retention „Begründung“.
  - Use `break-words`, never `break-all`, for commands and paths.
  - A table nested in a table cell (`ScanFindings`) needs `container-class="w-0 min-w-full"` on the inner brix `Table`.
- **brix dialogs and copy buttons.**
  - `ConfirmDialog`: `open`, `title`, `subject`, `description`, `warning`, `confirmLabel`, `cancelLabel`, `tone`, `busy`. The dialog's content lives in its own ref and `open` is a separate boolean, so the dialog never blanks while it closes.
  - `CodeSnippet` takes `code` and `label`.
  - `CopyButton`: icon-only, with a per-row accessible name, never `labelled`.
  - `Tabs`: controlled `modelValue`, `kind="tabs"`.
- **brix gaps.** No `node_modules` patches. A brix gap becomes a small kontorfix part plus a note in the task report.
- **Shared parts must keep working in their other hosts.** Each task that touches a shared part opens that host in the review package:
  - `ScanFindings` in `portal/Package`;
  - `TypeBadge` and `SharedBadge` in portal pages, `groups/Show` and `PackagePicker`;
  - `RegistrySetup` in `groups/Show`;
  - `LizenzEditor` in `organizations/Show`;
  - `RetentionRulesEditor`, which `retention/Form` adopts in 5c;
  - `ActivityTimeline` and `JsonViewer` in `admin/activity` and `groups/Show`;
  - `StatusPill` in `groups/Show`;
  - `DataTable.vue` in the 14 other index pages;
  - `useTableState` and `useRetentionPreview` in their other callers.
- **Not in scope.** Inventory proposals 12, 14 and 16 beyond what V24, V30 and V33 adopted. So no inline `digest` error, no retention „Zuweisen“ errors and no extra Quelle-tab errors. Also out: `groups/Show`'s own `formatBytes`, and adopting the editor in `retention/Form`.
- **Gates**, in order:
  - Vitest: `ddev exec npx vitest run </dev/null`, only inside DDEV.
  - `ddev exec npm run types`.
  - `ddev exec npm run lint:check`.
  - `ddev exec npm run check:props`.
  - `ddev exec npm run build`.
  - When PHP changed, also `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse` and the touched Pest files with `ddev exec php artisan test --filter=… </dev/null`. Pest runs serially, never `--parallel`, because of the git-clone race in the webhook tests.
- **Commits.**
  - Conventional Commits, one commit per task, on branch `feat/brix-admin-packages`, cut from `main`.
  - Body lines are at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **One toast per flash, console-wide.** Each case shows exactly one toast:
   - a write on a page that showed none before (`groups/Show`, `upstreams/Edit`);
   - Create → Show („Paket … angelegt — Sync gestartet.“);
   - a portal page in either shell.
   - Nothing toasts on a partial reload (DockerTags' `only: ['scans']`) or on Back/Forward. Owner: Task 1.
2. **Tabs in the URL survive writes and gating.** A save on Quelle, Verwaltung or Aufbewahrung returns to the same tab through `back()`, and the table query keys survive a tab switch. A receiving viewer opening `?tab=verwaltung` lands on Übersicht. The portal Registry still keeps its tab after a token mint. Owner: Tasks 2 and 7.
3. **Delete from every place.**
   - From the index, the user returns to the same filters and page.
   - Deleting the last row of the last page moves to the new last page instead of an empty page.
   - From Show or DockerTags, the user lands on the index with „Paket gelöscht.“, never on a 404.
   - Owner: Tasks 5 and 8.
4. **Scan result without reload.** A rescan of a manifest that already has a verdict writes no `pending` row (`ScanReportWriter::recordPending` is `firstOrCreate`), and it must still settle. A refused POST (`digest` 422, scanner-off 409) starts no polling. The budget ends with the reload sentence, and leaving the page stops polling. Owner: Task 9.
5. **Shared editors in their other hosts.**
   - `organizations/Show`'s „Paket lizenzieren“: a `package_id` error under the picker, „Abbrechen“, the save gate.
   - `groups/Show`'s StatusPill.
   - `RetentionRulesEditor` with a second `idPrefix` renders unique ids.
   - Owner: Tasks 2, 3 and 4.

---

### Task 1: Console toasts everywhere, FlashToast gone (V20)

**Files:**
- Rename: `resources/js/lib/portalToasts.ts` → `resources/js/lib/shellToasts.ts`, `portalToasts.test.ts` → `shellToasts.test.ts`, `components/kontorfix/PortalToasts.vue` → `components/kontorfix/ShellToasts.vue`
- Modify: `layouts/app/ConsoleShell.vue` (mount `<ShellToasts audience="console" />` unconditionally; `PortalBar` stays conditional), `layouts/app/ConsoleShell.test.ts`, `layouts/app/CustomerShell.vue` (`<ShellToasts v-if="portal" audience="portal" />`)
- Modify (remove the `FlashToast` import and tag, nothing else): `pages/admin/` `domains/Index`, `git-credentials/Index`, `groups/Index`, `mail/Index`, `mirror-sources/Index`, `notification-recipients/Index`, `oci/Sweeper`, `oidc/Index`, `organizations/Index`, `packages/DockerTags`, `packages/Index`, `packages/Show`, `retention/DryRun`, `retention/Form`, `retention/Index`, `robots/Index`, `storage/Index`, `system/Index`, `tokens/Index`, `upstreams/Index`, `users/Index`, `webhooks/Index` (all `.vue`). The grep finds 22 pages; the decision's „26“ counted from the inventory. Re-run `grep -rl FlashToast resources/js` and report any difference.
- Delete: `components/kontorfix/FlashToast.vue`, `lib/flashToast.ts`, `lib/flashToast.test.ts`. The commit body says why: the last importer is gone, and `deliverFlash` covers the partial-reload rule.

**Interfaces (Produces):**
- **`lib/shellToasts.ts`:**
  - `deliverFlash` and `mayDeliverFirstLoad` are unchanged.
  - `type ToastAudience = 'console' | 'portal'`.
  - `deliverVisit(delivered: object | null, props: { portal?: object | null; flash?: FlashLike | null }, audience: ToastAudience): FlashDelivery`. `console` delivers on every page. `portal` delivers only where `portal` is non-null, as before.
- **`ShellToasts.vue`:**
  - Prop `audience: ToastAudience`. The module-level listener reads the audience of the mounted host.
  - Exposes nothing else.
  - The Index live hints (Task 5) call `toast.success` and `toast.error` directly.

- [ ] Vitest:
  - Move every existing case to `shellToasts.test.ts` with `'portal'`.
  - Add `deliverVisit(null, { portal: null, flash: f }, 'console')` → message.
  - Add a console delivery on a portal page → message.
  - Add `'portal'` on a non-portal page → null.
  - Watch the new cases fail, implement, watch them pass.
- [ ] `ConsoleShell.test.ts`: assert `<ShellToasts audience="console" />` without `v-if`, and keep the `PortalBar` assertions. The commit body says the old test pinned the group 4 interim rule that V20 replaces.
- [ ] Remove the tags, then delete the three files.
- [ ] Gates. Commit `feat(admin): show flash messages as brix toasts on every console page`.

### Task 2: Shared libs and the status pill (V25 base, V29 sizes, V23 words)

**Files:**
- Create: `resources/js/lib/urlTabs.ts` + test, `resources/js/composables/useUrlTab.ts` + test, `resources/js/lib/bytes.ts` + test, `resources/js/lib/syncStatus.ts` + test
- Modify: `pages/portal/portalTokens.ts` (`registryTabFromQuery`, `registryTabQuery` and `withRegistryTab` delegate to `urlTabs.ts`, with the signatures and tests unchanged), `pages/portal/Registry.vue` (use `useUrlTab` instead of its own `onTab`), `components/kontorfix/StatusPill.vue` (brix `Badge`, same prop)

**Interfaces (Produces):**
- **`lib/urlTabs.ts`:**
  - `tabFromQuery<T extends string>(search: string, tabs: readonly T[], fallback: T): T`.
  - `tabQuery<T extends string>(tab: T, fallback: T): string` returns `''` for the fallback and `?tab=…` otherwise.
  - `withTab<T extends string>(search: string, tab: T, fallback: T): string` keeps every other key.
- **`composables/useUrlTab.ts`:** `useUrlTab<T extends string>(tabs: () => readonly T[], fallback: T): WritableComputedRef<T>`.
  - The getter re-validates against `tabs()`, so a tab hidden for this viewer falls back.
  - The setter writes `history.replaceState(history.state, '', path + withTab(…) + hash)` with no Inertia visit.
- **`lib/bytes.ts`:** `formatBytes(bytes: number | null | undefined): string`.
  - IEC units `B`, `KiB`, `MiB`, `GiB`, `TiB`, one decimal with a German comma above bytes.
  - `null`/`undefined` → `—`, `0` → `0 B`.
- **`lib/syncStatus.ts`** (type `SyncStatus` from `syncStatusPoll.ts`):
  - `SYNC_STATUS_OPTIONS: readonly { value: SyncStatus; label: string }[]` = Wartet, Läuft…, Synchronisiert, Fehlgeschlagen, in that order.
  - `syncStatusLabel(s: SyncStatus): string`.
  - `syncStatusTone(s): 'neutral' | 'warning' | 'success' | 'danger'`: pending → neutral, syncing → warning, synced → success, failed → danger.

- [ ] Vitest:
  - `tabFromQuery('?tab=foo', ['a','b'], 'a')` → `a`.
  - `withTab('?pkg_sort=name&tab=b', 'a', 'a')` → `?pkg_sort=name`.
  - `formatBytes(19_293_798)` → `18,4 MiB`; `formatBytes(512)` → `512 B`; `formatBytes(0)` → `0 B`; `formatBytes(null)` → `—`.
  - Every status label and tone.
  - `useUrlTab` with a stubbed `window.location`/`history`:
    - set → `replaceState` called with the old state and `?tab=x`;
    - the getter with a tab missing from `tabs()` → fallback.
  - Fail, implement, pass. `portalTokens.test.ts` stays green untouched.
- [ ] `StatusPill`: `Badge :tone="syncStatusTone(status)"` with the label. Check `groups/Show` (types gate plus a look in review).
- [ ] Gates. Commit `feat(admin): share URL tabs, byte sizes and sync-status words`.

### Task 3: RetentionRulesEditor on brix, host-neutral (V31, editor part)

**Scope decision.** `retention/Form` adopts the editor in 5c, not here.
- That page gets its own mockup and rebuild in 5c. Swapping its middle now would ship a half-converted page under a 5a approval, and then be redone.
- The page's model is already identical: same split by `shield`/`untagged`, same `normalise`, same defaults. So 5c's swap is a host change only, and this task proves that with tests against Form.vue's behaviour.
- The editor's docblock names 5c as the place, and the commit body notes the hand-over.

**Files:**
- Create: `resources/js/lib/retentionRules.ts` + test
- Modify: `components/kontorfix/RetentionRulesEditor.vue` (brix `RepeatableRows`, `Select`, `Input type="number"`, `FormField`, `Button`; the shield block in a `Callout`/card on a theme role, with no copper), `pages/admin/retention/policies.ts` (+ test: `RULES_REQUIRED = 'Mindestens eine Behalte-Regel oder die Ungetaggt-Regel ist nötig.'`)

**Interfaces (Produces):**
- **`lib/retentionRules.ts`:**
  - `interface RetentionRule { type: string; count?: number | string; days?: number | string; pattern?: string }`.
  - `interface RetentionRuleType { value: string; label: string; shield: boolean; untagged: boolean }`.
  - `splitRules(rules, types): { keep: RetentionRule[]; shields: RetentionRule[]; untaggedDays: number | string }`.
  - `normaliseRule(rule): RetentionRule`.
  - `mergeRules(parts): RetentionRule[]` puts keep first, then shields, then `keep_untagged` when the days are not `''`.
  - `hasRequiredRule(rules, types): boolean`: a keep rule or an untagged rule exists.
  - `NEW_KEEP_RULE = { type: 'keep_last', count: 10 }` and `NEW_SHIELD = { type: 'never_delete', pattern: '' }`.
- **`RetentionRulesEditor.vue` props:**
  - `modelValue: RetentionRule[]` and `ruleTypes: RetentionRuleType[]` (same as today);
  - `compact?: boolean`;
  - new `headingLevel?: 2 | 3` (default 3; the policy form needs 2);
  - new `idPrefix?: string` (default `'inline'`). Ids are `${idPrefix}-keep-type-${i}` and so on, which keeps today's ids on DockerTags.
  - Emits `update:modelValue`.
  - Keeps the aria-labels „Regel entfernen“ and „Schutz entfernen“, plus `KEEP_RULES_OR`, `SHIELD_EXPLANATION` and `PATTERN_HELP`.

- [ ] Vitest:
  - `normaliseRule({type:'keep_last', count:'5', days:3})` → `{type:'keep_last', count:5}`.
  - `normaliseRule({type:'keep_newer_than_days', days:'30'})` → days 30.
  - The pattern types keep only `pattern`.
  - A split followed by a merge round-trips a mixed set.
  - Untagged `''` is dropped.
  - `hasRequiredRule` is false for shields alone.
  - Mirror each case on Form.vue's `normalise` and `canSave`; the test names say so.
  - Fail, implement, pass.
- [ ] Rebuild the editor. DockerTags keeps its current call until Task 10. Gates. Commit `feat(admin): rebuild the retention rules editor on brix for every host`.

### Task 4: LizenzEditor and Freigaben (V30)

**Files:**
- Create: `pages/admin/packages/partials/lizenzEditor.ts` + test
- Modify: `partials/LizenzEditor.vue`, `partials/Freigaben.vue`, and `partials/freigaben.ts` + `freigaben.test.ts`. In `freigaben.ts`, `formatDay` becomes a re-export from `lib/dates.ts` so its tests stay.
- Do not modify: `admin/organizations/Show.vue`. The editor's props and emits stay, so that host keeps working untouched.

**Interfaces (Produces):**
- **`freigaben.ts`:**
  - `ASSIGNMENT_REMOVAL_CONSEQUENCE`: the existing second paragraph. `revokeAssignmentConfirmation` composes it and gives unchanged output.
  - `revokeAssignmentDialog(group): { title: 'Freigabe wirklich entfernen?'; subject: group; description: ASSIGNMENT_REMOVAL_CONSEQUENCE }`.
  - `LICENCE_REMOVAL_CONSEQUENCE` = „Anders als ein Ablaufdatum entfernt dies nur die organisationsweite Obergrenze: bestehende Registry-Freigaben dieser Organisation bleiben unverändert bestehen.“
  - `revokeLicenceDialog(org): { title: 'Lizenz wirklich entfernen?'; subject: org; description }`. Both confirm with „Entfernen“ and cancel with „Abbrechen“.
  - `licenceActionLabels(org): { edit: 'Lizenz für „{org}“ bearbeiten'; remove: 'Lizenz für „{org}“ entfernen' }`.
  - `unplacedErrors(errors: Record<string,string>, placed: readonly string[]): string[]`.
- **`lizenzEditor.ts`:**
  - `LICENCE_FIELDS = { availableUntil: 'Verfügbar bis (leer = unbegrenzt)', versionMin: 'Version ab (inkl.)', versionMax: 'Version bis (exkl.)' }`.
  - Placeholders „z. B. 1.0.0“ and „z. B. 2.0.0“. An exclusive bound reads as the next line, so „2.9.9“ goes.
  - `LICENCE_EXPLANATION`, moved unchanged.
  - `licencePreviewLines(preview: LicencePreview): { summary: string; danger: boolean; rows: string[] }`, with today's sentences.
  - `canSaveLicence(mode, pickedId, saving): boolean`.
  - `pickerErrorPlacement(mode): 'field' | 'callout'`: create puts the error under the picker; edit puts it in a danger `Callout`.

- [ ] Vitest:
  - `boundsLabel` is now the licence rows' notation: „ab 1.0 < 2.0“.
  - `revokeAssignmentConfirmation('Kunden-Releases')` is unchanged, as the existing test pins.
  - Both dialogs.
  - `unplacedErrors({package_ids:'x', version_min:'y'}, ['version_min'])` → `['x']`.
  - `canSaveLicence('create', null, false)` → false; `canSaveLicence('edit', null, false)` → true.
  - The three preview kinds.
  - Fail, implement, pass.
- [ ] **LizenzEditor**, a brix `Dialog` with a footer:
  - picker `SearchSelect`, create only;
  - `UntilDatePicker` bound to a `YYYY-MM-DD` string, empty → null (convert at the edge if its model differs, and note it);
  - two `Input`s in `FormField`s;
  - the preview box, server answer only, 400 ms debounce kept;
  - the explanation;
  - „Abbrechen“ (emits `update:open` false) and „Speichern“ (disabled by `canSaveLicence`).
- [ ] **Freigaben**, per admin-5a2.html:
  1. h3 „Registries“ with the small „Registry freigeben“ button above the grouped list, and the existing empty and disabled sentences. One brix `Table` per organisation with the header row.
     - Each row: name; bounds or the emptied sentence (wrapping) with the „konfiguriert:“ line; `availableUntilLabel`; the status `Badge` (aktiv → success, abgelaufen → danger, „schließt alle Versionen aus“ → warning); and icon buttons with the existing aria-labels, or „In anderem Bereich verwaltbar“.
     - Docker has no bounds column.
  2. h3 „Organisationen“ with „Organisation freigeben“ and the licence table: org, `boundsLabel`, „abgelaufen“/`availableUntilLabel`, and icon buttons named by `licenceActionLabels`.
  - Both removals go through `ConfirmDialog tone="danger"` with `router.delete(…, { preserveScroll: true })`.
  - Assignment dialog: brix `Dialog`; `RadioGroup` for the three bounds modes plus `Select` for the major line; `UntilDatePicker`; and `unplacedErrors(…, ['group_id','available_until','version_min','version_max'])` shown as a danger `Callout` at the top, so `package_ids` is visible.
  - The non-managing notice stays.
- [ ] Open `organizations/Show` in review: create with a package, the edit error, „Abbrechen“. Gates. Commit `feat(admin): rebuild the package releases and the licence editor on brix`.

### Task 5: Package index (V20 hints, V21, V22, V23)

**Files:**
- Create: `pages/admin/packages/adminPackages.ts` + test, `pages/admin/packages/partials/DeletePackageDialog.vue`
- Modify: `pages/admin/packages/Index.vue` (extend its local `Paginated<T>` with `total`, `per_page`, `from: number | null` and `to: number | null`, which the paginator already sends)

**Interfaces (Produces):**
- **`adminPackages.ts`:**
  - `INDEX_COLUMNS`: Name, Typ, Status, Registries, Zuletzt synchronisiert, Aktionen.
  - `hasActiveFilters(f: { q: string; type: string; status: string; group: string }): boolean`.
  - `indexEmptyMessage(filtered: boolean): { title: string; hint: string | null }`. Filtered gives „Keine Treffer für diese Filter.“ with „Passen Sie die Suche an oder setzen Sie die Filter zurück.“; otherwise „Noch keine Pakete angelegt.“ with null.
  - `packageCountLabel(p: { from: number | null; to: number | null; total: number; last_page: number }): string`:
    - 0 → „0 Pakete“;
    - one page → „1 Paket“ or „{n} Pakete“;
    - otherwise „{from}–{to} von {total} Paketen“.
    - The mockup's „0 von 87“ needs the unfiltered total, which is not a prop.
  - `pageRangeLabel(from, to, total)` → „Zeige {from}–{to} von {total}“, for `Pagination`'s `rangeLabel`.
  - `pageToRepair(current: number, last: number, rows: number): number | null` returns `last` when `rows === 0 && current > last && last >= 1`.
  - `deletePackageDialog(name)`:
    - title „Paket wirklich löschen?“, subject = name;
    - description „Alle Versionen und Dateien dieses Pakets werden entfernt. Builds, die es aus einer Registry beziehen, erhalten danach einen 404.“;
    - warning „Das lässt sich nicht rückgängig machen.“;
    - confirmLabel „Löschen“, cancelLabel „Abbrechen“.
  - `syncedToast(name)` → „{name} synchronisiert“ and `syncFailedToast(name)` → „{name}: Sync fehlgeschlagen“.
- **`DeletePackageDialog.vue`:** props `open: boolean` and `target: { id: string; name: string } | null`; emits `update:open`. It runs `router.delete(route('admin.packages.destroy', id), { preserveScroll: true })` with `busy`, and closes on success. The host keeps `target` set while the dialog closes. Tasks 8 and 9 reuse it.

- [ ] Vitest for every function above, including `pageToRepair(4, 3, 0)` → 3, `pageToRepair(2, 3, 0)` → null and `packageCountLabel({from:26,to:50,total:87,last_page:4})` → „26–50 von 87 Paketen“. Fail, implement, pass.
- [ ] **Index**, per admin-5a1.html:
  - **Header:** `PageHeader` „Pakete“ with the primary link „Paket hinzufügen“ (Plus).
  - **Filters:** `FilterBar` with `SearchField` (placeholder „Name suchen…“, aria-label „Nach Name suchen“, 250 ms), „Alle Typen“, „Alle Status“ from `SYNC_STATUS_OPTIONS`, „Alle Registries“, „Zurücksetzen“ and the count. The filters keep the current sort.
  - **Table:** brix `DataTable` with a controlled `sort`; `useTableState` stays in `mode: 'server'`.
  - **Rows:**
    - mono link; „verwaist“ as a warning `Badge`;
    - `TypeBadge` and `SharedBadge`;
    - `StatusPill`, with `sync_error` visible below it for failed rows (small, danger role, wrapping);
    - `groups_count`, the relative time or `—`;
    - a trash icon button „Paket löschen“ that opens `DeletePackageDialog`.
  - **Empty state:** the empty row uses `indexEmptyMessage(hasActiveFilters(…))`.
  - **Pagination:** brix `Pagination` from the paginator props. `update:page` runs `router.get` with `mergeQuery({ page })` (page 1 drops the key), `preserveState`. On mount and after each response, `pageToRepair` → `router.get(…, { replace: true })`.
  - **Live hints:** `useOperatorChannel` updates the row and calls `toast.success(syncedToast)` or `toast.error(syncFailedToast)`.
- [ ] Gates. Commit `feat(admin): rebuild the package index on brix with pages and a delete dialog`.

### Task 6: Create form (V23 label, V24)

**Files:**
- Modify: `pages/admin/packages/packageForm.ts` + `packageForm.test.ts`, `Form.vue`, `Create.vue`

**Interfaces (Produces, `packageForm.ts`):**
- `effectiveSourceMode(sourceModes, type, value): string`: `value` if the type allows it, else the type's first mode, else `''`.
- `isGitMode` and `isMirrorMode` keep their signatures and now answer from `effectiveSourceMode`. This fixes Composer + mirror.
- `initialSourceMode(sourceModes, type): string`.
- `sourceModeHelp(modes: readonly string[]): string` joins only the offered modes' sentences:
  - publish: „Publish (Push) legt Versionen beim Upload an.“
  - git: „Git-Mirror spiegelt Tags aus einem Repository.“
  - mirror: „Mirror übernimmt Versionen aus einer anderen Registry.“
- `NAME_PLACEHOLDERS`: composer `vendor/paket`, npm `@scope/name`, python `projektname`, docker `meinapp`.
- `uploadCommand(type)`: `npm publish`, `docker push` or `twine upload`.
- `REGISTRIES_LABEL = 'Registries'` and `NO_REGISTRIES = 'Keine Registries vorhanden.'` (V23 extends to the empty text).
- Every probe sentence moves here unchanged.

- [ ] Vitest:
  - New: `isGitMode(m,'composer','mirror')` → false and `isMirrorMode(m,'composer','mirror')` → true.
  - New: `isGitMode(m,'composer','publish')` → true.
  - New: `initialSourceMode(m,'composer')` → `git`.
  - New: `sourceModeHelp(['git','mirror'])` is the mockup's two sentences.
  - Every existing case stays. Only the comment above the composer case changes, and the commit body says why.
  - Fail, implement, pass.
- [ ] **Create**: initial `source_mode: initialSourceMode(props.sourceModes, 'composer')`. The type change sets `initialSourceMode`, as today. The probe-first gate on submit and Enter is unchanged.
- [ ] **Form**, per admin-5a1.html:
  - **Fields in order:** Typ (`SearchSelect`), then Quelle, then the source fields.
  - **Quelle:** brix `SegmentedChoice` with `groupLabel` „Quelle“, only when the type has more than one mode. Help from `sourceModeHelp`, and the `source_mode` error under it.
  - **Git:** URL plus „Prüfen“; `Switch` „Privates Repository (Token nötig)“; the stored-token `Select`, with the `git_credential_id` error; „Token einfügen“, with the `repository_token` error.
  - **Mirror:** source plus „Name bei der Quelle“ plus „Prüfen“.
  - **Then:** the probe result `Callout` (success or danger, the `describeManifestOutcome` line, the mirror `warning`) or the „zuerst „Prüfen““ note; then Name; then „Registries“ as a `Checkbox` list.
  - **Publish:** Name directly after Quelle, then the publish note.
  - **Actions:** „Abbrechen“ and „Anlegen“ in Create.
  - All the field clearing and probe-reset rules of inventory §8.2–8.3 stay.
- [ ] Gates. Commit `fix(admin): offer only allowed package sources and show their errors`.

### Task 7: Package page, header and read tabs (V25–V29, V33 mirror resync)

**Files:**
- Create: `pages/admin/packages/partials/PackageRegistries.vue`
- Modify: `adminPackages.ts` (+ test), `Show.vue`
- Delete: `components/kontorfix/ReadmeContent.vue` (no other importer; brix `Prose` replaces it)

**Interfaces:**
- **Consumes:** `useUrlTab`, `formatBytes`, `formatDay`/`formatDayOrDash`, `StatusPill`, and `Freigaben` (Task 4) with unchanged props.
- **Produces, in `adminPackages.ts`:**
  - `type PackageTab = 'uebersicht' | 'installation' | 'registries' | 'freigaben' | 'quelle' | 'distributionen' | 'versionen' | 'aktivitaet' | 'verwaltung'`.
  - `packageTabs(o: { type: string; canEditSource: boolean; canManage: boolean; versions: number; dists: number }): { value: PackageTab; label: string }[]`:
    - order and labels as today;
    - „Distributionen ({n})“ for Python, otherwise „Versionen ({n})“;
    - Quelle only with `canEditSource`; Aktivität and Verwaltung only with `canManage`.
  - `statFigures(stats, withheld: boolean): { downloads: string; storage: string; versions: string }`. Withheld gives `—` for downloads and storage (V28). Downloads use `de-DE`; storage uses `formatBytes`.
  - `abandonedSentence(day)` → „Dieses Paket ist seit {formatDay(day)} als verwaist markiert.“
  - `elsewhereNote(n)` → „Zusätzlich in {n} Registry außerhalb Ihres Bereichs.“ or „… {n} Registries …“.
  - `SYNC_FAILED_TITLE = 'Sync fehlgeschlagen'`.
  - `INSTALL_SNIPPET_LABEL = 'Paket installieren'`.
  - Every other template string of these regions, moved unchanged.
- **Produces:** `PackageRegistries.vue`, props `groups: { id: string; name: string; slug: string; url_path: string }[]` and `sharedElsewhere: number`. Names link to `route('admin.groups.show', id)` (V27), with a mono `url_path` that wraps. Task 9 reuses it.

- [ ] Vitest for `packageTabs`:
  - a receiving viewer (`canManage` false) gets no Quelle, Aktivität or Verwaltung;
  - a Python package gets `distributionen`;
  - a publish package without a URL gets no Quelle.
  - Also `statFigures({downloads:0,…}, true).downloads` → `—` and `abandonedSentence('2026-11-03')` → „… seit 03.11.2026 …“.
  - Fail, implement, pass.
- [ ] **Header**, per admin-5a2.html:
  - mono `h1`, `TypeBadge`, `StatusPill` (live), `SharedBadge`, and the description;
  - the external repository link (lucide `ExternalLink`) and „Zuletzt synchronisiert“;
  - the mirror line, including the „gelöscht“ state in warning tone, „Ändern“ with its inline form, and the new outline „Jetzt synchronisieren“ (V33, managing viewers only). The button posts `admin.packages.resync` with `preserveScroll` and re-arms polling the way the Quelle tab's button does.
  - The sync error is a danger `Callout` titled `SYNC_FAILED_TITLE`. The stale notice is a warning `Callout` with `role="status"`.
  - `StatSummary` from `statFigures`, and the abandoned banner as a warning `Callout`.
  - Broadcast plus polling stay exactly as they are.
- [ ] **Tabs:** brix `Tabs` with `useUrlTab(() => packageTabs(…).map(t => t.value), 'uebersicht')`.
  - **Übersicht:** `Prose :heading-offset="2"` with `v-html` plus the image note, or the fallback.
  - **Installation:** `CodeSnippet :code="install" :label="INSTALL_SNIPPET_LABEL"`, or the no-registry sentence (V26).
  - **Registries:** `PackageRegistries`.
  - **Freigaben:** `Freigaben`.
  - **Versionen:** the `SearchSelect`, the count, and a card with the mono version, `released_at` through `formatDayOrDash`, the reference, „{n} Downloads · {size}“ (omitted when withheld) and the two dependency lists with „Keine“.
  - **Distributionen:** a brix `Table`. File names wrap. A new column „Hochgeladen“ shows `uploaded_at` through `formatDay` (V29), and sizes use `formatBytes`.
  - **Aktivität:** `ActivityTimeline compact` in a `Card`.
  - Quelle and Verwaltung keep their current markup until Task 8.
- [ ] Gates. Commit `feat(admin): rebuild the package page header and read tabs on brix`.

### Task 8: Package page writes, administration part and delete redirect (V32)

**Files:**
- Create: `pages/admin/packages/partials/PackageAdministration.vue`, `tests/Feature/Admin/PackageDestroyRedirectTest.php`
- Modify: `app/Http/Controllers/Admin/PackageController.php` (`destroy`), `adminPackages.ts` (+ test), `Show.vue`

**Interfaces:**
- **Produces, `PackageAdministration.vue`:**
  - Props: `package: { id: string; type: string; name: string; abandoned_at: string | null; replacement_package: string | null; abandonment_reason: string | null; shared: boolean }` and `canSharePackages: boolean`.
  - It renders the abandonment form, the share form (only with `canSharePackages`) and the danger zone.
  - The danger zone has the heading „Paket löschen“, the text „Entfernt alle Versionen und Dateien. Builds, die es beziehen, erhalten danach einen 404.“, and a danger button „Paket löschen …“ that opens `DeletePackageDialog`.
- **Produces, `adminPackages.ts`:**
  - `replacementPlaceholder(type)`: composer, npm and python as today, docker `registry.example.com/team/bild`.
  - `DANGER_ZONE`, the danger zone's strings.
  - The Quelle and Verwaltung strings, moved unchanged.
- **Backend:** `destroy` returns `redirect()->route('admin.packages.index')->with('success', 'Paket gelöscht.')` when the path of `url()->previous()` equals the path of `route('admin.packages.show', $package)`, and `back()` with the same flash otherwise.

- [ ] Pest `PackageDestroyRedirectTest`:
  - a delete from `/admin/packages/{id}?tab=verwaltung` (sent as Referer) → redirect to `/admin/packages` with the flash;
  - from `/admin/packages?page=2&type=npm` → redirect back to it;
  - a foreign package → 403, unchanged.
  - Fail, implement, pass. `PackageCrudTest` „deletes a package“ stays green.
- [ ] Vitest: `replacementPlaceholder('docker')`.
- [ ] **Quelle tab**, same rule and payload as today:
  - `FormField`/`Input`, `Switch`, stored-token `Select`, and „Token einfügen (leer = unverändert)“ with its state sentence;
  - „Speichern & neu synchronisieren“ for git, otherwise „Speichern“;
  - „Jetzt synchronisieren“ for git;
  - the muted publish note.
- [ ] **Verwaltung tab:** `PackageAdministration`, using brix `Switch`, `Input` and `Textarea`. The share error stays under its switch.
- [ ] Gates with PHP. Commit `feat(admin): rebuild the package page forms and allow deleting a package there`.

### Task 9: Docker repository, tags, access and administration (V25–V27, V29, V32, V33 scans)

**Files:**
- Create: `resources/js/composables/useScanAwait.ts` + test
- Modify: `adminPackages.ts` (+ test), `DockerTags.vue`

**Interfaces:**
- **Consumes:** `useUrlTab`, `formatBytes`, `PackageRegistries`, `PackageAdministration`, `ScanFindings` and `dockerSetup.ts`.
- **Produces, `adminPackages.ts`:**
  - `type DockerTab = 'tags' | 'zugang' | 'registries' | 'aufbewahrung' | 'aktivitaet' | 'verwaltung'`.
  - `dockerTabs(tagCount): { value: DockerTab; label: string }[]`, with „Tags ({n})“ and „Aufbewahrung“ (V29).
  - `abbreviateDigest(d: string | null): string`, moved unchanged.
  - `SHARED_SIZE = '— geteilt'`.
  - `scanButtonLabel(queueing: boolean)`: „Wird eingereiht …“ or „Jetzt prüfen“.
  - `SCAN_AWAITING = 'Wird geprüft … Ergebnis erscheint automatisch.'`.
  - `SCAN_GAVE_UP = 'Ergebnis erscheint nach dem Neuladen.'`.
  - `DOCKER_SNIPPET_LABEL = 'Docker einrichten'`.
- **Produces, `useScanAwait.ts`:**
  - Constants: `SCAN_POLL_DELAYS_MS` = 2000, 3000, 5000, 8000, 13000, 21000, then 30000 until the sum reaches `SCAN_POLL_BUDGET_MS = 600_000` (the scanner's default timeout).
  - `scanFingerprint(card: ScanCard | null): string` covers `status`, `scanned_at`, `error`, `counts`, `stale` and `blocked`.
  - `scanSettled(baseline, current): boolean` is true when `current` is non-null, not `pending`, and has a fingerprint different from the baseline's.
  - `createScanAwait(o: { reload: () => Promise<void>; read: (manifestId: string) => ScanCard | null; delays?: readonly number[] }): { start(manifestId: string, baseline: ScanCard | null): void; state(manifestId: string): 'idle' | 'awaiting' | 'gave_up'; stop(): void }`.
    - One timer serves every awaited manifest.
    - After each reload it drops the settled ones and stops when none is left.
    - When the budget runs out, the rest become `gave_up`.

- [ ] Vitest (fake timers):
  - a card that goes `ok` → `ok` with a new `scanned_at` settles; this is the rescan without `pending`;
  - `null` → `pending` → `ok` settles only at `ok`;
  - an unchanged card reaches `gave_up` after the budget;
  - two manifests settle independently;
  - `stop()` clears the timer;
  - `dockerTabs(12)[0].label` → „Tags (12)“.
  - Fail, implement, pass.
- [ ] **Header:** mono `h1`, `TypeBadge`, `SharedBadge`, description, abandoned banner. Tabs via `useUrlTab(…, 'tags')`.
- [ ] **Tags tab:**
  - `StatSummary`: Belegt, Davon geteilt, Tags.
  - brix `Table`: Tag, Digest, Plattform, Größe (right-aligned, `SHARED_SIZE`), Gepusht.
  - Schwachstellen only with `scan_enabled`: the cell wraps and holds `ScanFindings` (inner table `container-class="w-0 min-w-full"`). While awaiting it shows `SCAN_AWAITING` with `role="status"`, and after giving up `SCAN_GAVE_UP`.
  - „Jetzt prüfen“ posts `{ digest }` with `preserveScroll`. Only `onSuccess` calls `start(manifest_id, current card)`.
  - `reload` = `router.reload({ only: ['scans'] })`, wrapped in a promise. `stop()` runs on unmount.
  - The empty row stays.
- [ ] **Other tabs:**
  - **Zugang:** `CodeSnippet :code="dockerSetupSnippet(…)" :label="DOCKER_SNIPPET_LABEL"` (V26), the operator domain note, or the no-registry message.
  - **Registries:** `PackageRegistries`.
  - **Aktivität:** `ActivityTimeline` in a `Card`.
  - **Verwaltung:** `PackageAdministration` (V32).
  - **Aufbewahrung:** stays as is until Task 10, under its new tab value.
- [ ] Gates. Commit `feat(admin): rebuild the Docker repository page and show scan results without reloading`.

### Task 10: Docker retention tab (V29 word, V31)

**Files:**
- Create: `pages/admin/packages/dockerRetention.ts` + test
- Modify: `DockerTags.vue` (the Aufbewahrung tab only)

**Interfaces:**
- **Consumes:** `RetentionRulesEditor` and `hasRequiredRule` (Task 3), `useRetentionPreview` (unchanged), `NO_SPACE_FREED_YET` and `RULES_REQUIRED`.
- **Produces, `dockerRetention.ts`:**
  - `tierLabel(tier: 'inline' | 'package' | 'instance'): string` with today's three texts.
  - `NO_POLICY_RESOLVED`, `INSTANCE_DEFAULT_OPTION`, `INLINE_RULES_NOTE`, `inlineToggleLabel(open: boolean, hasInline: boolean)`, `PREVIEW_TITLE = 'Vorschau (ungespeichert)'` and the two failure texts, all unchanged.
  - `tagCount(n)` → „1 Tag“ or „{n} Tags“.
  - `dryRunLine(removed, kept)`: „{tagCount(removed)} würden entfernt, {kept} bleiben.“, with „würde“ for 1 removed and „bleibt“ for 1 kept. It sits under the label „Nächster Lauf“.
  - `applyDialog(name, removed)`:
    - title „Aufbewahrung auf „{name}“ anwenden?“;
    - description „{tagCount} werden entfernt. Beim Anwenden wird neu ausgewertet.“ („wird“ for 1);
    - warning `NO_SPACE_FREED_YET`;
    - confirmLabel „Anwenden“.
  - `removeInlineDialog(name)`:
    - title „Eigene Regeln entfernen?“, subject = name;
    - description „Danach gilt wieder die zugewiesene Richtlinie oder die Instanz-Vorgabe.“;
    - confirmLabel „Entfernen“.
  - `decisionBadge(keep: boolean): { label: 'bleibt' | 'wird entfernt'; tone: 'success' | 'danger' }`.

- [ ] Vitest: every function, including the singular forms: `dryRunLine(1, 1)` → „1 Tag würde entfernt, 1 bleibt.“ and `applyDialog('acme/webapp', 4).description` → „4 Tags werden entfernt. Beim Anwenden wird neu ausgewertet.“ Fail, implement, pass.
- [ ] **Tab**, per admin-5a2.html:
  - **Policy card:** the resolved policy card or `NO_POLICY_RESOLVED`.
  - **Assignment** (`can_assign` only): policy `Select` plus „Zuweisen“.
  - **Own rules:** the toggle with `INLINE_RULES_NOTE`, then `RetentionRulesEditor compact id-prefix="inline"`. „Eigene Regeln speichern“ is disabled unless `hasRequiredRule`, with `RULES_REQUIRED` beside it. „Eigene Regeln entfernen …“ goes through `ConfirmDialog` with `removeInlineDialog`, then `PUT { retention_rules: null }`.
  - **Live preview:** a card visually apart from the saved dry run, with a dashed `border-primary` on the primary wash role (`bg-primary/10`) and no copper. It holds `PREVIEW_TITLE`, „läuft …“ while loading, the server `summary` lines and a `Table` with `decisionBadge`.
  - **Saved dry run:** `dryRunLine` and the same table, plus danger „Jetzt anwenden …“ (`can_assign`, disabled at 0). It opens `ConfirmDialog tone="danger"` from `applyDialog`, with `busy`.
  - The „Begründung“ cells wrap.
- [ ] Gates. Commit `feat(admin): rebuild the Docker retention tab on the shared rules editor`.
