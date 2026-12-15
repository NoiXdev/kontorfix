# Redesign on brix

Status: draft, 2026-12-15

## Intent

kontorfix moves its whole interface from the vendored shadcn-vue components
(`resources/js/components/ui/`, on radix-vue) to the NoiXdev component library
brix (`@noix-dev/brix-vue`, `@noix-dev/brix-tokens`, `@noix-dev/brix-core`,
1.3.0 or later). Every page gets a mockup first and is then rebuilt from the
approved mockup, so the move is also the moment to improve each page, not only
to swap components.

Why: one component base across the NoiXdev tools, less UI code of our own to
maintain, and a brand ("Hanse bei Nacht", `docs/brand/`) that today lives only
in about 200 fixed colour classes and finally reaches every page in both modes.

## Goals

- A brix theme `kontorfix` that carries the brand in dark and light mode and
  passes the brix contrast check.
- Two shells: a sidebar shell for users with console access, a slim header
  shell for everyone else.
- Every page (the list under "Page groups") mocked up, approved, and rebuilt on
  brix.
- At the end: no `components/ui/`, no radix-vue, no fixed colour classes
  (`text-copper`, `bg-zinc-…`, hex in templates), no external font request.

## Non-goals

- No change to routes, controllers, Inertia page names or the props a
  controller sends, unless a page's approved mockup needs a prop that does not
  exist; then the backend change is part of that page's work and comes with a
  Pest test.
- No new features beyond what a mockup approves.
- No change to the registry protocols, the API or the E2E suite.
- No React, no second frontend.

## Anti-goals

The redesign has failed, even if every page looks right, when:

- a page loses behaviour it has today (a state, an action, a permission check
  in the UI, a polling or live update, a keyboard path) without that being an
  approved decision in its mockup;
- light mode is again an afterthought: every page is checked in both modes;
- kontorfix grows its own copies of things brix has, or patches brix
  components locally. A gap goes to brix as an issue (NoiXdev/noix-brix);
  kontorfix keeps a small own part only until brix ships it.

## Constraints

- Stack stays: Laravel 13, Inertia v3, Vue 3, TypeScript, Tailwind 4.
- UI language is German. brix ships a German label catalogue
  (`@noix-dev/brix-core` catalogues `de`); kontorfix sets the UI language to
  `de` once at app start (`createUiLanguage('de')`).
- Navigation goes through Inertia: `app.use(createLinkDoor({ component: Link,
  prop: 'href' }))`, so brix nav items, breadcrumbs, tabs and toasts produce
  Inertia visits.
- Quality gates stay green on every merge to `main`: Pest (91 test files assert
  Inertia pages and props), Vitest (27 files, several under `pages/` and
  `components/kontorfix/`), `npm run check:props`, ESLint, vue-tsc, Pint,
  PHPStan, the build.
- Fonts are self-hosted (the house rule). The Instrument Sans request to
  `fonts.bunny.net` in `resources/views/app.blade.php` goes away in group 1,
  and with it the `fonts.bunny.net` allowances in `style-src` and `font-src`
  in `app/Http/Middleware/SecurityHeaders.php` (with the matching test).
- Out of scope (builder's call): the API browser (`resources/js/api-docs.ts`,
  a vendored viewer) and the mail theme
  (`resources/views/vendor/mail/html/themes/kontorfix.css`). Both can follow
  the brand later as separate work.
- brix needs both `createUiLanguage('de')` (formatting) and the German label
  catalogue (`createUiLabels`); today's `appearance` value in localStorage is
  carried over to brix's appearance store so nobody's choice is lost.
- The brix theme file lives in kontorfix, not in brix.

## Approaches

Three ways were weighed:

- **A, migrate step by step on `main`:** swap the token layer first so the old
  components take the new theme, then the shells, then page groups by swapping
  components inside the existing page structure. Small, safe steps; page
  improvements limited to what fits the old structure.
- **B, one long branch:** convert all pages on a branch and merge once. Clean
  end state, but a branch that drifts for weeks and an unreviewable merge.
- **C, redesign each page from its mockup (chosen):** each page is written anew
  from an approved mockup, not converted line by line. Most room for real
  improvements. Costs more, and behaviour that lives only in today's page code
  can get lost.

The owner picked **C**. To keep C safe, the work still lands group by group on
`main` (as in A) and every page starts with a written behaviour inventory (see
"Per-page process"), which is the answer to C's main risk.

