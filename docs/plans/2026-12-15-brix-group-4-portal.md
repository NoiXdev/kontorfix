# brix group 4: customer portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the seven customer-portal pages and the parts they share on brix from the approved mockups. Add the owner-approved improvements V10–V19.

**Architecture:**
- **Pages.** They keep their Inertia names and props. New German copy and the decisions behind V12, V14–V18 go into tested `.ts` modules next to the pages, so no German sentence lives only in a template.
- **Portal area bar.** One small set of parts (area tabs, org switcher, operator banner) serves both shells. It replaces `PortalHeader.vue`.
- **Toasts.** One toast host per shell shows `flash.success` on portal pages.
- **Shared parts.** The parts the admin console also uses (`RegistrySetup`, `ScanFindings`, `TypeBadge`, `SharedBadge`) are rebuilt in place, so the console gets them too.
- **Left for later groups.** The old `DataTable.vue` and `ReadmeContent.vue` stay for the admin pages until their own groups. The portal moves to brix `DataTable` and `Prose` directly.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- layout and content: EmptyState, Card, Badge, Callout, Tabs, Prose, DescriptionList, Disclosure, Table;
- tables: DataTable, FilterBar or SearchField;
- forms: Select, SearchSelect, FormField, Input, Button;
- copying: CodeSnippet, CopyButton, CopyField;
- dialogs and toasts: ConfirmDialog, ToastHost, `useToasts`.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 4, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-4-portal/inventory.md`. It holds the behaviour that must stay. Section 10 is the contract checklist and section 11 lists the proposals.
**Approved mockups:** `.superpowers/brainstorm/75575-1797321582/content/portal-a.html` and `portal-b.html`. The decisions (V10–V19) are in `.superpowers/sdd/group-4-portal/decisions.md`.

## Global Constraints

- **Contract.** The Inertia page names, the props, the route names, the flash keys (`success`, `plainTextToken`) and the form fields (`name`, `ability`, `group_id`, and now `expires_at`) stay. A changed test says why in its commit body.
- **Copy.**
  - Every sentence in the `.ts` copy modules stays unchanged, because they are tested.
  - New copy is the mockup's, placed in a `.ts` module with a test.
  - German, addressing the user with „Sie“.
  - No sentence may live only in a template, except the short template strings listed in inventory §10.11.
- **Colours.** Theme role classes only. Raw palette, hex and the `copper`/`verdigris` brand utilities go from every file a task touches. Light-mode text must reach at least 4.5:1. Severity and type tones map onto brix `Badge` `tone` or `hue`.
- **lib modules.** `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`.
- **brix gaps.** No `node_modules` patches. A brix gap becomes a small kontorfix part plus a note in the task report.
- **Shared parts.** A part also used by admin pages must keep working there with its existing props. In particular `RegistrySetup` with `audience="operator"` in `admin/groups/Show.vue`, and `TypeBadge` and `SharedBadge` in the admin package pages.
- **Gates**, in order:
  - `ddev exec npm run test`;
  - `ddev exec npm run types`;
  - `ddev exec npm run lint:check`;
  - `ddev exec npm run check:props`;
  - `ddev exec npm run build`.
  - When PHP changed, also run `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse` and the touched Pest files. Pest runs serially, because `--parallel` has a known git-clone race in the webhook tests. Vitest runs only inside DDEV.
- **Commits.**
  - Conventional Commits, one commit per task, on branch `feat/brix-portal`.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Body lines are at most 100 characters.
  - Stage files explicitly.

## Review Focus

1. **Token mint round trip.** A freshly minted token reaches the snippets through the `<token>` placeholder on the Registry Einrichtung tab, the Registry Zugriffstokens callout and the Setup page. With `expires_at` chosen, it is stored, and „Nie“ sends no `expires_at`. The `password.confirm` redirect still brings the user back to a working form.
2. **Access matrix in the UI.**
   - An operator viewing a customer portal sees the banner in the console shell and no mint form.
   - A plain member sees „Recht: Lesen“ and no picker.
   - An admin or maintainer gets „Veröffentlichen“.
   - The area tabs and org switcher show in both shells, and the switcher only when there is more than one option.
3. **Lapsed states.**
   - A fully lapsed package and a partly lapsed one each keep their note row directly under their own row, also when sorted or filtered.
   - A lapsed entry stays linked.
   - The package page shows the red box and no command.
   - A registry card shows „{n} abgelaufen“.
4. **Shared parts in the console.** `admin/groups/Show.vue` (`RegistrySetup` operator audience, Docker note naming „Registry → Domains“) and `admin/packages/DockerTags.vue` (`ScanFindings`) still render and behave as before.
5. **Toasts.** A toast shows once per flash, on portal pages in both shells, and never doubles on admin pages that still mount `FlashToast`.

---

### Task 1: Copy modules, safety net and the V13 redirect

**Files:**
- Create: `resources/js/lib/dates.ts` + `dates.test.ts`, `resources/js/pages/portal/portalTokens.ts` + `portalTokens.test.ts`
- Modify: `resources/js/pages/admin/groups/packageAssignment.ts` (`formatDay` re-exported from `lib/dates.ts`, callers unchanged), `resources/js/pages/portal/portalPackages.ts` (+ test), `app/Http/Controllers/Portal/PackageController.php` (`home`)
- Test: `tests/Feature/PortalContextTest.php` (or a new `PortalHomePivotTest.php`), `tests/Feature/PortalTokenTest.php`

**Interfaces (Produces):**
- **`lib/dates.ts`:**
  - `formatDay(day: string): string`, moved unchanged from `packageAssignment.ts`.
  - `formatDayOrDash(day: string | null): string`, which returns `—` for null.
- **`portalTokens.ts`:**
  - `TOKEN_EXPIRY_CHOICES: readonly { value: 'never' | '30' | '90' | '365'; label: string }[]`, with the labels „Nie“, „30 Tage“, „90 Tage“, „365 Tage“.
  - `expiresAtFor(choice, today: Date): string | null`: null for `never`, otherwise `YYYY-MM-DD` of today plus N days.
  - `abilityChoices(mayPublish: boolean): { value: 'read' | 'publish'; label: string }[]`.
  - `fixedAbilityNote(mayPublish: boolean): string | null`, which returns „Recht: Lesen“ when only read is possible, else null.
  - `revokeDialog(name: string): { title: string; subject: string; description: string }`. The title is `revokeConfirmation()`'s „Token wirklich widerrufen?“ (import it, don't copy it), the subject is `name`, and the description is „Er funktioniert danach sofort nicht mehr. Builds, die ihn nutzen, schlagen fehl.“
  - `REGISTRY_TABS = ['einrichtung', 'pakete', 'tokens'] as const`.
  - `registryTabFromQuery(search: string): RegistryTab`, which defaults to `einrichtung` for anything unknown.
  - `registryTabQuery(tab): string`, which returns `''` for the default tab and `?tab=…` otherwise.
- **`portalPackages.ts`:** `lapsedBadge(served: number, assigned: number): string | null`. It returns „{n} abgelaufen“ for n = assigned − served > 0, and null otherwise.

- [ ] Write the vitest cases: every function above, including the boundaries of `expiresAtFor` across a month end and `registryTabFromQuery('?tab=foo')` → `einrichtung`. Watch them fail. Implement. Watch them pass.
- [ ] Pest, V13. A user with no home organization but one pivot membership whose org has the portal on: `GET /portal` redirects to `/c/{slug}`. With two such orgs, it picks the first by name, the order `portal.switchable` uses. With pivot memberships only in orgs whose portal is off, it renders `portal/PortalDisabled` with the first by name. With no memberships at all, it still renders `portal/NoOrganization`. The OrgScope branch is untouched. Implement in `home()` and update its comment.
- [ ] Pest: a portal mint with `expires_at` (a date 30 days out) stores it on the token. A mint without it stores null. These probably exist already; if so, cite them in the report and don't duplicate them.
- [ ] Gates with PHP. Commit `feat(portal): add the copy modules and route pivot-only accounts to their portal`.

### Task 2: Portal area bar and toasts in both shells (V10, V11)

**Files:**
- Create: `resources/js/components/kontorfix/PortalAreaTabs.vue`, `PortalOrgSwitcher.vue`, `PortalBar.vue` (tabs + switcher + operator banner, for the console shell), `PortalToasts.vue` (brix `ToastHost` + a watcher feeding `flash.success` via `useToasts`)
- Modify: `resources/js/components/kontorfix/CustomerHeader.vue` (use the two shared parts instead of its own tab and switcher markup), `resources/js/layouts/app/CustomerShell.vue` (drop the unreachable operator `Callout`; mount `PortalToasts`), `resources/js/layouts/app/ConsoleShell.vue` (render `PortalBar` above the page slot and mount `PortalToasts`, both only when the shared `portal` prop is non-null), the five portal pages (remove the `PortalHeader` import and usage, nothing else)
- Delete: `resources/js/components/kontorfix/PortalHeader.vue` (keep `portalHeader.ts` and its tests; the new parts use them)
- Test: `customerNav.test.ts`, `portalHeader.test.ts`, `layouts/app/ConsoleShell.test.ts` (source-level, as today)

**Interfaces (Consumes):** `portalAreaLinks` and the switcher helpers from `components/kontorfix/portalHeader.ts`, `operatorBannerNote(name)`, and the shared `portal` prop (inventory §0.3).

- [ ] Area tabs: brix `Tabs kind="links"` with `aria-label="Portalbereiche"` and `aria-current="page"`, following the prefix rule. Org switcher: brix `SearchSelect` with `aria-label="Organisation wechseln"`, only when there is more than one option, with the current org prepended and disabled for an operator. Switching visits the target's landing page. Check these behaviours against `PortalHeader.vue` before deleting it.
- [ ] `PortalBar` in the console shell, per portal-a.html's console frame:
  - the operator banner (`Callout`, info tone) when `portal.viewing_as_operator`;
  - then one row with the tabs on the left and the switcher on the right, with a bottom border.
- [ ] `PortalToasts`: shows `flash.success` once per Inertia visit that carries it. A second visit with the same text shows again. It mounts only where `portal` is non-null, so admin pages that mount `FlashToast` never double.
- [ ] Extend `ConsoleShell.test.ts` the way it tests today, to check that the bar and the toasts are conditional on `portal`. Gates. Commit `feat(portal): share the portal area bar between both shells and show flash toasts`.

### Task 3: Small pages, registry cards and the badges (V12)

**Files:**
- Modify:
  - `resources/js/pages/portal/NoOrganization.vue` and `PortalDisabled.vue` (brix `EmptyState`, `size="page"`, title „Portal“ as the h1, the existing sentence);
  - `Registries.vue` (cards per portal-a.html: the whole card is a link with a focus ring, a mono URL, the count sentence and, when `lapsedBadge` is non-null, a `Badge` with warning tone; empty → `EmptyState` „Noch keine Registries verfügbar.“);
  - `components/kontorfix/SharedBadge.vue` (brix `Badge`, verdigris hue, same props and title);
  - `components/kontorfix/TypeBadge.vue` (brix `Badge` hues: composer copper/primary, npm verdigris, python info/sky, docker neutral, same props).
- Test: `portalPackages.test.ts` (covered in Task 1). Check the admin package pages still compile (types gate).

- [ ] Rebuild the pages per portal-a.html. Theme roles only. Gates. Commit `feat(portal): rebuild the simple portal pages and the badges on brix`.

### Task 4: Packages page and setup band

**Files:**
- Modify: `resources/js/pages/portal/Packages.vue`, `resources/js/components/kontorfix/PortalSetupBand.vue`
- Test: `portalSetupBand.test.ts` and `portalPackages.test.ts` stay green. Add cases only if a decision moves out of the template.

- [ ] **Band**, per portal-a.html:
  - **Open:** `h2` „Zugang einrichten“ after the page `h1`, then the lead. The registry picker is a brix `SearchSelect` with more than one registry, and the mono name otherwise. Then the URL, three numbered steps (display only), the state note, and the primary `Button` „Einrichtung öffnen“ as an Inertia link.
  - **Collapsed:** one line with a link.
  - **Absent:** when there are no registries.
  - Verdigris left accent through a theme role. Keep `selectedId` and its fallback.
- [ ] **Table**: brix `DataTable` with a controlled `sort`. `useTableState` (prefix `pkg`) stays the logic layer, URL mirror included. Search „Name suchen…“, the type filter „Alle Typen“, the count, „Zurücksetzen“, the filtered-empty and empty messages.
  - Each row: badges, the „Organisationsweite Quelle“ text, the per-registry links with the lapsed marker and the licence note.
  - The note rows (full lapse in danger tone, partial lapse in warning tone) sit directly under their package, with the separator rule. If brix `DataTable` cannot draw a full-width row after a row, use its row slot or the `Table` family, and say which in the report.
- [ ] Gates. Commit `feat(portal): rebuild the packages page and the setup band on brix`.

### Task 5: RegistrySetup on brix (V15, V16, copy blocks)

**Files:**
- Modify: `resources/js/components/kontorfix/RegistrySetup.vue`, and `registrySetup.ts` / `dockerSetup.ts` only if a decision moves out of the template
- Test: `registrySetup.test.ts`, `dockerSetup.test.ts`. Pest `RegistrySetupTest.php`, `PortalSetupTest.php` and `SetupSnippetBuilderTest` stay green.

- [ ] **Token chooser:** brix `Select` with groups. The default is „Platzhalter (<token>)“. Group „In dieser Sitzung erstellt (einsatzbereit)“, then group „Vorhandene Tokens (Wert verborgen)“ with disabled items. If disabled items are not supported, show them as plain text under the select and note it. Then „Token erstellen“ (only if `mayMint`), the help sentence (only if `mayMint`) and the scope note in a warning tone.
- [ ] **Create form:**
  - `Name` (`ci-token`).
  - The ability picker only when `abilityChoices(mayPublish).length > 1`. Otherwise the `fixedAbilityNote` text (V15).
  - „Läuft ab“ select from `TOKEN_EXPIRY_CHOICES`, defaulting to „Nie“; on submit, `expires_at: expiresAtFor(choice, new Date())`, omitted when null (V16).
  - „Erstellen & einsetzen“.
  - Server errors under their fields through `FormField`.
  - Keep `awaitingToken`, `sessionTokens` and the `<token>` substitution exactly as they are.
- [ ] **Steps:** each is a brix `CodeSnippet` with its title, which has its own copy button and failure announcement, replacing `copiedKey`. Keep the Docker block per registry, the „(Sammlung)“ label, the audience-specific Docker note, `noEcosystemMessage`, and no twine step org-wide.
- [ ] Open `admin/groups/Show.vue` in the review package to confirm the operator audience still gets the publish option and the „Registry → Domains“ note. Gates. Commit `feat(portal): rebuild the registry setup on brix with token expiry`.

### Task 6: Registry page (V14, V18)

**Files:**
- Modify: `resources/js/pages/portal/Registry.vue`
- Test: `portalInstall.test.ts`, `portalTokens.test.ts` stay green

- [ ] **Header:** `h1` with the name and the mono URL.
- [ ] **Tabs:** brix `Tabs` (`kind="tabs"`), controlled. The initial value comes from `registryTabFromQuery(window.location.search)`. A change writes `registryTabQuery` with `history.replaceState`, with no Inertia visit; the server ignores `tab`. The tab survives the mint redirect.
- [ ] **Tab „Einrichtung“:** `RegistrySetup` as today.
- [ ] **Tab „Pakete“:** brix `DataTable`, `useTableState` prefix `pkg`, all instance types in the filter, and the columns as today.
  - The Installation cell uses `installCell`: abbreviated mono text plus a brix `CopyButton` that copies the full command.
  - A lapsed row shows the sentence and no button.
  - When there is no command, the cell is empty.
- [ ] **Tab „Zugriffstokens“:**
  - **Callout:** success tone, „Neuer Token erstellt“, with a brix `CopyField` holding the plain token, the once-only sentence and „Schließen“; it re-arms on a new token.
  - **Mint form:** only if `may_mint_tokens`. It reuses the V15 and V16 choices from `portalTokens.ts`.
  - **Table:** brix `DataTable` with prefix `tok`; Name, Recht, Zuletzt genutzt („nie“, sorted by ISO) and Aktionen.
  - **Revoke:** an icon button `aria-label="Token widerrufen"` opens brix `ConfirmDialog` with danger tone, filled from `revokeDialog(name)`. Confirm runs `router.delete(…, preserveScroll)`.
- [ ] Gates. Commit `feat(portal): rebuild the registry page on brix`.

### Task 7: Package page and scan findings (V17)

**Files:**
- Modify: `resources/js/pages/portal/Package.vue`, `resources/js/components/kontorfix/ScanFindings.vue`, `resources/js/lib/severity.ts` (+ test: return a brix `Badge` tone or hue instead of classes, critical → danger, high → orange hue, medium → warning, low → info, unknown → neutral; keep the labels and the order)
- Test: `severity.test.ts`, `portalInstall.test.ts`, `portalRetention.test.ts`

- [ ] **Order and content**, per portal-b.html and inventory §6:
  - **Header:** mono `h1`, `TypeBadge`, description, „In Registry …“.
  - **Abandoned notice:** `Callout` in warning tone with the replacement and the reason. `abandoned_at` goes through `formatDay` (V17).
  - **„Übersicht“:** brix `Prose` with `headingOffset` holding the sanitised README via `v-html`, plus the „Bilder aus fremden READMEs werden nicht geladen.“ note. Without a README, the fallback sentence.
  - **Install section** (heading by type): the prerequisite line plus the setup link to the registry's `?tab=einrichtung`, and a brix `CodeSnippet` titled „Image beziehen“ or „Paket installieren“. When lapsed, a danger `Callout` instead. When in force with no command, nothing.
  - **Versions section** (heading by type), keeping the `v-if` chain's semantics exactly:
    - Docker: tag table (brix `Table`), server order, digest, „Aktualisiert“.
    - Scan card: only if `scan_enabled`.
    - Retention card: read-only, in all its states, with `pushed_at` through `formatDay`.
    - Non-Docker: the version `Select`, the count, and a card with the version and `released_at` (through `formatDayOrDash`) plus two `DescriptionList`/list columns, with „Keine“.
  - Make „Schwachstellen“ and „Aufbewahrung“ `h3` (inventory proposal 8).
- [ ] **`ScanFindings`:**
  - count badges from `severity.ts`;
  - every state sentence of inventory §8.2, with „Noch nicht geprüft“ for null;
  - the toggle as brix `Disclosure`;
  - the findings `Table`;
  - „… und {n} weitere.“.
  - It must still work in `admin/packages/DockerTags.vue`.
- [ ] Gates. Commit `feat(portal): rebuild the package page and scan findings on brix`.

### Task 8: Setup page (V14, V19)

**Files:**
- Modify: `resources/js/pages/portal/Setup.vue`, and `RegistrySetup.vue` only to expose an `openCreate()` method or a `v-model:create-open` for V19
- Test: `portalSetup.test.ts` stays green

- [ ] **Header:** `h1` „Einrichtung“ plus `setupIntro()`.
- [ ] **RegistrySetup:** org-wide, with the scope warning.
- [ ] **Org tokens heading:** `h2` `orgTokensHeading()` with a small „Token erstellen“ button on the same row (only if `may_mint_tokens`). It opens the create form in the token box above and moves focus to its Name field (V19).
- [ ] **Token table:** brix `DataTable`, prefix `tok`, empty message `orgTokensEmptyMessage()`, revoke through `ConfirmDialog` and `revokeDialog(name)` (V14).
- [ ] Gates. Commit `feat(portal): rebuild the setup page on brix`.