## Decisions taken

### Theme `kontorfix`

A file `resources/css/themes/kontorfix.css` scoped to
`[data-brix-theme='kontorfix']`, binding every role in brix-tokens'
`contract.json` in both modes, in the form of the shipped themes
(`@noix-dev/brix-tokens/themes/noix.css` is the model). The root element
carries `data-brix-theme="kontorfix"` and the `dark` class as today.

Dark ("Hanse bei Nacht", from `docs/brand/README.md`):

| Role | Value |
|------|-------|
| background | `#0D141F` (Seenacht) |
| card, popover, sidebar | `#151F2E` (Panel) |
| foreground | `#E9E4D9` (Kontorpapier) |
| primary | `#D07A45` (Backstein-Kupfer), hover rung `#E29260` |
| second accent (`brand-alt`) | `#7FB5A2` (Grünspan) |
| success / warning / destructive | `#6CBF8B` / `#D9A441` / `#D25B52` |

Light ("Papier im Kontor", from `docs/brand/kontorfix-brand.html`):

| Role | Value |
|------|-------|
| background | `#EFEAE0` |
| primary (buttons and text) | `#A85A2E` |
| second accent | `#4E8973` |

Everything else in light mode (card `#F8F5EF`, border `#D9D2C3`, the darker
status hues, the chart and series roles, the sidebar roles) is derived by the
builder and must pass the brix theme check (`themeCheck` in brix-tokens) for
both modes. Copper on paper is too weak for text, which is why light primary is
the deep rung; copper keeps its own rule from the brand: the one loud colour,
status colours separate from it.

Type: headings Bricolage Grotesque (`--font-heading`, already self-hosted via
fontsource), body the system stack (`--font-sans`), data and code JetBrains
Mono (package names, versions, domains, tokens, snippets).

Mode: light / dark / system stays a user choice, default system, through the
brix `AppearancePicker` on the appearance settings page; table density through
the same picker.

### Shells

Mockup approved 2026-12-15 (`.superpowers/brainstorm/…/shells.html`, kept
locally).

The shell is chosen by console access, as today's sidebar is (owner's decision,
2026-12-15): `auth.can.console` (`User::canAdministerConsole()`: super-admin,
or admin / maintainer of any organisation, customer organisations included)
gets the operator shell; everyone else gets the customer shell. "Operator"
below means a user with console access.

- **Operator shell** (users with console access):
  `FrameSidebar` with `NavSidebar`. Groups as today's `AppSidebar.vue`
  (Übersicht, Registry, Zugriff, Verwaltung, System, Portal), entries shown by
  the same role rules (for example Status and Webhooks only for super users).
  Brand mark and word mark at the top, `UserMenu` at the bottom. A top bar with
  `Breadcrumbs` and a search opened with ⌘K / Ctrl+K, built on `ResultWindow`
  (debounced `search` event). The active entry is drawn on a copper wash.
  Everything today's sidebar carries stays (builder's call, so the shell loses
  no behaviour): the `ScopeSwitcher` ("Alle Organisationen" / one organisation,
  POST to `admin.scope.set`) at the top under the mark; the footer links
  (API-Browser `/docs/api` and Horizon for super users, the project repository)
  in the sidebar foot or the `UserMenu`; the "Kontorfix vX" version line
  (brix `BuildStamp`); the collapse to an icon rail, as far as `NavSidebar`
  offers it.
- **Customer shell** (members without console access): no sidebar. A slim header: mark and
  word mark, the organisation switcher (only when the user has more than one
  organisation, as `offersSwitcher` decides today), user menu. Below it the
  portal areas as tabs (as links): today's three, Pakete, Registries and
  Einrichtung (`portalAreaLinks`). The mockup's "Tokens" tab and "Hilfe" link
  were filler and are not built. Active tab underlined in verdigris (brix
  `Tabs` underline with `--primary`, so this needs a scoped accent). brix has
  no header-only frame: the header is a small kontorfix part from brix pieces.
  Content centred and narrower than the operator shell. No ⌘K search.
- **A user with console access viewing a portal** keeps the operator shell and sees the portal
  tabs plus the existing notice that they are looking at a customer's portal.
- **Auth, setup wizard:** `FrameCentred` (or `FrameSplit` if the mockup of that
  group prefers it), outside both shells.

## Page groups

Each group is one or more PRs, in this order. The order puts small, visible
groups first so theme and shells meet real pages early.

1. **Foundation:** brix install, theme, token wiring, link door, language,
   fonts, appearance. No page rebuilt yet, but the whole app must already wear
   the theme (see "Coexistence").
2. **Shells:** both shells, the layouts in `resources/js/layouts/`.
3. **Auth and setup:** `auth/*` (7), `setup/Wizard`.
4. **Customer portal:** `portal/*` (7).
5. **Admin, registry:** `admin/packages/*`, `admin/groups/*`,
   `admin/upstreams/*`, `admin/domains`, `admin/retention/*`,
   `admin/oci/Sweeper`.
6. **Admin, access and administration:** `admin/tokens/*`,
   `admin/git-credentials/*`, `admin/mirror-sources/*`, `admin/webhooks/*`,
   `admin/organizations/*`, `admin/users/*`, `admin/robots`, `admin/oidc/*`,
   `admin/notification-recipients/*`.
7. **Admin, system:** `admin/system`, `admin/mail`, `admin/storage`,
   `admin/status`, `admin/activity`, `Dashboard`.
8. **Settings:** `settings/*` (7). Two-factor uses brix `QrCode`.
9. **Clean-up:** delete `components/ui/`, unused `components/kontorfix/` parts,
   radix-vue, the HSL token block and fixed brand colours in `app.css`; add a
   check to CI that fails on fixed colour classes in `resources/js`.

`Welcome.vue` goes with group 3 if it is still reachable, otherwise it is
deleted in group 9.

## Per-page process

For every page of a group:

1. **Behaviour inventory** (written into the group's PR description): the props
   it receives, every action (forms, buttons, links, deletes and their
   confirmations), states (empty, loading, error, disabled, read-only,
   permission-dependent parts), live parts (polling, Reverb channels, toasts),
   and the tests that cover it.
2. **Mockup** in the visual companion, both modes, with real-looking data,
   showing the inventory's states. Improvements are proposed here, each named.
3. **Owner approval** of the mockup. Nothing is built before it.
4. **Rebuild** from the mockup on brix. The Inertia page name and the props
   contract stay as they are (non-goal above); a test that changes says why in
   the PR.
5. **Check:** every inventory item is present or its removal was approved;
   gates green; the page looked at in light and dark and at phone width.

## Coexistence

Between group 1 and group 9 old and new pages live side by side. Group 1 points
the Tailwind colour names the old shadcn components use (`background`, `card`,
`primary`, `muted`, `border`, `sidebar-*`, …) at the brix roles, so unconverted
pages already wear the theme. brix role names largely match shadcn's; the
builder maps the ones that differ (for example shadcn's `sidebar-background`,
`destructive-foreground`) and drops the `hsl(var(--…))` wrapping, since brix
themes bind plain colours.

Group 1 also rebinds kontorfix's own brand utilities (`copper`, `copper-hi`,
`verdigris`, `paper`, `ink`, `panel`, used in 41 `.vue` files) from fixed hex
to theme roles (`copper` → primary, `verdigris` → the second accent, `ink` /
`panel` / `paper` → background / card / foreground), so unconverted pages do
not show dark-mode copper on light paper. Raw Tailwind palette colours
(`emerald`, `amber`, `neutral`, …) are left until each page's group rebuilds
it. Builder's call: light mode has to be usable from group 1 on, since the
default mode is "system".

## Custom parts

The 19 components in `components/kontorfix/` are each either replaced by a
brix family or kept as a kontorfix part built from brix pieces. Known
replacements: `FlashToast` → brix toasts, `DataTable` → `DataTable`,
`JsonViewer` → `JsonViewer`, `ReadmeContent` → `Prose`, `ActivityTimeline` →
`Timeline`, `CommandPalette` → `ResultWindow`, `StatusPill` / `TypeBadge` /
`SharedBadge` → `Badge` / `StatusDot`, `PortalHeader` → customer shell. Domain
parts such as `RegistrySetup`, `PackagePicker`, `RetentionRulesEditor`,
`ScanFindings` stay kontorfix parts, rebuilt from brix pieces with their group.

## Left to the builder

- Exact light-mode values beyond the table, until the theme check passes.
- How the coexistence mapping is written (a `@theme` block or brix-tokens'
  `wiring.css` plus a small alias block).
- Splitting a group into several PRs.
- Which brix gaps found along the way become brix issues; a gap never blocks a
  page longer than needed, a small kontorfix part bridges it.
