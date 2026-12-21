# Development & Operations

Technical documentation for Kontorfix. Stack details may be named here (the outward-facing
README stays deliberately technology-neutral).

## Architecture

- **Backend:** Laravel 13 (PHP 8.4+), served via FrankenPHP.
- **Frontend:** Inertia.js v3 + Vue 3 + TypeScript, Tailwind CSS 4, shadcn-vue.
- **Data:** PostgreSQL 17 (UUID v7 primary keys), Redis (cache + queue).
- **Operations:** Laravel Horizon (queue dashboard), Reverb (live updates over WebSockets),
  Scheduler (periodic re-sync + cleanup).
- **Registry protocols:** Composer v2 (`packages.json`, `p2/*.json`, dist download), npm
  (packument, tarball, publish), the PyPI "simple" index (PEP 503/691) plus twine upload,
  and the OCI Distribution Specification (`/v2/`) for Docker/OCI image push and pull. Plus
  a REST management API under `/api/v1` with auto-generated, interactive documentation at
  `/docs/api` (operator admins only).

Registry and webhook endpoints run deliberately **stateless** (outside the `web` middleware
group, without cookies/CSRF) and are secured solely by token or signature verification.

### Browser support floor

Tailwind CSS 4's engine generates CSS that depends on native cascade layers,
`color-mix()` and registered custom properties (`@property`), which sets a minimum
supported browser floor of **Safari 16.4+, Chrome 111+ and Firefox 128+**. The project
declares no `browserslist` entry and no Vite `build.target`, so nothing here contradicts
that floor — but it also isn't enforced or checked anywhere. This floor follows from the
CSS engine itself, not from a decision this project made; it applies as soon as
`tailwindcss` v4 is in the dependency tree, regardless of what any project-level config
says.

## Local environment (DDEV)

```bash
ddev start
ddev composer install
ddev exec npm install
ddev exec php artisan key:generate
ddev exec php artisan migrate --seed
ddev exec npm run dev
```

Useful commands (all via `ddev exec …`):

```bash
ddev exec vendor/bin/pest                 # Test suite
ddev exec vendor/bin/pint                 # Code style (Laravel Pint)
ddev exec vendor/bin/phpstan analyse      # Static analysis (Larastan, level 6)
ddev exec npm run lint                    # ESLint
ddev exec npm run build                   # Frontend build
```

### Test isolation

The suite gives every checkout its own Postgres database and its own temp directory,
both derived from the working directory (`tests/bootstrap.php`, `Tests\Support\TestDatabase`,
`Tests\Support\TestTempDir`). The database is created on first use, so a fresh clone or
git worktree needs no setup step.

This is load-bearing, not tidiness. `RefreshDatabase` runs `migrate:fresh` once per
process; when two checkouts shared the one `testing` database, two suites running at the
same time deadlocked each other's migration (`SQLSTATE[40P01]`), leaving a half-built
schema behind — every later test that touched a dropped table then failed with
`42P01 relation … does not exist`, in whichever files the migration happened to die.
The fixtures had the same problem in `/tmp`: the cleanups glob `kfx-fixture-*`, which
matched every checkout's repositories.

Two consequences worth knowing:

- Set `DB_DATABASE` in the environment to override the derived name — CI does this, so it
  runs against the database its service container provisions.
- Each worktree leaves a `testing_<slug>_<hash>` database behind. Drop the stale ones with
  `ddev exec psql -h db -U db -d postgres -c 'drop database <name>'` when a worktree goes
  away. Two suites started from the *same* directory still share a database; run them from
  separate checkouts, or give one an explicit `DB_DATABASE`.

## End-to-end registry tests

`tests/Feature/Registry/` and `tests/Feature/Oci/` prove the registry answers the requests
we believe a client makes. This suite proves that `composer`, `npm`, `pip` and `docker` —
the actual binaries — agree.

```bash
bin/e2e                # the default run: publish, install and refusal, per ecosystem
bin/e2e --upstream     # additionally the fallthrough to Packagist, npmjs and PyPI
bin/e2e --large-layer  # additionally builds, pushes and pulls a layer above 500 MiB —
                        # the acceptance gate for the OCI registry (spec §4): if PHP
                        # buffers a chunked PATCH body anywhere, this is what catches it
```

It builds the production image from `docker/Dockerfile` and runs it beside Postgres, Redis, a
`git daemon` serving the Composer fixture, and three client containers. The fixture world is
created by `database/seeders/E2eSeeder.php`, which prints its tokens as a single
`E2E_CONTEXT=` line; `bin/e2e` writes that to the git-ignored `tests/E2E/.context.json` and
deletes it on teardown.

It runs on the host PHP, not inside DDEV — the DDEV web container has no access to the Docker
socket. `php artisan test` never runs it: the suite has its own `phpunit.e2e.xml`.

A failing run prints the `app` and `worker` logs before tearing the stack down. That is a
requirement, not a convenience: a black-box run that fails without server logs tells you less
than the manual test it replaces.

In CI it is its own workflow (`.github/workflows/e2e.yml`), on `main` and on demand, with the
upstream part behind a dispatch input. CI builds the image itself with
`docker/build-push-action` (a GitHub Actions layer cache; `docker compose build` accepts no
`cache-from`/`cache-to` flags) and tags it `kontorfix-e2e:local`, then runs `bin/e2e` with
`E2E_SKIP_BUILD=1` so it reuses that image instead of rebuilding it. Locally, the default
stays "always build" — nobody has to set anything to get a correct run. If you want to try
the same path locally, build the image yourself first and pass the same flag:

```bash
docker buildx build --load -t kontorfix-e2e:local -f docker/Dockerfile .
E2E_SKIP_BUILD=1 bin/e2e
```

`bin/e2e` verifies the image actually exists before skipping the build; with `E2E_SKIP_BUILD=1`
and no matching image, it fails with a clear message rather than a confusing compose error.

**Not covered, and still manual:** custom domains at the host root, and anything that only
appears behind Traefik with real TLS.

## Documentation screenshots

The user documentation on docs.noix.dev shows the app with the fictional `DemoSeeder` world.
One command takes every screenshot again:

```bash
npx playwright install chromium         # once: the browser the run drives
npm run docs:screenshots                # all shots, into ../noix-docs/src/assets/kontorfix/
npm run docs:screenshots -- --out /tmp/shots --only dashboard,portal-packages
```

- `--out <dir>` sets the output folder (default: `../noix-docs/src/assets/kontorfix/`, the
  noix-docs checkout next to this one). Each shot becomes `<name>.png`, and the run prints one
  line per file.
- `--only <name,…>` takes just the named shots. An unknown name is an error.
- The shot list is `scripts/screenshots/shots.mjs`: a name, the role (`admin` or `customer`), a
  path, optional steps (`click`, `waitFor`, `scrollTo`) and an optional `crop` selector. Show
  pages have a fresh UUID on every seed, so their shots start at the index page and click the
  demo record's name. `/setup` and `/login` are shot signed out, the wizard before the seed.
- The three README images in `docs/screenshots/` are not part of the run. Refresh them by hand
  as top crops of fresh shots: `ffmpeg -i <shot>.png -vf crop=2560:<h>:0:0 <file>.png`, with
  `dashboard` and `package-sharing` (as `package.png`) at a height of 1600 and `portal-setup`
  at 1800. `sips -c` crops from the centre, so it cuts off the page header.

The run is on the host (Node and Playwright); every PHP and npm step goes through `ddev exec`.
It never writes `.env` and never touches the normal database:

- It creates its own database, `kontorfix_screens`, runs `migrate:fresh`, builds the assets
  (`npm run build`, the shared `public/build`) and seeds `DemoSeeder` there.
- It serves the app a second time inside the web container on port 8470, which
  `.ddev/config.screenshots.yaml` publishes on a host port. After that file first appears, run
  `ddev restart` once. The overrides (`DB_DATABASE`, `APP_URL`, …) are process environment,
  which dotenv never overwrites. The server is `php -S` with Laravel's router script on purpose:
  `php artisan serve` drops such variables and its child reloads `.env`.
- The shots are public, so every URL the app prints must name the demo world.
  - `APP_URL` is `https://pakete.<operator slug>.example`, taken from `DemoSeeder`'s operator
    organization. Registry addresses and setup snippets come from it, and so do the host
    allowlist and the URL root. That means the browser has to really visit that host.
  - Nothing resolves the name. Each browser context answers its own requests: it forwards them
    to the published port with the fictional `Host` and `X-Forwarded-Proto: https`, and follows
    same-origin redirects itself.
  - Requests to any other origin are aborted.
  - A shot fails if its page names `ddev.site`, a localhost URL or a `:84xx` port.
- The run's own setup must not show up as a product warning:
  - `TRUSTED_PROXIES` is just the web container's gateway, read at run time.
  - After the seed, the run stores SMTP settings on `smtp.nordlicht.example`, which cannot
    resolve, and no worker runs on the run's queue.
- The console layout scrolls its content column, not the document. A full-page shot grows the
  viewport until neither that column nor the sidebar's own scroll hides anything, so every
  shot shows the whole nav, and checks that the image is tall enough.
- Before `migrate:fresh` it asks the app's live connection which database it reached and stops
  unless it is `kontorfix_screens`. It blanks `DB_URL`, which would override `DB_DATABASE`. It refuses to start with a cached config (`bootstrap/cache/config.php`)
  or while `npm run dev` is running (`public/hot`).
- On success, failure and Ctrl-C it stops the server and drops the database. If a step fails,
  it prints the server log and saves the page as it was to the system temp folder.

## Directory layout (overview)

- `app/Http/Controllers/{Registry,Api/V1,Admin,Portal,Auth,Settings}` — endpoints per area.
- `app/Services/{Upstream,Registry,Storage,Health,...}` — business logic/services.
- `app/Http/Middleware` — incl. `AuthenticateRegistry`, `AuthenticateApiKey`, `EnsureOperator`,
  `EnsureUserRole`, `SecurityHeaders`, `RejectRobotWebSession`.
- `resources/js/pages` — Inertia/Vue pages (admin, portal, settings).
- `routes/{web,api,registry,webhooks,auth,settings,console,channels}.php` — routing.
- `docker/` — container entrypoint (roles app/worker/scheduler/reverb) + Compose.

## Listing tables: `DataTable` and `useTableState`

Every listing page (fifteen of them, across seventeen backing tables) uses the same pair of
building blocks instead of a hand-rolled `<table>`:

- **`resources/js/components/kontorfix/DataTable.vue`** — the shell. It owns the filter bar
  (search input, `filters` slot, active-filter count/reset), the `<table>`/`<thead>` and the
  sortable column headers, and the empty state (no rows at all vs. no rows matching the
  current filter). **Cells stay with the page.** `DataTable` renders its default slot with
  `:rows="state.visibleRows.value"` and the page supplies the `<tr>`/`<td>` markup for its own
  columns; the component never learns what a package or a token looks like.
- **`resources/js/composables/useTableState.ts`** — the state machine. It owns sort
  key/direction, search text, filter values, the filtered/sorted row list, and syncing all of
  that into the query string. A page calls `useTableState()` with its `columns`, `rows`,
  `searchKeys` and (for server-mode pages) `filters`, and passes the returned `state` plus a
  `columns` array into `DataTable`.

### `client` vs. `server` mode

Thirteen of the fifteen listings run in **`client` mode**: the controller ships the full
dataset in the Inertia response (these tables are small — organizations, users, groups,
domains, credentials, …), and `useTableState` filters/sorts it in the browser for free.

`admin/packages` and `admin/activity` run in **`server` mode**: both paginate, and sorting a
paginated table in the browser would only reorder the rows already on the current page —
which reads as a bug, not a limitation, to whoever is looking at it. In server mode
`useTableState` skips its own sort/filter and renders `options.rows()` as received; the sort
key change is written to the query string exactly as in client mode, `router.get` reloads the
page, and the controller does the ordering in SQL. See `useTableState`'s `visibleRows`
computed for the branch, and `app/Http/Controllers/Admin/PackageController.php` /
`Admin/ActivityController.php` for the SQL side.

### State lives in the query string

Sort key/direction, search text and filter values are all mirrored into the URL (`sort`,
`direction`, `q`, plus one query param per filter). A search edit debounces before it commits;
sort and filter changes commit immediately. That makes a filtered, sorted view shareable by
URL and makes it survive a reload — and in server mode, it is *how* the request is made in the
first place.

**A page hosting two tables needs distinct `prefix` values.** Without a `prefix`, every table
on the page reads and writes the same `sort`/`direction`/`q`/filter keys, so clicking a header
in one table silently reorders — or, worse, appears to do nothing to — the other. Two pages
have this: `admin/webhooks/Index.vue` (`prefix: 'in'` / `'out'` for inbound vs. outbound
webhooks) and `portal/Registry.vue` (`prefix: 'pkg'` / `'tok'` for packages vs. tokens). Any
future page with more than one `DataTable` needs the same treatment.

**Never rebuild the query from the control that changed** — merge into it. `mergeQuery()`
(`resources/js/lib/listingQuery.ts`) starts from `window.location.search`, overwrites only the
keys it is handed, drops the ones set to `undefined` or `''`, and always removes `page`.
`useTableState` and `admin/activity` both go through it. The alternative has already been a
bug here: the activity filter bar rebuilt the whole query from its own refs and had to read
`sort` back out of the URL by hand so that changing the log name would not silently reset the
order — a workaround that would have needed repeating for every parameter added afterwards,
and that would have dropped the page size the moment one existed. Dropping `page` is part of
the same contract: after a sort, filter or page-size change, page 4 does not hold the rows it
held before.

### Server-mode sort keys are whitelisted, never interpolated

`PackageController` and `ActivityController` each keep a private `SORTABLE` map from an
accepted query-string key to the real column/alias, and `orderBy()` is only ever called with
a value taken *out of that map* — never with the request value itself, and an unrecognised
key falls back to the existing default order instead of raising. This is not defensive
style; both controllers carry a comment recording why, next to `SORTABLE`:  a malformed
value on an unrelated, differently-typed filter (`group` / `subject_id` — a plain
query-string value compared against a Postgres `uuid` column) once raised
`SQLSTATE[22P02]`, and because nothing rendered the error, every subsequent request appended
a stack trace *with its bound parameters* to an unrotated log. The sort key sits on the same
untrusted, unthrottled request, so it gets the same whitelist-and-never-interpolate
treatment rather than a character-class validation that has already been shown to have gaps.

### The page size is whitelisted the same way, and the direction reported is the one applied

`ActivityController` also keeps `PAGE_SIZES = [25, 50, 100]`. `->paginate()` is only ever
called with a value out of that list — an unlisted `per_page` falls back to 50 rather than
raising, so a stale link still renders. Same reasoning as `SORTABLE`: the parameter arrives
on an unthrottled route, and `->paginate($raw)` would let a caller ask Postgres for 100000
rows and the presenter to build 100000 arrays. The check is `ctype_digit()` *before* the int
cast, because `(int) "25abc"` is a perfectly valid 25 and `?per_page[]=…` casts to 1. The
list is also sent to the page as `pageSizes`, so the selector cannot offer an option the
server would reject.

The payload reports `per_page` and `direction` **as applied, not as requested**. The
direction one is easy to get wrong: with no `sort` key the controller falls back to
`latest('id')` — newest first — while `$direction` still holds its raw `asc` default, so the
old payload had the timeline's direction toggle labelled "Älteste zuerst" over a
newest-first list. Any control that renders server state has this hazard; report what the
query actually did.

### A timeline cannot carry sortable column headers

`admin/activity` renders `ActivityTimeline`, not `DataTable`, so the per-column sort headers
went with the table. Only the direction came back, as an explicit toggle: entries are grouped
under day headings, and grouping by day only reads in chronological order — sorting the same
list by `log_name` would produce day headings in a random order, which is worse than no
sorting. `log_name` and `description` therefore have no UI any more (the log-name filter
above the list covers the first, and `subject_type · subject_label` on each entry covers the
second), even though both remain in `SORTABLE` and reachable by query string. This is a
deliberate narrowing, not an oversight — a listing that grows a timeline gives up
per-column sorting.

### The relative-date trap

Six timestamp columns (`last_used_at` on `settings/AccessTokens`, `settings/ApiKeys`,
`admin/tokens`, `admin/git-credentials`, `portal/Registry`; `last_received_at` on
`admin/webhooks`) display a humanised relative time from `diffForHumans()` — "vor 3 Tagen" —
because that is what belongs in a table cell. `Date.parse()` cannot read that string, so
`sortAs: 'date'` on the humanised value alone would silently degrade to an alphabetical
compare over prose fragments ("vor", "Minuten", "Tagen", …), producing an order that looks
plausible at a glance and is wrong. Each of those controllers therefore also sends a
sort-only ISO twin (`last_used_at_iso`, `last_received_at_iso`); the column definition keeps
`sortAs: 'date'` but points `sortValue` at the ISO field while the template still renders the
humanised one. Anyone adding a timestamp column should check which of the two shapes they
actually have before wiring up the column — a plain `row[key]` on a relative-time field is
the bug this pattern exists to avoid.

### Nulls sort last, in both directions

A column's `sortValue` (or the default `row[key]` lookup) must return `null` — not `''` — for
a missing value. `useTableState` special-cases `null` to sort after every real value
regardless of ascending/descending, so reversing the sort direction never surfaces a screen of
dashes at the top. Returning `''` instead defeats that: an empty string still compares as a
real value, so it moves to whichever end the current direction happens to sort empty strings
to, and flips there and back as the direction toggles.

### Known gaps

`useTableState` has unit coverage (`resources/js/composables/useTableState.test.ts` —
Vitest, run via `npm run test`), and that step now runs as its own `Tests (Vitest)` step in
the `quality` job of `.github/workflows/ci.yml`, alongside `Lint (eslint)`, `Format check
(Pint)`, `Static analysis (PHPStan)` and `Tests (Pest)` — it was added there specifically
because it is the only automated check on the sort/filter rules (nulls-last, the `_iso`
mapping, `prefix` isolation) and is not something the other gates would catch if it broke.
`DataTable.vue` itself still has no test coverage of its own. Manual in-browser verification
(client-mode sort, server-mode pagination + sort, the dual-`prefix` pages) was planned but
could not be carried out in this environment — the in-app browser tool cannot load the
application — so it still wants a pass in a real browser before this is treated as fully
verified end to end.

## Admin create and edit pages

Seven `/admin` sections — `users`, `oidc`, `webhooks` (both the outgoing and the incoming
kind), `packages`, `tokens`, `upstreams`, `git-credentials` — moved their create/edit UI out
of a `<DialogContent>` on the listing page and onto their own routed pages. Two sections,
`organizations` and `domains`, deliberately kept their dialogs: three fields each, and a full
page load to type two values and click back is worse than a dialog. Do not add an eighth
migrated section's worth of ceremony to a three-field form, and do not add a twelfth dialog
to a form with more than that — check the field count against the seven vs. two split above
before choosing.

### File layout and the `Form.vue` / `Create.vue` / `Edit.vue` split

Each migrated section's directory under `resources/js/pages/admin/<section>/` holds:

- **`Create.vue` / `Edit.vue`** — one per route, each a full `AppLayout` page with its own
  breadcrumbs and `<Head title>`. Each owns the Inertia `useForm()` call (seeded empty for
  create, seeded from the loaded record for edit), the submit handler
  (`form.post(...)`/`form.put(...)`, usually via `form.transform()` to reshape the client
  model into the request payload), and the Abbrechen/submit button row. `Edit.vue` additionally
  receives the record as a prop and reads it into the form's initial state.
- **`Form.vue`** — the shared field markup (labels, inputs, selects, switches, inline errors)
  used by both `Create.vue` and `Edit.vue`. It takes a `mode: 'create' | 'edit'` prop where
  behaviour genuinely differs (e.g. a group picker disabled once an upstream exists), plus
  whatever read-only option lists it renders (`groups`, `organizations`, `providers`, …). It
  does **not** own a `useForm()` — see the next section.
- **`<x>Form.ts`** — the section's shared TypeScript module: the form's data-shape interface,
  a typed `InjectionKey` for that shape, and any payload-building/transform helper both pages
  need identically (e.g. `upstreamForm.ts`'s `buildUpstreamPayload`, shared by both submits
  rather than duplicated).

### The form travels by `provide`/`inject`, never as a prop

`Create.vue`/`Edit.vue` call `provide(xFormKey, form)` right after constructing their
`useForm()`; `Form.vue` calls `inject(xFormKey)` and throws immediately if nothing was
provided ("`Form.vue` requires a form to be provided via `xFormKey` — see Create.vue /
Edit.vue."), rather than failing silently on `undefined`. This is deliberate, not
incidental: `Form.vue`'s `v-model="form.field"` bindings write into the form object, and a
plain prop would trip the repository's `vue/no-mutating-props` ESLint rule. Weakening that
rule to allow it was attempted twice on this codebase and reverted twice — an injected value
isn't a prop as far as that rule (or Vue) is concerned, so it sidesteps the conflict rather
than fighting it. Follow the existing `<x>Form.ts` pattern for a new section instead of
re-deriving this.

### `Form.vue` may own a side-effecting request — but only for a section-specific sub-resource

`admin/users`' `Form.vue` posts to `admin.users.organizations.store`/`.destroy` directly
(attaching/detaching an organisation membership) rather than queuing that as part of the
parent form's submit. That's correct there: memberships are a distinct sub-resource with
their own lifecycle, independent of whether the name/role edit on the same page is ever
saved. **This is the one exception, not a precedent.** No other migrated section's `Form.vue`
makes a request of its own — business logic belongs in the controller/`store()`/`update()`,
reached through the one `form.post()`/`form.put()` that `Create.vue`/`Edit.vue` own. Adding a
second inline request to a future `Form.vue` needs the same justification users has: a
genuinely separate sub-resource, not a shortcut around the parent form's submit.

### Shared row and option types belong in the section's `<x>Form.ts`

Declare `interface FooOption { id: string; name: string }`-shaped types once, in the
section's `<x>Form.ts`, and import them into `Index.vue`/`Create.vue`/`Edit.vue`/`Form.vue`
rather than re-declaring the same shape in each file. Several sections currently still
redeclare `OrganizationOption` (and `users` redeclares `Membership`) in three or four files
instead of importing one; TypeScript's structural typing makes the duplication harmless today,
but it is a drift risk the moment one copy gains or loses a field and the others don't. Treat
this as the standard to converge toward, not as evidence the duplication is fine.

### New routes go in the same middleware group as the `store` they feed

`routes/web.php` groups `/admin` routes by two middleware stacks. A new `create`/`edit` GET
route belongs in whichever group already holds that resource's `store`/`update` — it must
match, not merely resemble it:

- `['auth', 'super']` — `users`, `oidc`, `webhooks` (both outgoing and incoming).
- `['auth', 'operator']` — `packages`, `tokens`, `upstreams`, `git-credentials`.

**A new GET route inherits nothing else.** The middleware group gives you the coarse
auth/role gate, but a per-record authorisation check is a separate decision that has to be
made again for every new action, including a `GET` that merely renders a form. `edit()` on
`upstreams` and `git-credentials` both needed a `$this->assertAdministersOrg(...)` call added
that `index()` never needed (index only ever lists records already scoped to the caller's
organizations) and that `update()`/`destroy()` already had. Without it, any operator-console
admin — someone who passes the `operator` middleware for their own organization — could open
another organization's upstream or git-credential edit page directly by URL. `FormPagesTest.php`
carries the regression tests for this ("refuses the upstream edit page for an admin of a
different organization" and the git-credential equivalent).

**Testing note:** `User::factory()->operator()` is not what it sounds like for these tests.
That state's home organization has `is_operator: true`, which makes the resulting user an
effective super-admin (`User::isSuperAdmin()`) regardless of role, and a super-admin passes
every per-organization scoping check (`assertAdministersOrg`, `scopeGroupQuery`) — silently
defeating a test meant to prove that scoping. `FormPagesTest.php` uses `->operator()` only for
the `users`/`oidc`/`webhooks` cases (which sit behind `super` and are supposed to see
everything); the `upstreams`/`git-credentials` cross-organization-refusal cases construct a
plain `User::factory()->create(['role' => UserRole::Admin])` instead, so the fixture actually
exercises the scoping it claims to.

### `edit()` loads from the record, never from the listing's mapped row

The listing's `index()` maps each row into exactly the shape its table needs — which may omit
fields the edit form binds to (a token's `has_auth` boolean vs. its actual presence, a
package's redacted vs. raw URL, …). `edit()` re-queries and re-maps the single record instead
of assuming the browser already has an equivalent object in memory; the edit page is also
reachable directly (a bookmark, a shared link, back/forward), where no listing state exists
at all. `git-credentials`' `edit()` additionally illustrates the mirror image of this: fields
that must be *excluded* from the fresh load (the stored token itself, write-only from the UI)
stay excluded there exactly as they were in `index()`.

### A one-time secret reveal dictates the redirect target

`admin/tokens`' and `admin/incoming-webhooks`' `store()` actions mint a plaintext secret that
only their respective index page renders (via a `flash()` value read on that page alone).
Both used to `return back()`, which — once minting moved to its own `create` page — would
return the browser to `create`, where the reveal has nowhere to render and the plaintext is
gone for good since it's never stored. Both now `redirect()->route('admin.<x>.index')`
explicitly. **Four other places use the identical `back()`-plus-flash pattern and are safe
only because they still mint from an inline form on their own index page, not a separate
create route:** `settings/tokens`, `settings/api-keys`, `portal/tokens`, `admin/robots`. Giving
any of those a dedicated create page reproduces this exact defect — check the redirect target
before splitting the form out.

### Check props against their real consumers, tests included

A dialog on the old listing page could read an option list the table itself never touched; if
that prop doesn't reach the new page, the corresponding `<select>` just renders empty — no
error, nothing to notice in a diff. Two things fell out of checking this for every migrated
section:

- `users`' `index()` needed `organizations` **added**, not merely left in place, because the
  listing's own filter uses it too — it wasn't only the dialog's dependency.
- `packages`' `index()` still sends `sourceModes` even though `Index.vue` no longer reads it
  (the create form moved to its own page and that's the only consumer now) — because
  `NpmSourceModeTest` asserts on that prop directly against `GET /admin/packages`,
  independent of the Vue component. Removing it would pass every frontend check and break
  that unrelated, pre-existing test.

Neither of these is visible from `Index.vue` alone. Grep what a controller's `index()` sends,
then check every consumer — the page's `<script setup>` *and* the test suite — before
deciding a prop is dead.

### A leading `@vue-ignore` comment silently emits no runtime props at all

`@vue/compiler-sfc` skips resolving a type node whose **leading comments contain the
substring `@vue-ignore`**. When that comment sits at the front of the whole type node
`defineProps` resolves, the compiler discards everything — the inherited members *and* the
locally declared ones — and the component ends up with no runtime props whatsoever.

Position is the trigger. Whether the type is a named `interface`, a named `type` alias or
inlined into `defineProps<…>()` makes no difference. These three emit **zero** props:

```ts
/* @vue-ignore */                             // leads the declaration
interface Props extends ButtonHTMLAttributes { variant?: string }
defineProps<Props>();

type Props = /* @vue-ignore */ ButtonHTMLAttributes & { variant?: string };
defineProps<Props>();                         // leads the intersection

defineProps</* @vue-ignore */ ButtonHTMLAttributes & { variant?: string }>();
```

Anywhere but the front is fine — an `extends` member, or any intersection member after the
first:

```ts
interface Props extends /* @vue-ignore */ ButtonHTMLAttributes { variant?: string }
interface Props extends PrimitiveProps, /* @vue-ignore */ ButtonHTMLAttributes { … }
defineProps<{ variant?: string } & /* @vue-ignore */ ButtonHTMLAttributes>();
```

Each of the seven forms above was compiled through the harness below and behaves as stated.
An earlier revision of this section blamed the named interface and prescribed inlining;
that is wrong in both directions — inlining does not help when the comment leads, and a
named interface is safe when it does not.

This is not a style rule. It shipped twice in this codebase and both times the symptom was
severe and silent:

- `Button` lost `variant`, `size`, `class` and `as`. Every button rendered with cva's
  default styling, and `as` fell back to radix's own default element — a `<div
  type="submit">`, which looks and hovers like a button and submits nothing. No form in the
  application could be submitted.
- `Input` lost `modelValue`, so `useVModel` never saw a value. Bound inputs rendered blank
  and the value landed on the DOM as a meaningless `modelvalue="…"` attribute instead of
  `value` — which meant every edit page showed empty fields.

**No type check detects this.** `vue-tsc` resolves the type on a different code path from
the runtime compiler and reports the props as present and correctly typed, so a strict type
check passes clean. ESLint, Vite, Vitest and Pest never mount a component. The first
attempt at a fix patched only the `as` symptom in the template and concluded the class of
bug was handled; it was not.

Run `npm run check:props` after touching any component's props. It compiles every component
under `resources/js/components` — `ui/` and `kontorfix/` alike — and reports the runtime
props each one emits, exiting non-zero when a component declares props through a type
argument and emits none. A component that chooses its element or binds a model is also
worth one look in a real browser — check the rendered `tagName` and that a bound value
appears as `value`, not as a stray attribute.


### An SSR harness that renders nothing passes every negative assertion

The in-app browser cannot load this application, so escaping is verified by compiling a
component with `@vue/compiler-sfc` and rendering it through `@vue/server-renderer`. That
works, but it has one silent failure mode worth knowing before you write the next one.

The dialogs come from `@noix-dev/brix-vue`, which builds them on reka-ui. Its portal
(reka-ui's `Teleport` primitive, under `DialogPortal`) renders **nothing** under SSR unless
it is force-mounted: before mount it emits a comment node. A harness around any dialog
therefore produces an empty string, and every check of the form "the payload does not
appear as a live tag" passes — against no output at all. This happened while building
`ActivityDetailDialog`: zero occurrences of the payload, zero live `<img>`, all green,
nothing rendered. Force-mount the portal in the harness (or stub the portal and keep
everything else real), and remember that teleported content lands in the SSR context's
`teleports`, not in the main HTML string.

Two rules follow, and both have caught real mistakes here:

- **Assert presence before absence.** Check that the expected content *is* in the output
  first. A negative assertion alone cannot distinguish "safe" from "empty".
- **Scope every assertion to the element it is about.** `html.includes('emerald')` matched
  the timeline's marker dot as well as its badge, so stripping the badge colouring entirely
  left the check green. The same mistake in the detail dialog matched text that `JsonViewer`
  had rendered elsewhere on the page rather than the table under test.

Choosing the pattern is harder than it looks, and two attempts here were wrong.

A naive `/\sonerror=/` matches the *escaped* text `&lt;img src=x onerror=alert(1)&gt;` and
reports a handler that does not exist. The obvious repair, `/<[a-z][^>]*\sonerror\s*=/`,
is also wrong: it holds for escaped payload in **text content**, but false-positives when
the payload sits inside an **attribute value**. Escaped output contains no literal `>`, so
`[^>]*` runs straight past the attribute boundary and reaches the inert `onerror=` inside
the escaped string — which is how a correctly escaped `pypi:project-status-reason` meta tag
was reported as an injection.

Match something that cannot survive escaping at all — the tag name itself:

```
/<img\b/i          matches a live tag, never `&lt;img …&gt;`, in text or in an attribute
```

Pair it with the presence assertion: the escaped form appears, the live tag does not.

**SSR renders what a control shows, never what it does.** Event handlers are stripped from
the server render entirely, so a button wired to nothing produces byte-identical output to a
correctly wired one — the exact "renders perfectly, does nothing" failure this file already
records twice. The compiled *client* module is where the binding is visible: with a Vite dev
server in middleware mode, `server.transformRequest('/resources/js/pages/…/Index.vue')`
returns code containing `onClick: … $setup.toggleDirection` and `"onUpdate:modelValue":
$setup.setPerPage`. Checking the parameters those functions then build belongs in Vitest, on
a composable — which is the reason `admin/activity`'s query-string state lives in
`useActivityQuery` rather than inside the page.

Two more mechanics for the next harness: user `enforce: 'pre'` plugins run *after* Vite's
alias plugin, so a stub for `@/layouts/AppLayout.vue` must match the already-resolved
absolute path; and `ssrLoadModule` externalises anything under `node_modules`, so stubbing
`@inertiajs/vue3` needs `ssr: { noExternal: ['@inertiajs/vue3'] }` or the real module loads
and `Head` fails on a missing head manager.


## Tenancy & role model

- **Operator invariant (security-critical):** the privileged roles `admin`/`maintainer`
  exist exclusively in the operator organization (`is_operator = true`). Customers are
  `member`. Enforced by `EnsureOperator` across the entire `/admin` area and in the
  `Store/UpdateUserRequest` rules.
- **Account types:** `human` (interactive login) and `robot` (API key only, no interactive
  login — blocked in the password/2FA/OIDC flows plus a global `RejectRobotWebSession`
  middleware).

## Deployment & hardening

Kontorfix runs behind a reverse proxy (e.g. Traefik). Set the following ENV values for a
production deployment:

- **`APP_URL`** — the single most load-bearing value here. Every absolute URL the
  application generates is rooted at it (`URL::forceRootUrl` in `AppServiceProvider`), so a
  password-reset, e-mail-verification or invitation link cannot be redirected to an
  attacker's domain by a forged `Host` header. It also seeds the `Host` allowlist below. Set
  it to the public URL, with scheme, before the first boot.
- **Trusted hosts** — the application refuses (HTTP 400) any request whose `Host` is not the
  `APP_URL` host or one of its subdomains, a loopback name (`localhost`, `127.0.0.1`, `::1`
  — the container healthcheck and the host-local deployment need these), or a hostname
  attached to a registry group in the admin UI. That list is assembled in
  `App\Services\Http\TrustedHosts`; it needs no configuration, and it stands down entirely
  when `APP_URL` names no host so a missing variable cannot lock an instance out of itself.
  Attaching a domain in the UI takes effect immediately. Note this is a *different* control
  from `TRUSTED_PROXIES`: the host allowlist bites even when no forwarded header is present
  at all, so pinning the proxy IPs does not substitute for it and vice versa.
- **`TRUSTED_PROXIES`** — pin to the **concrete proxy IP(s)**, not the broad default private
  ranges. The operator health page carries a `TRUSTED_PROXIES` check that stays red until
  this is narrowed, so the instruction is visible rather than only written down here. The `X-Forwarded-*` headers are only accepted from these addresses; with too broad
  a configuration the client IP (and thus IP-based rate limits) could be spoofed. Also make
  sure the app port is reachable **only** through the proxy (network segmentation) — the
  shipped `docker/compose.yaml` publishes no port on the host for exactly that reason; attach
  the proxy's network and route to `app:8080`. For a host-local deployment without a proxy,
  uncomment the loopback `ports:` line instead. Independently of this, give the proxy a
  router rule that constrains the host (`Host(...)`, not `PathPrefix('/')`), so a forged
  `Host` never reaches the container in the first place.
- **Verify and pin the image.** The release workflow signs every published image by digest
  with keyless cosign, bound to this repository's `release.yml` workflow identity, alongside
  the provenance attestation and SBOM it already produced. `docker/compose.yaml` runs that same
  image: its four service references used to name a Harbor path the release pipeline never
  populated — scaffolding from before that pipeline existed — so the header's verification
  instructions and the `image:` lines named different registries and the signature covered
  nothing the stack pulled. Both sides say `docker.io` now, and `KONTORFIX_IMAGE` is the one
  knob to override them with a verified `@sha256:<digest>`. Provenance says how an image was
  built; the signature says that *this* image is the one this repository published, which is
  the part a `docker compose pull` of a mutable `:latest` cannot establish. Verify the version
  tag, read its digest, and pin `docker/compose.yaml` to `@sha256:<digest>` — the exact
  commands are in the header of that file.
- **HTTPS is required** for a production deployment. Browsers only expose `crypto.subtle`
  (history encryption), passkeys (WebAuthn) and `Secure` cookies in a secure context.
  Pages that show a secret encrypt the browser history only when the request is secure
  (`App\Support\HistoryEncryption`): HTTPS, or `localhost`, `127.0.0.1`, `::1` and
  `*.localhost`. Over plain HTTP on any other host the app still runs, but without history
  encryption, because Inertia's client would otherwise never render the page. Behind TLS
  termination, `TRUSTED_PROXIES` must be right, or the app sees plain HTTP and drops the
  encryption. Plain `localhost` development stays supported.
  `INERTIA_ENCRYPT_HISTORY=true` turns history encryption on for every page and bypasses that
  guard, so plain HTTP hangs every page again. Leave it unset.
- **`SECURITY_HSTS=true`** — once TLS is terminated at the proxy.
- **`SESSION_SECURE_COOKIE=true`** — session cookie over HTTPS only.
- **`SECURITY_CSP=report`** — roll out the Content-Security-Policy in report-only mode first,
  then switch to `SECURITY_CSP=enforce`. Default `off`. The legacy
  `SECURITY_CSP_REPORT_ONLY=true` still selects `report`.
  - **`SECURITY_CSP_REPORT_URI`** — set this *before* starting the rollout. Without a
    collector the browser writes violations to the visiting user's own console and nothing
    reaches the operator, so `report` mode cannot be evaluated. When set, the policy carries
    `report-uri`/`report-to` and the response carries a matching `Reporting-Endpoints`
    header.
  - The policy is emitted only on HTML documents — JSON/API and registry download responses
    get the universal headers (`X-Content-Type-Options`, `Referrer-Policy`, HSTS) but no CSP,
    `X-Frame-Options` or `Permissions-Policy`, none of which mean anything on a tarball.
  - Surfaces checked under `enforce`: the SPA (`@routes`, the one inline script in the
    layout, is nonced; `fonts.bunny.net` is allowed for the webfont stylesheet and
    `ws:`/`wss:` for Reverb), the PEP 503 index and Laravel's error pages — none of them
    break. `/horizon` is rendered from a vendor view whose inline script cannot be
    nonced, so it is served a `script-src` of its own (`'unsafe-inline'`) while keeping
    `frame-ancestors`, `object-src`, `base-uri` and `form-action`. `/docs/api` needs no
    exception: its view is published under `resources/views/vendor/scramble`, its inline
    blocks carry the nonce and its renderer is a Vite bundle served from `self`. `npm run dev` HMR does not work under
    `enforce`; leave the local default at `off`.
- **`APP_DEBUG=false`** in production.

The application's own knobs (`KONTORFIX_*`, see `config/kontorfix.php`) are listed with
their defaults in `.env.example` and `docker/.env.example`. Two of them fail closed and are
worth reading before a rollout: **`KONTORFIX_VCS_ALLOWED_HOSTS`** (a git server on a private
network must be named here or its syncs fail) and **`KONTORFIX_SETUP_REQUIRE_TOKEN`** (leave
unset — an empty value parses as false and opens the first-run wizard).

The outbound address policy (`UrlSafety`) fails closed on hosts it cannot resolve: a git
remote, upstream, webhook target or OIDC issuer that does not resolve **from inside the
container** is refused rather than attempted, because a host this application cannot resolve
is one whose address it cannot check (numeric encodings such as `0x7f000001` reach loopback
without DNS ever being consulted). So the container needs working DNS for every outbound
target, and a git host that is deliberately not in public DNS belongs in
`KONTORFIX_VCS_ALLOWED_HOSTS`.

**A credential in an upstream URL disables the PyPI fallthrough.** `upstreams.url` is the
only place a Basic-auth mirror credential can live — `UpstreamClient` sends the dedicated
`auth_token` as a Bearer header and nothing else — and the Composer and npm proxies handle
that fine, because they fetch server-side and rewrite artifact URLs to `/proxy/...`. The
PyPI simple index does not: for an unknown project it answers with a **302**, and a
`Location` is handed to the client. On a public group that client is anonymous. So when a
Python upstream's URL carries `user:pass@`, no redirect is emitted at all (404), and
*Admin → Status* reports the upstream as failing with the reason. Removing the credential
from the redirect instead would only trade the disclosure for a 401 at the mirror while
still naming the internal host. For a credentialled Python mirror there is currently no
fallthrough; use a credential-free mirror URL, or mirror the projects locally.

**The Simple API version number is a claim about the payload, not a free label.**
`PythonSimpleIndexBuilder::SIMPLE_API_VERSION` is served as `meta.api-version` in the PEP 691
JSON and as both `pypi:repository-version` HTML meta tags, and it must only be raised together
with the fields the new version actually requires:

- **1.1** requires the `versions` key and makes `size` mandatory on every file — both were
  already unconditional here, which is why 1.1 was the starting point.
- **1.2** (tracks) and **1.3** (provenance) are optional per the specification and are
  deliberately absent — this registry has nothing to say about either yet.
- **1.4** adds PEP 792's `project-status` object, always present with a `status` of `active` or
  `deprecated` and, when deprecated, a `reason`. The JSON key is **`status`** despite PEP 792's
  own prose saying `state` — PyPI's live responses and the normative PyPA Simple Repository API
  specification both serve `status`, and that is what clients parse. The HTML representation
  carries the same information as `pypi:project-status`/`pypi:project-status-reason` meta tags.
  This registry never emits `archived` or `quarantined`, only `active`/`deprecated`: an
  abandonment is exactly PEP 792's definition of `deprecated` (obsolete, possibly superseded),
  not merely "no further updates expected" (`archived`) or a security incident
  (`quarantined`).

The lookup itself is one container binding, `App\Services\Upstream\HostResolver`, bound to
`SystemHostResolver` in `AppServiceProvider::register()`. It is the single decision point
of the address policy for every outbound sink, so it deliberately has no public setter —
substitute it through the container, never globally. The test suite binds
`Tests\Support\FixtureHostResolver`, which resolves the internal fixture space
(`*.internal`, `*.local`, `*.consul`, any single-label name) to a **private** address and
the documented example/test TLDs to a public one, and hands everything else — numeric host
encodings in particular — to the real system resolver, because how the C library decodes
those is the property production depends on.

The container runs as **`www-data` (uid 33)**, not root. Everything the app writes
(`storage`, `bootstrap/cache`, Caddy's `/data` and `/config`) is owned by that user in the
image, and a freshly created `artifacts` volume inherits the ownership from it.

> **Upgrading an existing deployment:** a volume created while the container still ran as
> root keeps its root-owned directories, and uploads/proxy caching will fail with
> "Permission denied". Git-sourced packages hit the same root cause on the same volume: their
> mirrors under `storage/app/vcs` are also root-owned and git refuses to work in a repository
> it does not own ("detected dubious ownership").
>
> A sync does recover from this on its own: it cannot delete a root-owned mirror, but it can
> rename it aside — that needs permission on `storage/app/vcs`, not inside the mirror — and
> clone a fresh one next to it. The package works again without an operator. What it leaves
> behind is a `<id>.git.foreign-<timestamp>-<random>` directory that the app can never remove,
> logged at warning level as "Displaced a foreign-owned git mirror". Those directories are
> yours to delete, and they keep a second copy of every affected mirror on the volume until
> you do.
>
> So the chown is still the fix, not the fallback. Run it once, then start normally — it
> fixes uploads, dist caching, and every git mirror in one pass, and stops any further
> displacement copies from being created:
>
> ```bash
> docker run --rm -v <project>_artifacts:/data alpine chown -R 33:33 /data
> ```

### Upload ceilings and request memory

Three limits stack above the application's own `KONTORFIX_*_MAX_*_BYTES` settings, and only
the innermost one is configurable through `.env`. An operator who raises the application
setting alone changes nothing except which layer refuses the upload.

| Layer | Value | Applies to |
| --- | --- | --- |
| `docker/Caddyfile`, `@oversized` | 256 MiB declared `Content-Length` | every write method outside `/v2/*` |
| `docker/php.ini`, `post_max_size` | **80 MiB** whole POST body | every route PHP parses a body for, twine's multipart upload included |
| `config/kontorfix.php` | `KONTORFIX_PYTHON_MAX_DIST_BYTES`, default 200 MiB | the PyPI upload, in application code |

**The effective ceiling for a twine upload is therefore 80 MiB, not the 200 MiB the setting
defaults to.** Above it, PHP's multipart parser never runs at all, `$_FILES` arrives empty,
and `PypiController::upload()` answers "Missing distribution file" — a wrong-sounding but
harmless 400, not a crash.

`post_max_size` cannot simply be raised. It is bound to `memory_limit` by a ratio measured
against the production image, twice: an `application/x-www-form-urlencoded` body *just under*
the ceiling is accepted and therefore actually parsed into `$_POST`, and doing that needs
roughly 6.5x the body's size in memory. 512M/80M is clean over 55 runs across every request
shape that has ever failed here; 512M/96M — the same memory with a slightly larger body —
exhausts memory on the first attempt and marks the FrankenPHP thread unhealthy, anonymously,
on any route. `docker/php.ini` carries the full measurement, including why the obvious
larger numbers are worse rather than better.

`memory_limit` is per request and therefore per FrankenPHP thread, and FrankenPHP starts
2 x CPU threads. `docker/compose.yaml` caps the app container at `mem_limit: 2g` so a burst
of concurrent large bodies restarts the container instead of letting the host's OOM killer
pick a victim — which on a single-host deployment is as likely to be Postgres. For a hard
bound rather than a blast radius, pin the thread count with `FRANKENPHP_CONFIG:
num_threads=8`.

Docker/OCI pushes are bounded by none of this. `BlobController` streams a layer through
`php://input` without ever populating `$_POST`/`$_FILES`, which is exactly what
`post_max_size` does not gate, and `@oversized` exempts `/v2/*` outright. Layers above
500 MiB are covered by `bin/e2e --large-layer`.

Closing the gap to the documented 200 MiB means making the PyPI upload path stream the way
the OCI push path already does. That is a rewrite of `PythonPublishService`, not an ini
value.

### Package ownership invariant

Every package belongs to exactly one organization: `packages.organization_id` is `NOT NULL`,
carries a `restrictOnDelete` foreign key to `organizations`, and `(organization_id, type,
name)` is unique — two organizations may now use the same `(type, name)` pair, which a single
global unique index used to forbid. A registry (`groups.organization_id`) belongs to exactly
one organization too, and a package may only be attached to registries of the organization
that owns it (`App\Http\Controllers\Concerns\GuardsPackageAttachment` and the dependency-confusion
guard both compare against it directly).

**The enforcement migration** (`2026_09_02_110000_enforce_package_organization.php`) refuses
to run — rather than repair the data — on three distinct conditions, each naming the offending
rows so the operator decides what happens to them instead of finding data moved or dropped
silently:

- **Organization-less registries** — a registry (`groups` row) with no `organization_id`.
  Assign it to an organization, then run the migration again.
- **Ownerless packages** — a package with no `organization_id` because it was attached to no
  registry when the backfill ran. Attach it to a registry, or delete it, then run the
  migration again.
- **Cross-organization package/registry pairs** — a `group_package` row whose registry belongs
  to a different organization than the package does. Detach the package from that registry,
  or move the package to the registry's organization, then run the migration again.

Each case aborts with a `RuntimeException` listing every affected row (id and name/slug), so
the fix is applied on the concrete rows the message names, not guessed at from the schema.

The order above is the order the migration checks in, and it is load-bearing rather than
incidental. The backfill deliberately skips registries with a null `organization_id`, so a
package attached *only* to such a registry comes out ownerless as well — both conditions hold
on the same data. Registry ownership is the precondition for package ownership, so it is
reported first; checked the other way round the operator was told the package "belongs to no
registry", which is false, and acting on it either works by accident or deletes data for no
reason while the real cause surfaces only on the next run.

**If the enforcement migration aborts, the backfill stays committed.** They are two separate
files (`…_100000_…` writes the column, `…_110000_…` constrains it), so a refusal rolls back
only the second. That is the right call — the operator needs the backfilled column to find and
fix the rows the message names — but it leaves a window worth knowing about: the instance runs
the new code while `packages` still carries the old *global* `unique(type, name)` index. In
that state `StorePackageRequest`'s organization-scoped uniqueness rule will accept a
`(type, name)` pair that another organization already holds, and the still-global index then
rejects the insert with a raw `QueryException` instead of a validation error. Nothing is
corrupted by it, and it disappears the moment the enforcement migration completes — but the
window is a reason to fix the named rows and re-run promptly rather than to leave a partially
migrated instance serving traffic.

**Deleting an organization** refuses — with a normal validation error, not a database
exception — in *both* entry points, the console (`Admin\OrganizationController::destroy()`)
and the API (`Api\V1\OrganizationController::destroy()`), while the organization is the operator
organization, or still has users, registries, or **packages** of its own
(`Organization::packages()`). Deleting every registry first used to leave the organization's
packages ownerless but alive: an orphan that any tenant who learned its id could still reach
through the package's registry-independent read paths. The `restrictOnDelete` foreign key
above states the same rule at the database level as a last resort; the controller check is the
readable half, so an operator sees "Organisation ist Betreiber oder nicht leer (erst
Pakete/Registries/Nutzer entfernen)" instead of a raw `SQLSTATE[23503]` foreign-key-violation
page. To delete an organization: remove or reassign its packages, delete its registries, remove
its users, then delete the organization.

### Shared packages

A **shared package** lets one package serve several customers: the operator organization owns it,
syncs it once and stores its artifacts once, and the operator hands it to each customer's registry
individually. It widens the ownership invariant above by exactly one clause — a package may only be
attached to registries of the organization that owns it, **unless it is shared** — and nothing else
about that invariant is undone.

A shared package is **owned and marked, never ownerless**: `packages.shared` is a boolean, `NOT
NULL`, default `false`, and `organization_id` stays `NOT NULL`. The alternative is worth writing
down because it looks right. A `NULL` owner could not be told apart from the orphan the enforcement
migration above refuses to run over — the package any tenant who learns its id can claim — so the
feature would reopen the hole v0.8.0 closed and remove the ability to distinguish the two. And
Postgres does not collide `NULL`s in a unique index, so under `unique(organization_id, type, name)`
two shared `composer/acme-tools` could exist side by side: the one category that has to be
unambiguous instance-wide would be the only one with no uniqueness at all.

**Sharing and assigning are two separate gates.** Marking a package shared makes it *eligible* to
leave its organization; it appears in a customer's registry only once it is **assigned** to that
registry, and in no other. There is no "shared with everybody" state and no exclusion list —
exclusion is the absence of an assignment. A shared package is marked as such (badge "Geteilt") in
the package listing and on the package detail page, in the registry's assignment table, and in the
assignment picker, so an operator can see what they are handing over.

Who may do what is deliberately split:

- **Assigning a shared package to a registry, changing that assignment's availability, and
  withdrawing it** all require administering the organization that owns the package — in practice
  the operator organization, since only its packages can be shared. A customer's own admin may do
  none of the three, on their own registry included: how long a customer keeps the operator's
  package is the operator's decision, not theirs.
- **Publishing a registry that carries shared packages is likewise the operator's call.** Turning
  a registry `public` makes it readable — including artifact bytes — without any token, so the
  false → true transition is refused for a customer admin while the registry still serves an
  unexpired shared package. A super-admin may do it: those packages are theirs to distribute. An
  already-public registry stays fully editable; only the transition is judged.
- **A customer keeps full control of their own packages.** They assign, detach and re-date those as
  before. What is refused is a write that would *change* which shared packages their registry
  carries, so re-submitting the registry's whole package list with a shared package sitting in it
  — the usual `PUT /api/v1/groups/{group}/packages` shape — is accepted and changes nothing.
- **The assignment picker only offers shared packages whose owning organization the caller
  administers**, so it never shows an operator's package to a customer admin who would then be
  refused on submit.

**Who may mark a package shared is an instance setting** on `admin/system`, with two values:

| Value | Who may mark a package shared |
|---|---|
| `super_admin` (default) | Super-admins only |
| `operator_maintainer` | Additionally, maintainers of the operator organization |

An Admin whose home organization *is* the operator organization already counts as a super-admin in
this application (`User::isSuperAdmin()` grandfathers that account in, on the grounds that it has
always been the "can do everything" login). Such an admin may therefore share at **either** value:
the permissive value adds maintainers, it does not add admins. This is why "admin of the operator
organization" is not one of the two choices — it would name a population the strict value already
includes, and the setting would be decorative. The labels on the page say so as well.

**Only a super-admin can change the setting**, because `admin/system` sits behind the `super`
middleware. The delegation therefore runs one way only: a super-admin may grant the capability to
maintainers of the operator organization, and nobody can grant it to themselves.

Marking a package shared is a console action (`PUT /admin/packages/{package}/shared`), split from
the other package writes because it carries its own authorization rule. The JSON API has no
equivalent, and no interface accepts `shared` when a package is *created* — a package always starts
out non-shared and is shared afterwards, deliberately.

**Only a package the operator organization owns may be shared.** Marking a customer-owned package
shared is refused with *"Nur Pakete der Betreiber-Organisation können geteilt werden."* The reason
is deletion rather than tidiness: a customer-owned shared package would leave that customer able to
delete, from their own package page and with nothing on it saying anyone else depends on it, a
package other customers' builds resolve through. Moving an existing package into the operator
organization is not supported — create it there.

**Sharing hands out reads, never writes.** The npm publish and PyPI upload paths resolve their
target strictly within the addressed registry's *own* organization, so a customer's publish token
is answered for a shared name exactly as it is for an unknown one (404). Without that, one
customer's publish token could add a distribution to the operator's package and put that file into
every other customer's build.

**A customer's own package always wins a name collision** — but only among the packages that
registry actually *serves*, so a customer's package assigned to some other registry never shadows a
shared package the operator did assign here. Rather than being accepted and quietly shadowed, both
directions of creating such a collision are refused:

- Assigning a shared package into a registry that already serves an own package of that name:
  *"Diese Registry führt bereits ein eigenes Paket mit demselben Namen: … Ein geteiltes Paket darf
  ein eigenes nicht verdecken."*
- Creating an own package under a name a shared assignment already serves in one of the registries
  it is being attached to: *"Die Registry … führt dieses Paket bereits als geteiltes Paket.
  Entfernen Sie es dort zuerst, oder wählen Sie einen anderen Namen."*

**What to do when you meet either refusal:** decide which of the two that one registry should serve
under that name. To leave the customer's own package in place, simply do not assign the shared one
*there* — the refusal is per registry, and the shared package stays assigned everywhere else. To
hand the customer the shared one instead, take their own package out of that registry; doing both
in one submission is accepted, because the write that adds the shared row detaches the own row in
the same step and the registry never serves both at once.

The rule is measured over what a registry serves, not over what it lists, so an assignment whose
availability has lapsed blocks nothing and a registry can end up carrying a lapsed shared row
beside a live own row of the same name. That is a legitimate state — and it is what the next point
is about.

**Expiry fails closed, and this is the one an operator is most likely to misread.**
`group_package.available_until` gives a time-limited share, editable per assignment on the registry
page. It is a day and it is inclusive (stored as the last moment of that day); empty means
unlimited. When the day has passed:

- **The registry stops serving the package.** Composer, npm and pip get a 404 for it.
- **The name stays blocked against the upstream.** The request is *not* forwarded to Packagist,
  npmjs or PyPI.

The second half is the surprising one, and it is deliberate. The customer demonstrably consumed
that name from this registry — it is in their `composer.json` and their lock file — so if expiry
opened the fallthrough, their next `composer update` would resolve the name from whoever holds it
on the public index, with no act by anyone and nothing to say a substitution had happened. That is
dependency confusion arriving through the passage of time, inside the guard built to prevent it. A
lapsed share is therefore a loud build failure and not a quiet swap.

**Detaching the assignment is the act that releases the name back to the upstream.** An explicit
decision opens the fallthrough; a date passing does not. This is the one place where delivery and
the upstream guard deliberately disagree, and they disagree because they answer different
questions: *may this client have it* versus *could a public package silently take its place*.

In practice:

- **To withdraw a share safely, set the date — do not detach.** A date in the past is accepted and
  is the point rather than an oversight: delivery ends immediately, the name stays blocked, and the
  customer's build fails visibly. Detach only when that customer genuinely should resolve the name
  from the public index again.
- **A lapsed assignment stays listed on the registry page**, marked expired with its date and with
  a note that explains the 404 in the same place the operator is looking. It has to stay visible:
  detaching is the only thing that ends it, and an operator cannot detach a row the page hides.
  Extending the date puts the assignment back in force.
- **Detaching does not always release the name.** If the registry's own organization also owns a
  package of that `(type, name)`, that package holds the name against the upstream by itself, with
  or without an assignment; the name comes free only once no package of that organization carries
  it any more. The registry page says which of the two cases a row is in rather than advising a
  detach that would not help. For Python the comparison is PEP 503-normalised, so `Shared_Lib` and
  `shared-lib` are the same name.

**Un-sharing is refused while assignments to registries of other organizations still exist** —
expired ones included — and the refusal names them: *"Dieses Paket ist noch der Registry … einer
anderen Organisation zugewiesen. Entfernen Sie es dort zuerst."* Clearing the flag is the reverse
of an attach: every cross-organization `group_package` row for the package turns back into a
violation of the ownership rule — one the enforcement migration above refuses to run over — and the
package would drop out of those registries silently, so the name falls through to the public index
it was assigned there to pre-empt. Expired rows count for the same reason they count everywhere
else on this path: it is the row's existence that suppresses the upstream. The destructive step
stays explicit and stays the operator's, registry by registry, rather than being taken on their
behalf.

**The ownership enforcement migration is unchanged**, and still refuses *every* cross-organization
`group_package` row, shared or not. That costs nothing on an upgrade: it runs before
`packages.shared` exists, at a point in a fresh install's history where there are no rows for it to
inspect. It matters in exactly one situation — rolling the schema back past
`2026_09_03_120000_add_shared_to_packages.php` drops the `shared` column while the
cross-organization rows it legitimises stay behind, so running the enforcement migration again from
there aborts and names every shared assignment as a violation. Detach the shared assignments before
rolling back that far, or roll forward again.

#### Org-wide package licences

A shared package can be assigned to any number of a customer's registries, each with its own
version window and expiry — but nothing so far has capped what the *organization as a whole* may
receive. An **org-wide licence** does exactly that: it is the commercial ceiling above every one of
that organization's per-registry assignments of the package, kept in its own table,
`organization_package` (`organization_id`, `package_id`, `version_min`, `version_max`,
`available_until`), the exact three-column shape `group_package` already carries for a single
registry. It is managed from two equivalent entry points — the package page's "Organisationen"
block and the customer page's "Lizenzierte Pakete" section — both writing through the same
`Admin\OrganizationPackageController`, so a licence created from one is the identical row read back
from the other.

**Three states, and only three.** A `(organization, package)` pair is either:

- **No row at all** — no licence exists, and every registry assignment serves exactly what it is
  configured to serve, unbounded by anything org-wide. This is the pre-existing behaviour, and
  every package that predates this feature stays in it.
- **A live licence** — `available_until` is empty or still in the future. The licence's own
  `[version_min, version_max)` window is intersected with each registry assignment's own window
  (`App\Services\Licence\VersionEntitlement::applyLicence()`), never unioned, so the *narrower* of
  the two always wins on a per-registry basis.
- **An expired licence** — `available_until` has passed. This is **not** the same as no licence at
  all: an expired licence withdraws the package from **every** registry of that organization
  outright, regardless of what any individual registry assignment itself still allows. Falling back
  to "no licence" once the term ends would make a licence *expiring* widen access, which is the
  opposite of what a licence is for.

**Expiring and deleting are different acts with different effects**, the same distinction
`group_package.available_until` already draws for a single registry: letting a licence lapse
(setting or waiting out `available_until`) denies the package everywhere, loudly, while **deleting**
the licence row only removes the ceiling — every registry assignment that organization already holds
keeps serving exactly what it was configured to serve, unbounded again. Removing a licence is
therefore the "this is no longer a commercial limit" action, not a revocation; revoking access is
what letting the licence expire (or detaching the registry assignments themselves) is for.

**The guard between the two is one-directional, and only refuses an EMPTY intersection.** Writing a
registry assignment whose window does not overlap the organization's current licence AT ALL is
refused outright — `AssignmentWriter` intersects the proposed bounds against the licence before
writing and rejects only a window the licence and the row share no version with, the same way it
rejects an impossible bounds pair. A window that merely reaches beyond the licence is accepted, not
refused: a registry row `[1.0, 5.0)` under a licence `[1.0, 2.9)` is allowed — this is the spec's own
example — because the licence still narrows what that row actually *serves*
(`VersionEntitlement::applyLicence()`); it only blocks the write when narrowing would leave nothing.
An **expired** licence is the one case where every bounds write to that organization's assignments of
the package is refused outright, regardless of the proposed window — there is no "does it overlap"
question to ask once the term is over. *Narrowing* the licence itself afterwards is a different
question again and is always allowed: a licence may be tightened even while wider registry
assignments already exist under it, and the effect is retroactive and immediate — every
registry keeps its own stored bounds unchanged, but what it actually *serves* is filtered live
through the licence's new, narrower window from that point on. Nothing needs to touch the registry
rows themselves for a licence edit to take effect.

**Docker and non-shared packages cannot be licensed.** A licence is a ceiling on a *shared*
package's distribution — Docker carries no version-bounds concept at all (the same reason it has no
per-registry bounds editor either), and a non-shared package has only one owning organization to
begin with, so a licence on either is refused at the same write surface that refuses a Docker or
non-shared package's registry bounds.

### The customer portal

A customer's portal is at **`/c/{orgSlug}`**. The organization is part of the address, so the URL
can be handed to that customer and means the same thing whoever opens it — which the old `/portal`
could not: what it showed depended on who was signed in. `/portal` is no longer an address of its
own. It resolves the signed-in account's **home** organization and forwards to that organization's
portal, so the sidebar and the dashboard can point at it without knowing which customer they are
pointing at.

**Every organization has a portal from the moment it is created.** `organizations.portal_enabled`
defaults to on. The switch is on the organization page in the console, in the same settings form as
the name, the slug and the failure digest, below the digest field.

**Who may open a portal**: members of the organization — any role, a plain Member included — and
operator accounts, so that support can see what a customer sees.

**Switching a portal off closes it to the operator too.** The organization switch is checked
before anyone's identity is, so a super-admin opening `/c/{slug}` gets the same 404 the customer
does. That is a real support consequence and worth knowing before you use the switch: whoever turns
a customer's portal off can no longer look in to see what that customer sees, and has to turn it
back on to do so.

**Everybody else gets a 404, and so does everything else that fails.** A slug that belongs to no
organization, a portal that is switched off and a viewer who may not open this one all produce the
same response. That uniformity is the point rather than an accident of implementation: a 403 on
`/c/some-customer` would confirm that customer exists, and the portal would otherwise be the
surface on which customer names get guessed one response code at a time. An admin of one customer
looking at another customer's portal is in the "everybody else" group and sees the same 404 a
stranger does.

**"Operator account" is wider than "super-admin"**, deliberately. It means the global super-admin
flag, **or** Admin *or Maintainer* of the operator organization, held either as the
home-organization role or through an `organization_user` membership. All four shapes count. Note
also that this application already treats an **Admin whose home organization is the operator
organization as a super-admin** (the same grandfather clause the shared-packages section above
turns on): the tiers are not what their names suggest, so a rule written around "super-admin
versus operator-organization admin" would be describing a distinction that does not exist here.

**Two switches, at two levels, answering two different questions.** Both are called
`portal_enabled` and they are not the same setting:

| Column | The question it answers | Off means |
|---|---|---|
| `organizations.portal_enabled` | Does this customer have a portal at all? | `/c/{slug}` answers 404 |
| `groups.portal_enabled` | Does this registry appear in that portal? | The registry is absent from the portal; `/r/…` is untouched |

Neither is derived from the other, and **turning every registry off is not the same as turning the
portal off**. A portal with no visible registries still opens — the customer reaches it and finds
an empty package list — while a portal that is off is a 404 with nothing behind it. To take the
portal away from a customer, use the organization switch. The registry switch is for a registry the
operator keeps as a package collection rather than handing it to anybody — its packages are then
assigned, one at a time, to the registries that are handed over. Nothing composes them
automatically; the switch only decides whether the collection itself shows up as a registry. The
console badges one "Sammlung".

**Neither switch ever touches a build.** `/r/…` is out of reach of both: an organization whose
portal is off keeps serving Composer, npm and pip exactly as before, and so does a registry hidden
from the portal. Switching a portal off is a decision about a web page and never about delivery.

**A package that only hidden registries carry does not appear in the portal at all** — not as a
row without a link, not greyed out: absent. That is what the registry switch means rather than a
side effect of it, and it is the only consistent answer, because a row linking into a hidden
registry would lead to a page the portal itself refuses. The customer can still install that
package: it resolves through `/r/…` with a token like any other. So a package the operator wants
delivered but not advertised is exactly a package in a hidden registry.

**An operator may look, but may not mint.** Inside a customer's portal an operator account gets a
banner naming whose portal it is, and no token form — not on the token tab and not on the setup
tab, which is a second route to the same action. This is the one place the operator's view is
narrower than the customer's, and it is narrower on purpose: opening a customer's portal to help
them must not double as a way of issuing oneself credentials for their registry. Everything else
an operator sees there is the customer's own content, and never a rosier version of it — a package
the customer cannot resolve is not shown as available, and a lapsed assignment is not shown as
live. The organization switcher in the portal header lists an operator's **own** memberships, plus
the customer whose portal is currently open as a disabled row that names where they are — and
nothing else. It is navigation, not a customer directory, and a directory arrived at by browsing is
a directory nobody decided to publish.

**A member's own minting is unchanged by any of this**: the portal issues exactly the credential
`settings/tokens` issues, behind the same password confirmation, scoped to the organization the
URL names. A plain member may mint a read token; the publish ability is offered only to an admin
or maintainer **of that organization**, so an admin of one customer standing in another's portal —
where they are only a member — is offered "Lesen" alone rather than a choice that would be
refused.

**A lapsed assignment stays visible to the customer, marked, with the consequence spelled out.**
When `group_package.available_until` has passed, the registry stops serving the package and builds
get a 404 for it (the shared-packages section above explains why the name also stays blocked
against the public index). The customer's portal does not quietly drop the package at that moment.
It keeps the row and marks it in two places, which say different things:

- **On the row**, a bare `abgelaufen` badge — no date. It means "no registry of yours serves this
  any more", which is a statement about a set and has no single date to carry.
- **At each registry link**, `abgelaufen am …` with *that* registry's date, or a bare `abgelaufen`
  where the assignment has no end date at all. An assignment can stop being served without ever
  having had a date — a package that is no longer shared is one — so the date is not promised, and
  copy that promised it would be false on exactly the rows the reader is being pointed at.

The text beside the row tells the customer that builds receive a 404 and that they should contact
the operator if they still need the package. It does not tell them what the operator would have to
do; extending an assignment is not something the customer can ask for by name from that page. The
package's own page in the portal stays reachable for the same reason the row does and replaces its
install snippet with that explanation: the customer arrives there *because* their build is failing,
and a 404 on the page that would explain the 404 explains nothing.

The same care applies where a package has lapsed in one registry but not another. The package is
still usable, carries no expiry badge, and the marker sits at the link to the registry that
stopped serving it — the person whose CI happens to resolve against that one registry is the only
person for whom something is broken, and they are the person the page has to reach. A registry
card whose served and assigned counts differ says so ("1 von 2 Paketen ausgeliefert") rather than
printing a count that disagrees with the page it leads to.

**The dead ends have pages, not redirects.** Two accounts cannot be sent to a portal at all: a
member of an organization whose portal is switched off, and an account with no organization at all
(a self-registered account starts that way). Both reach `/portal` from the dashboard as a matter of
course, and the first would land on the same 404 a stranger gets while the second had nothing to
build an address from. Each gets a short page instead — reached from `/portal` and from the
dashboard alike — saying which of the two situations it is in and that an operator has to act.
Naming the organization on the first of those pages is safe in a way it is not at the gate: the
reader is a member and already knows it exists.

**Changing an organization's slug breaks the portal address and the registry addresses alike, and
nothing redirects either of them.** The frozen legacy slug described in the next section does not
help here: it freezes the **one-segment** pre-upgrade address `/r/{registry}` and there is no
organization-level equivalent, so `/r/{old-org}/{registry}` answers 404 after a rename exactly as
`/c/{old-slug}` does. What differs is **who has to act**. The `/r/` addresses live in
`composer.json`, `.npmrc`, `pip.conf` and CI variables — machines, with a maintainer who
reconfigures them deliberately and can be told to. The portal address lives in somebody's bookmarks
and in whatever mail it was first sent in, and nobody has that list; a permanent second address was
judged to cost more than the stale bookmarks do. The console's slug confirmation names both
addresses, before and after, and says that neither old one keeps answering. Tell the customer, or
send them the new link.

### Container registry (OCI): the two addressing modes

A Docker/OCI registry is reachable at **two** addresses, and both resolve to the same
`Group`, run the same authorization and serve the same content. Which one a request used is
decided in exactly one place, `App\Http\Middleware\ResolveOciContext`, from the `Host`
header alone.

- **Custom domain.** The operator attaches a hostname to the registry (`domains.hostname`),
  and the registry sits at that host's root:

  ```
  docker pull images.example.com/meinapp:1.4.0
  ```

  Everything after the host is the repository name, exactly as it is on Docker Hub. This is
  the mode to give a customer when the image reference should carry no kontorfix-internal
  structure at all.

- **Path namespace on the instance host.** No extra DNS record and no extra certificate:

  ```
  docker pull registry.example.com/3b/intern/meinapp:1.4.0
  ```

  The first two segments are the organization slug and the registry slug — the same pair
  `/r/{orgSlug}/{groupSlug}` uses for Composer/npm/PyPI — and everything after them is the
  repository name. **At least three segments are required.** `registry.example.com/meinapp`
  names no registry and answers a plain 404 — Laravel's own HTML error page, carrying no OCI
  `errors[]` envelope — and so does `3b/intern` with no repository after it. The envelope is
  what must be absent, and it is what `PathAddressingTest` asserts (an HTML content type, and
  no `NAME_UNKNOWN` in the body): an `errors[]` envelope there would confirm to a caller who
  merely guessed that the organization or the registry exists.

Why one resolver rather than two route groups: a path-mode URL *is* a valid domain-mode URL
whose repository name happens to contain slashes, so the router cannot tell them apart —
whichever group registered first would match on every host and the second would be dead code.
The `/v2/{name}/…` routes are therefore registered once and the middleware decides what
`{name}` means, rewriting it to the bare repository name before any controller sees it.

**A repository name may itself contain slashes** (`team/app`), so `3b/intern/team/app` means
organization `3b`, registry `intern`, repository `team/app` — the split takes the *first* two
segments, never "everything up to the last one".

**Both slugs become path components of an image reference**, which is why a new slug may not
begin or end with a hyphen (`App\Rules\AddressableSlug`; see the next section). It is also
why every URL the registry hands *back* — an upload session's `Location`, a finished blob's,
and the `name` in `GET /v2/{name}/tags/list` — is expressed in the address space the caller
used. A `Location` that dropped the `3b/intern/` namespace pointed at a URL that is a 404 on
the instance host, and a client follows an upload `Location` without asking, so the push died
on the very next request.

### Push-time repository creation (`oci_auto_create_repositories`)

**Off by default.** With it off, a `docker push` to a repository name that is not registered
is refused with `NAME_UNKNOWN`, and the German message names this switch so the operator does
not go looking in the logs. The repository has to be created in the console and assigned to
the registry first — the same rule npm and PyPI publishing already follow, where a publish
token may not invent names in a registry.

With it on, the first push creates the repository inside the addressed organization and
assigns it to the addressed registry, which is the habit Harbor and Docker Hub have taught
every client. Registration lives in the **system settings page**, not in `.env`: it is a
system setting (`system_settings.oci_auto_create_repositories`) with a per-organization
narrowing beside it (`organizations.oci_auto_create_repositories`, `null` = inherit). The two
INTERSECT — the instance-wide value is a ceiling and an organization may only restrict within
it, never switch on what the instance has switched off.

What it does not weaken:

- A name **another organization** already holds stays `NAME_UNKNOWN`. Otherwise a publish
  token could discover foreign repository names by response code.
- A name **this organization** holds but has not assigned to this registry is never
  auto-attached — assigning it is a console decision.
- A **shared** repository is still not writable through a customer's registry. Sharing hands
  out reads, never writes.

What it costs, and it is worth knowing before switching it on: **the repository row is created
at the first upload request**, `POST /v2/{name}/blobs/uploads/`, long before a layer — let
alone a manifest — has arrived. A client that opens upload sessions and never finishes them
therefore leaves permanently empty `packages` rows behind, and nothing reclaims them: they
appear in package lists, in counts and in the customer portal, and are removed by hand. The
system settings page states this beside the switch.

### Schwachstellenprüfung

Every Docker manifest can be handed to an external vulnerability scanner, whose verdict
(no findings / a list of CVEs by severity) shows up on the admin Docker page and in the
customer portal. The scanner speaks the Harbor Pluggable Scanner Adapter API
(`App\Services\Scanner\VulnerabilityScanner`, implemented by `HarborAdapterScanner`), so any
adapter-compatible scanner works; `docker/compose.yaml`'s `scanner` service ships Trivy via
`aquasec/harbor-scanner-trivy`.

**Off by default** (`KONTORFIX_SCANNER_ENABLED=false`): it needs the `scanner` service
running and, for that service, outbound internet access to fetch the Trivy vulnerability
database from ghcr.io. Switching it on:

1. Start the `scanner` service (it is part of the default `docker compose up -d`, no
   profile needed).
2. Set `KONTORFIX_SCANNER_ENABLED=true` and `KONTORFIX_SCANNER_URL=http://scanner:8080`.
3. **The adapter pulls the image from us**, not the other way round — it dials this
   application over the compose network to fetch the layers it is scanning. That address is
   `KONTORFIX_SCANNER_REGISTRY_URL`, deliberately not `APP_URL`: from inside the network the
   registry answers as `app:8080`, while `APP_URL` is the public address, which behind a
   firewall either does not resolve or leaves the network and comes back.
4. The scanner sits on a private compose address, and the outbound address policy
   (`App\Services\Upstream\UrlSafety`) refuses private and loopback addresses by design. Name
   the scanner's host in `KONTORFIX_SCANNER_ALLOWED_HOSTS` (`scanner` for the shipped
   service) to exempt it — the same escape hatch `KONTORFIX_VCS_ALLOWED_HOSTS` is for a
   self-hosted git server. The policy itself is never widened.

Three triggers feed the same write path (`ScanRunner` → `ScanReportWriter`): a push to a
Docker repository queues a scan of the pushed manifest, the nightly `oci:scan` command
(scheduled `04:10`, bounded by `kontorfix.scanner.rescan_limit` per run) rescans
everything, and an admin can trigger one on demand from the package page ("Jetzt prüfen",
`Admin\ScanController::store()`).

**Blocking a `docker pull` on findings is per registry and off by default.** A registry
(`Group`) names an optional `scan_block_severity` threshold; with none set, nothing is ever
refused. When a threshold is set, `App\Services\Scanner\ScanBlockGuard` measures age from
`first_seen_at` — when the finding was first observed on that manifest — not from when the
blocking scan ran, and only after `scan_block_grace_days` (per-registry, default 7 days) have
passed does it start refusing pulls. The
registry settings page's preview shows what a proposed threshold would block today versus
later, before it is saved.

Blocking only ever refuses the **manifest** GET, never a layer (blob) download: a blob is
content-addressed and shared, so refusing one would break every unrelated image built on the
same base. It is a supply-chain control on `docker pull`, not an access control, and it never
blocks a `docker push` — a scan takes seconds to minutes, which a push cannot wait for.

A **blocked artifact stays rescannable**: the read-only, registry-scoped token `ScanRunner`
mints for the scanner itself (`for_scanner` on `RegistryToken`) is exempt from the block
(`ManifestController::assertNotBlocked()`), so a withdrawn advisory or a corrected severity
can still reach the registry the normal way — a scan — and unblock the artifact. Without that
exemption a blocked manifest could never be rescanned at all, since the adapter pulls it over
the very endpoint the block guards.

**An unscanned or never-successfully-scanned artifact is served, never blocked.**
`ScanBlockGuard` only matches findings attached to a report with `status = ok`; a manifest
with no report yet, or one whose every scan attempt has failed, has no such report to match
and is therefore never refused on that basis. A scanner outage degrades to "no additional
information", not to "every image blocked".

Two health checks (`GET /admin/status`, `HealthService::scanner()`) are the signal that the
numbers on the image pages still mean something:

- **`scanner`** — is the adapter reachable at all. Backed by `VulnerabilityScanner::metadata()`,
  bounded by `KONTORFIX_SCANNER_HEALTH_TIMEOUT` (5s default) — deliberately its own budget,
  not `KONTORFIX_SCANNER_REQUEST_TIMEOUT` (the scan-submission budget, 30s default and
  commonly raised for a slow scanner): `/admin/status` is polled by monitoring, and it must
  not inherit whatever timeout an operator raised for scan submission.
- **`scanner-freshness`** — is the newest successful verdict on the instance recent (age
  `<= KONTORFIX_SCANNER_FRESHNESS_DAYS`, 7 by default). This is the more important of the
  two: a scanner that answers every request but whose vulnerability database stopped
  updating reports reassuring zeros, which reachability alone cannot catch — freshness is
  what does. Raise the threshold if `oci:scan` is scheduled weekly rather than nightly, or
  every install shows red between runs.

Both are absent, not red, on an instance with `KONTORFIX_SCANNER_ENABLED=false`: a deployment
that deliberately does not scan must not grow a permanently failing check for a feature it
does not use.

### Organization-scoped registry slugs

The registry URL is `/r/{orgSlug}/{groupSlug}` — the one statement of that form is
`App\Services\Registry\RegistryUrl::pathFor()`, and `routes/registry.php` constrains both
segments to `[a-z0-9-]+`. A registry on a custom domain sits at that host's root instead
(`registry.context` resolves it by `Domain::hostname`) and is unaffected by everything below;
its address never contains either slug.

**A registry slug is unique within its organization; an organization slug is globally
unique.** `groups` carries a `unique(organization_id, slug)` index rather than a bare
`unique(slug)`, so two organizations may each run a registry called `packages`. An
organization slug may not equal *any* registry slug, and a registry slug may not equal *any*
organization slug — the two share one namespace in the URL, and the rule runs both ways.
`App\Rules\UnclaimedSlug` (`byRegistry()` / `byOrganization()`) enforces it, wired into
`StoreOrganizationRequest`, `StoreGroupRequest`, `UpdateOrganizationRequest` and
`UpdateGroupRequest` — create and update, on the console. The JSON API shares the group rule
(`PUT /api/v1/groups/{group}` uses `UpdateGroupRequest` too), so it is enforced there as well;
there is no API route to update an organization, so that half is console-only by having
nothing else to cover.

**A new slug may not begin or end with a hyphen** — `App\Rules\AddressableSlug`, wired into
the same four requests plus `StoreSetupRequest`. `[a-z0-9-]+` is the constraint in the
registry URL, but under OCI path addressing both slugs also become path components of a
Docker repository name (`<instance>/v2/{orgSlug}/{groupSlug}/{repo}`), and the OCI name
grammar — `$ociName` in `routes/registry.php`, and every real client's own reference parser —
admits a hyphen only *between* alphanumerics. So `acme-` validated fine and then matched no
`/v2` route at all, answering the fallback's bare `{}` 404. Hyphens *inside* a slug,
consecutive ones included, stay legal. Existing slugs are neither migrated nor rewritten: the
update requests pass the row's current slug through as `$unchanged`, so a registry created
before this rule can still be saved without renaming itself — only a new value has to be
addressable.

**Old one-segment `/r/{slug}/…` URLs answer with a 301** (308 for a write — see below), so
existing `composer.json`, `.npmrc` and `pip.conf` keep working unchanged. The redirect is
`App\Http\Controllers\Registry\LegacySlugRedirectController`, registered last in
`routes/registry.php` so the canonical two-segment route always wins where a URL could match
both. A customer who would rather not touch any client configuration at all can be given a
custom domain instead — that address never had a slug in it to begin with.

**The legacy address is frozen, not re-derived.** `groups.legacy_slug` (nullable, uniquely
indexed) holds the one-segment address a registry answered *before* the upgrade;
`2026_09_03_100000` populates it from `slug` at migration time and the application never
writes it afterwards. `LegacySlugRedirector::resolve()` matches that column and never the
live `slug`, which is what keeps the redirect single-valued now that a slug is unique only
per organization. Matching the live slug had two consequences, both cross-tenant and both
reachable by any org admin with no cross-org rights: the moment a second organization created
a registry with the same slug the first organization's un-migrated clients started failing —
silently, the creating admin seeing success and the affected tenant seeing nothing — and an
organization that renamed its own slug freed that name for a *registry* elsewhere, so a stale
client of the renamed organization could be 301'd onto a stranger's artifact. Neither is
possible against a frozen address: a registry created after the migration has `legacy_slug
IS NULL` and can never capture an incumbent's address, and the unique index means one legacy
address can never match two rows, so there is no ambiguity to refuse. **Renaming a registry
clears `legacy_slug`** (`Group::booted()`), so a released name stops answering rather than
becoming a permanent alias — the same "a slug change leaves no alias" rule the console
dialogs warn about. This is also why an organization slug may not collide with a registry
slug: with that collision disallowed, the canonical
`/r/{orgSlug}/{groupSlug}` route can never accidentally consume a legacy URL's two segments as
`{org}/{registry}` when the first segment was actually a legacy registry slug.

**pip needs a special note.** pip does not follow a redirect for the index root and stop —
for every project it builds `GET /r/{slug}/simple/{project}/` itself. That shape happens to
satisfy the *canonical* two-segment route syntactically (`{orgSlug}={slug}`,
`{groupSlug}="simple"`, and the remaining segment matches npm's bare packument route one
segment later), so the request never reaches `LegacySlugRedirectController`'s own route at
all. It is handled instead inside `App\Http\Middleware\ResolveRegistryContext`: when the
first segment does not resolve as an organization slug, the middleware hands it to the same
`LegacySlugRedirector` and redirects when a frozen legacy address matches, 404s when none does. An
operator debugging a pip client that isn't finding its registry should know the mechanism
differs from Composer's and npm's — it is a fallback inside the context middleware, not the
dedicated legacy route.

**The migration refuses rather than repairs.**
`database/migrations/2026_09_03_100000_scope_group_slug_to_organization.php` checks, before
doing anything else, whether any organization slug equals any registry slug — the exact
collision `UnclaimedSlug` prevents going forward — and if it finds one, names every such pair
(organization id, registry id, the shared slug) and aborts without changing the schema. It
exists because the same collision that `UnclaimedSlug` refuses at write time can already be
sitting in a pre-upgrade database, and letting the migration through unchecked would leave the
legacy redirect resolving `/r/{slug}/…` to the wrong registry — the canonical route would
match `{orgSlug}={slug}` first and never let the legacy route see the request. A wrong answer
is worse than a stopped migration: the operator renames one side of the pair and runs it
again. `down()` applies the same stance in reverse, refusing to restore instance-wide
uniqueness while two organizations still hold one slug.

The same migration adds and populates `groups.legacy_slug`, deliberately rather than a
companion migration of its own: it fills the column *before* dropping `groups_slug_unique`,
which is the last moment at which the frozen value is provably unique instance-wide by
database constraint rather than by inference. A later migration could only assume that
nothing wrote a duplicate in between — true within one `migrate` run, false as soon as one
is interrupted and the instance serves traffic before the rest goes through. `down()` drops
the column again: with instance-wide uniqueness restored, a bare slug identifies one registry
and there is nothing left for a frozen address to disambiguate.

**Anyone who ran this branch locally before `2026_09_03_100000` was amended needs a fresh
migrate.** Laravel's `migrations` table keys a run on filename, not on content, so an
already-applied copy of this migration is never re-run once the file changes underneath it.
An earlier revision of it did not add `groups.legacy_slug` at all; a database migrated under
that revision simply has no such column, and the failure shows up later and unhelpfully — at
the first legacy-slug lookup or slug rename, as a raw `column "legacy_slug" does not exist`,
not at migrate time. `migrate:rollback` does not fix it either: `down()` on the file as it
exists *now* tries to drop a column and unique index that were never added on that database,
which fails — Postgres runs each migration in its own transaction, so the failure aborts
atomically rather than leaving a half-applied schema, but the instance stays on the stale
revision either way. The remedy is a fresh migrate (`php artisan migrate:fresh`, only ever
against your own local/test database, never with `--env` against a shared one), not a
rollback-and-reapply.

A companion migration, `2026_09_03_100100_add_index_to_groups_slug.php`, adds back a plain
index on `groups.slug` alone (the composite `(organization_id, slug)` index cannot seek on
`slug` by itself). It was introduced for the legacy lookup, which at the time matched `slug`
directly; that lookup now seeks `legacy_slug` and its own unique index. What still needs the
plain index is the bare-slug namespace check — `UnclaimedSlug::byRegistry()` on every
organization create and slug edit, and the setup wizard's organization-slug derivation.

**Changing either slug breaks client configurations pointing at the old address, and there is
no alias for the old slug.** Changing a registry's own slug moves only that registry's `/r/`
address. Changing an organization's slug moves the `/r/` address of *every* registry that
organization owns, since the organization segment is the first half of all of them; a
registry on a custom domain keeps working under that domain unchanged, and only its `/r/`
address moves. Both edit dialogs (`resources/js/pages/admin/groups/Show.vue`,
`resources/js/pages/admin/organizations/Show.vue`) show the affected address(es) — built
server-side from `RegistryUrl`, never assembled in Vue — and ask for confirmation before
submitting, precisely because there is nothing to redirect a client back from once it
happens. Three methods feed those dialogs, one per shape of question: `canonical()` for the
registry's current address, `pattern()` for its "and this is what it becomes" preview (the
organization segment filled in, the registry segment left open), and `template()` for the
organization dialog and the create sheet, which have no single address to show and leave
both segments open.

**Upgrade note for API clients.** `Api\V1\GroupController::update()` persists a submitted
`slug` field (`$group->update([..., ...$request->safe()->only('slug')])`); before this branch
`UpdateGroupRequest` did not validate `slug` at all, so a `PUT` that included it had the field
silently ignored. A client that does a `GET` then `PUT`s the whole body back — a common
pattern for a script that fetches, edits one field, and saves — will now move the registry's
`/r/` address the moment it replays a stale cached `slug` value from an earlier `GET`. This is
silent for the operator (the request succeeds, nothing errors) and loud only for whatever
`composer.json`/`.npmrc`/`pip.conf` was still pointed at the old address.

### Storage

The artifact storage (`local` or S3/MinIO) is configured by the operator admin and is treated
as trusted infrastructure. Two deliberate properties:

- The S3 **endpoint** is not filtered against internal addresses — an internal MinIO on the
  container network is the normal case. Since only the highest-privileged operator admin sets
  this configuration, this is an accepted residual risk (no lower-privileged actor can
  influence the endpoint).
- A broken S3 configuration can interrupt downloads (the `artifacts` disk throws on errors).
  Use the built-in connection test before saving.

### Logs

**In the Docker deployment the application does not write a log file at all.** `app`,
`worker`, `scheduler` and `reverb` each set `LOG_CHANNEL=stderr` in `docker/compose.yaml`,
so everything Laravel logs goes to the container's stderr and is read with `docker compose
logs -f app` or from the container's log view in Portainer.

| Where | Retention | Set in |
| ----- | --------- | ------ |
| Container stderr → Docker `json-file` | 10 MB × 5 files per container (~50 MB) | `logging:` in `docker/compose.yaml` |
| Local install (`storage/logs/laravel-YYYY-MM-DD.log`) | `LOG_DAILY_DAYS`, 14 days | `config/logging.php`, `.env` |
| Test suite (`storage/logs/testing-YYYY-MM-DD.log`) | `LOG_TESTING_DAYS`, 3 days | `phpunit.xml`, `config/logging.php` |

Two things this replaces, both of which were real:

- **A log file in a container is deleted by the deploy that makes you want to read it.**
  Only `storage/app` is a named volume (`artifacts`); `storage/logs` is not mounted, so a
  file channel wrote into the container's writable layer. It grew unbounded for the life of
  the container and Watchtower then destroyed it on the next image pull — precisely when an
  operator is reconstructing an incident. Mounting a volume for it would have fixed the
  destruction but not the growth, and would have put the logs somewhere you have to shell in
  to read.
- **Docker's own default is unbounded too.** The `json-file` driver with no options appends
  to `/var/lib/docker/containers/<id>/<id>-json.log` forever. Redirecting the app to stderr
  without capping the driver just moves the disk filler one layer out, so every service in
  the stack — Postgres and Redis included — declares `logging:` limits.

**To change it:**

- *Keep more or less output:* `max-size` / `max-file` under `logging:` in the stack file.
  Raise `max-file` for a longer window, `max-size` if single entries are large (stack traces
  are). Both are per container.
- *Change verbosity:* `LOG_LEVEL` in `docker/.env`. It defaults to `debug`; `info` is a
  sane production floor.
- *Ship logs elsewhere:* set the Docker `logging.driver` per service (`syslog`, `gelf`,
  `journald`, …), or point `LOG_CHANNEL` at `papertrail`/`syslog` in `config/logging.php`.
  Do not point it back at `single` or `daily` in a container, for the reason above.

Locally there is no container, so `config/logging.php` decides. Its default is `daily`, not
Laravel's stock `single` — `single` writes one file nothing ever rotates, which is how this
repository's own `storage/logs/laravel.log` reached 142 MB. Nothing prunes a file that was
already written under the old default; delete it by hand (`rm storage/logs/laravel.log`)
once, and rotation takes it from there.

The test suite has its own channel and its own file. It used to fall through to the default
one and append to the log a developer reads, and it dominated it — roughly 117k `testing.*`
records against 100 real `local.*` ones, because a full run is ~1500 tests and many drive
failure paths on purpose. It is routed rather than silenced: a test that fails for a reason
its assertion cannot show you is diagnosed from that log.

`tests/Unit/ContainerLoggingTest.php` holds all of this together — it fails if a service is
added without log limits, if an application service starts writing to a file inside its
container, if the local default stops rotating, or if the suite is pointed back at the
developer's log.

### Session and cache identity across upgrades

Three values decide whether a framework upgrade is invisible to the people using the
instance or reads as an outage, and all three used to be *derived* from `APP_NAME` rather
than written down:

| Variable       | Value            | What changing it does                                     |
| -------------- | ---------------- | --------------------------------------------------------- |
| `SESSION_COOKIE` | `kontorfix_session` | Renaming it logs out every signed-in user, mid-session. |
| `CACHE_PREFIX`   | `kontorfix_cache_`  | Renaming it orphans the cache; the instance comes back cold and re-fetches from its upstreams. |
| `REDIS_PREFIX`   | `kontorfix_database_` | Same, for everything else Redis holds under the application prefix. |

Laravel 13 changes the framework's own derivation of the **two prefixes** from
`app_name_…` to `app-name-…` (`vendor/laravel/framework/config/cache.php` and
`config/database.php` now read `Str::slug(APP_NAME).'-cache-'` and `…'-database-'`). The
session cookie is *not* part of that change — the framework's base `config/session.php`
still derives `Str::snake(APP_NAME).'_session'`.

Neither reached this instance, because all three derivations live in this repository's own
published `config/cache.php`, `config/database.php` and `config/session.php`, which win over
the framework's base config. That is a thin guarantee to rely on — a later config sync would
flip it silently — so the three values are now pinned in `.env.example` and
`docker/.env.example` instead of derived.

**They no longer follow `APP_NAME`.** Renaming the instance, or pointing a second instance
at the same Redis, means setting all three per instance; two instances sharing a prefix
share each other's cache entries and session records.

`SESSION_SERIALIZATION` is the same shape of decision. `json` is the stronger format — it
cannot instantiate a PHP object on read, so a writable session store stops being an
object-injection primitive — but `php` and `json` cannot read each other's payloads, so
switching invalidates every session exactly once. It is pinned to `php`, which is what
every existing install already runs. Moving to `json` is worth doing; do it as its own
announced change, not folded into an upgrade.

## Login guessing

`POST /login` guarantees one property: past a free allowance, the instance answers at most
four penalised guesses per five seconds — about 0.8 per second — regardless of how many
source addresses or concurrent connections the caller brings, and no anonymous traffic can
stop an account holder from signing in from a browser they have used before.

Three counters and one admission rule (`App\Http\Requests\Auth\LoginRequest`):

| Counter | Key | Effect |
|---|---|---|
| 5 / 60 s | (email, IP) | refuses outright — burning it costs the caller their own address |
| 10 free / 15 min | account, any address | sets a progressive hold, 500 ms per failure, capped at 5 s |
| 20 free / 15 min | source address, any account | same hold, credential-stuffing dimension |

The admission rule is what makes the hold a bound rather than a speed bump. A request that
owes a penalty and comes from a browser this account has never signed in from must claim
one of four instance-wide slots *before* its password is compared, and is refused when they
are all taken. Refusing after the comparison would refuse nothing — the caller has their
answer either way — and refusing on the account counter alone would be an anonymous,
targeted lockout, which is what the first version of this control shipped. The tie is broken
by `App\Services\Auth\KnownClients`: an encrypted, `httpOnly`, one-year cookie holding a
keyed digest per account that every completed authentication adds to (`RememberKnownClient`,
on the `Login` event, so passkey, OIDC, two-factor and wizard sign-ins all mark it too). It
grants nothing on its own — only a place in the queue.

**Who this can deny, and their way back.** A *first* sign-in from a new browser while an
attacker is saturating the queue against that same account is refused. That is the price of
the bound and it costs the attacker continuous traffic to sustain. It is not a dead end:
completing a password reset also marks the browser, and `POST /reset-password` is throttled
per source address only (see the `password-reset-complete` limiter), so it is the one
recovery path an attacker flooding the account cannot deny.

**What is written.** `App\Listeners\LogAuthenticationEvent` turns `Failed` into
`Authentication failed.` (guard, user id, addressee, IP, path — never the credentials, which
carry the submitted password whenever the framework's own `Auth::attempt()` raises the
event) and `Lockout` into `Authentication throttled.`, deduplicated to one line per
(address, target) per minute so an anonymous caller cannot drive one write per request.
That is what the argument below rests on: what the application declines to refuse, it at
least reports.

**What is not bounded.** Guesses inside the free allowance are not paced, so an attacker
with unlimited addresses still gets ten tries per account per 15 minutes for free, and
credential stuffing — one guess against each of many accounts — is bounded only per source
address. Making the source counter refuse would close the second and is deliberately not
done: with `TRUSTED_PROXIES` set too broadly (its shipped default is documented as such)
every user collapses onto one address and that refusal becomes an instance-wide outage.
Edge rate limiting is the control for that dimension.

## Re-authentication and session invalidation

**What `password.confirm` covers.** Every route that hands the caller a long-lived bearer
credential, or that decides who may log in from now on, sits behind it: `settings/tokens`
and `settings/api-keys` (index, store and destroy), the whole two-factor enrolment group,
`settings/passkeys`, `portal/tokens`, `admin/tokens`, `admin/robots/{user}/keys`, and — via
`ConfirmPasswordOnEmailChange` — the address field of `PATCH /settings/profile`, because the
address is the account's recovery channel. The index pages are gated as well as the POSTs,
so the prompt happens on the way into the page rather than swallowing a submitted form.

Administration is otherwise deliberately **not** gated: the `super` group is one trust
boundary and gating a single configuration route in it would close nothing. The line is:
gate where a secret is handed out or where a change outlives the caller's access, not where
configuration is changed.

`users.email` is the second kind. It is the account's password-reset channel, so whoever
moves it owns that account afterwards and *keeps* it once their own access is revoked — the
attacker ends up holding the password. Both writers are therefore covered:

- `PUT|PATCH /admin/users/{user}` carries `ConfirmPasswordOnEmailChange`, which measures the
  change against the account being edited and engages only when the address actually moves;
  role, name, home organization and the super-admin flag stay ungated.
- `PUT /api/v1/users/{user}` **refuses** an address change outright. `AuthenticateApiKey`
  admits any non-GET on a `write` key and calls `Auth::setUser()`, while `RequirePassword`
  reads a session key that does not exist there, so no gate can ever apply on that surface.
  A leaked super-admin key would otherwise convert into permanent ownership of any account
  on the instance. Everything revocation *does* undo stays writable. Use the web UI to move
  an address.

**The window is session-wide and lasts fifteen minutes** (`auth.password_timeout`;
Laravel's own default is three hours). One confirmation unlocks *every* gated route until
it expires — opening `GET /settings/tokens` is enough to satisfy
`POST /admin/robots/{user}/keys` later in the same session — so the window's length is also
how long a stolen session rides a confirmation the owner made for an unrelated reason.
Three hours is most of a working day and was not defensible for that; fifteen minutes
covers the multi-step flows the gate actually spans (open the page, fill the form, submit)
and matches the decay window of the guessing counters. `AUTH_PASSWORD_TIMEOUT` (seconds)
moves it.

**One gate asks for less.** `ConfirmPasswordOnEmailChange` requires a confirmation made in
the last **five minutes**. Every other gated surface hands out something revocable; moving
the reset channel is the one gated action with no undo — it survives losing the session,
survives changing the password back, and survives revoking every credential the attacker
holds.

**Why the window is not scoped per action.** The obvious better answer is a separate stamp
per purpose, so opening the token page cannot satisfy an address change at all. It is not
implemented because `passkey.confirm` — the escape hatch that makes the gate usable for
accounts whose owner never knew a password — lives in `laravel/passkeys` and writes the
single `auth.password_confirmed_at` key itself. A per-purpose scheme would therefore either
lose that hatch or need a shim around vendor code that silently breaks on upgrade, and
inside a fifteen-minute window the ride it would prevent is already short. Individual
middleware narrowing its own window, as above, gets most of the benefit with none of that.

**Two ways to satisfy the gate without a password**, for accounts whose owner never knew
one (OIDC-provisioned, admin-invited): a passkey assertion with user verification
(`passkey.confirm`), and `POST /confirm-password/set-link`, which mails a set-password link
to the address stored on the account — never to one taken from the request.

**The two routes that prove the password inline reach the same hatch.**
`DELETE /settings/two-factor` and `DELETE /settings/profile` want the current password in
the payload, which for those accounts is a dead end — they could enable a second factor (a
passkey satisfies that gate) and never switch it off, and could never delete themselves.
Both now carry `ConfirmPasswordUnlessSubmitted`: submit a password and it is compared
exactly as before; submit none and the request goes to the confirmation screen. It asks for
a confirmation made in the last **five minutes**, not the shared fifteen, because these two
used to prove the password on the acting request itself. Both form requests keep an
implicit `requiredIf` behind the middleware, so a route that ever loses it falls back to
demanding the password rather than to accepting an empty field.

**Guessing at the gate is metered.** Every endpoint that compares a submitted string against
the session owner's password hash — `POST /confirm-password`, `DELETE /settings/two-factor`,
`PUT /settings/password`, `DELETE /settings/profile` — goes through
`App\Services\Auth\PasswordAttemptLimiter` and shares two counters: 6 failures per source
address and 20 per account, both over 15 minutes, with a `Failed` event per miss. Both
refuse *before* the comparison — a refusal issued afterwards bounds nothing, since the
caller learns whether the guess was right either way. The account counter is the
address-independent half: without it, an attacker past the per-(user, IP) bucket simply
moves to the next source address, because sessions are not pinned to one.

Unlike `POST /login`, a pre-comparison refusal is safe here: all four routes require a
session **for the account being guessed at**, so the account bucket can only be filled by
the owner or by somebody who already holds the owner's session — never anonymously and
never by another account. The owner's cost while that is happening is up to 15 minutes with
no password confirmation (no new tokens, no two-factor change, no self-deletion); the way
out is a password reset, which evicts the attacker's session along with everything else.

**What a password change or reset invalidates, and what it does not.** Changing the hash
evicts every other web session (`AuthenticateSession` pins each session to the hash it was
created under, and `PUT /settings/password` additionally re-issues the recaller cookie for
the device doing the change). It does **not** revoke registry tokens, API keys or passkeys.
That is deliberate: they are named credentials the user can see and revoke individually,
minting them requires re-proving the password, and registry tokens in particular are machine
credentials wired into CI — destroying them on a routine rotation would turn a password
change into a build outage. A user who believes a credential leaked revokes it directly.

`AuthenticateSession` does not pin a session whose account holds no password hash at all.
The only account shape that reaches that state is a robot (`POST /admin/robots`), and a
robot is refused an interactive session both at login and, by `RejectRobotWebSession`, on
every subsequent request — so there is no session for the fail-open to fail open on. It is a
property worth re-checking if a second writer of a null password is ever introduced.

## Failure-digest notifications

Background failures (a `packages:resync` that cannot reach a repository, an outgoing
webhook delivery that exhausts its retries, …) are recorded as they happen
(`App\Listeners\RecordNotificationEvent`, into `notification_events`) and mailed later in a
periodic digest (`App\Jobs\SendNotificationDigest`) rather than one-at-a-time — see
`App\Support\DigestSummary` below for why a batch, not a stream.

**Exactly once, never silently dropped, one bad recipient does not block the rest.** A
`notification_events` row is marked `notified_at` only *after* the mail carrying it has
actually been sent (`SendNotificationDigest::digestFor()` marks rows from the recipients
loop, once `Mail::send()` has returned). The send is wrapped in its own `try`/`catch`: a
mailer that throws for one recipient (an SMTP `550` at `RCPT TO`, a timeout, …) is logged
and skipped, and the loop moves on to the next recipient rather than aborting the whole run.
Rows a failed send was trying to report stay `notified_at = null`, so the next scheduled run
retries exactly them — the backlog survives a mail outage instead of being consumed by the
attempt that failed to deliver it, and a recipient who *did* receive the mail is never
re-sent it because an unrelated recipient's mailbox rejected delivery. `$reported` is only
flushed once, after the whole recipients loop — not per recipient — and the flush chunks its
`whereIn` update at 1000 ids, comfortably under PostgreSQL's ~65535 bind-parameter limit, so
a large backlog cannot make the marking update itself throw.

The same "stays pending, not consumed" property covers subscription gaps: an event whose
type no *enabled* recipient currently subscribes to is never marked `notified_at` either
(`digestFor()` only marks the events that were actually mailed to someone), so it stays in
the table indefinitely. Adding a recipient for that event type later produces a non-empty
first digest — the backlog that accumulated while nobody was subscribed — rather than
silence, which is what would happen if unreported rows were treated as consumed the moment
they were considered.

Only *reported* rows are ever deleted, and only once they are old:
`NotificationEventRecord::prunable()` (the model is `MassPrunable`) covers rows with
`notified_at` set more than 30 days ago. An unreported row is explicitly excluded from that
scope, for the same reason it is never marked in the first place — deleting it would
silently discard the exact backlog the "later recipient still sees it" rule exists to
preserve.

**Why the digest folds instead of listing.** `packages:resync` is scheduled hourly
(`routes/console.php`), so a single repository that has been unreachable for a day produces
24 near-identical failure rows by the time the next digest runs. `DigestSummary::fold()`
collapses same-(`type`, `subject`) events into one `DigestLine` — a count and the newest
message — before the digest is rendered, so a broken repository shows up as one line with
"24×", not 24 copies of the same sentence. A digest that lists instead of folds is the kind
of mail people learn to filter away rather than read.

**Per-organization cadence.** `organizations.notification_cadence` (`'hourly'` / `'daily'` /
`'off'`, set from the organization's admin page) controls how often
`SendNotificationDigest` considers an organization due: `'daily'` compares
`last_digest_sent_at` against `now()->subDay()`, anything else (including the default,
`'hourly'`) against `now()->subHour()`, and a null `last_digest_sent_at` is always due.
`'off'` organizations are excluded by the job's query before that comparison ever runs — set
per organization, it silences the mail regardless of how many enabled recipients exist,
because the query that finds due organizations never selects it in the first place.

`last_digest_sent_at` is stamped with the run's *start* time (`handle()` captures `now()`
once, before iterating organizations, and every `digestFor()` call in that run reuses it),
not the time the run finishes. Stamping the finish time would make the gap the next run's
`isDue()` sees equal to the cadence *minus* however long synchronous mail sending took —
sending is rarely free, so a "due" org would almost never actually be due, and the effective
cadence would drift outward run after run. Stamping the start time keeps the gap equal to
the cadence regardless of how long sending took.

Concurrent execution is prevented by `SendNotificationDigest` implementing
`ShouldBeUnique`, not by `Schedule::job(...)->withoutOverlapping()` in `routes/console.php`
— see the comment there for why that call alone would not be enough for a queued job.

### A Pest gotcha: `toThrow(SomeInterface::class)` does not check `instanceof`

Found while writing this branch's tests, worth its own note because the failure mode is
silent. Pest's `toThrow()` only performs an `instanceof` check when the class you pass it is
**concrete and instantiable**. For an interface (or an abstract class), `class_exists()`
returns false internally, and Pest falls back to treating the argument as a plain string —
it asserts that the thrown exception's **message** contains that string as a substring.

Concretely, `expect(fn () => ...)->toThrow(Throwable::class)` does not assert "throws
something"; it asserts that `get_message()` on whatever was thrown contains the literal text
`"Throwable"`. That assertion passes or fails for reasons that have nothing to do with the
exception's type — a `RuntimeException('caught a Throwable during sync')` satisfies it, and
a `TypeError` with an unrelated message does not, regardless of whether either is in fact a
`Throwable`.

Always pass a concrete, instantiable class (`RuntimeException::class`,
`App\Exceptions\SyncFailedException::class`, …) when the intent is a type check. Reserve the
string form of `toThrow()` for when a message substring genuinely is what you mean to
assert.

## Known residual risks / follow-ups

Deliberately classified as low and documented in the security audit (non-blocking):

- **An empty `KONTORFIX_OCI_SWEEP_BLOB_LIMIT` silently disables storage sweeping.**
  `config/kontorfix.php` reads `(int) env('KONTORFIX_OCI_SWEEP_BLOB_LIMIT', 1000)`, so an
  env var that is PRESENT but empty casts to `0` — and the `1000` fallback inside
  `SweepOciStorage::handle()` is dead code, because the config key always exists. Every
  scheduled sweep then removes nothing, permanently, with no error anywhere while storage
  grows. Current behaviour is pinned by `tests/Feature/Oci/SweepOciStorageJobTest.php`,
  explicitly as *is* rather than *should*. Hardening it is a behaviour change: either treat
  `0` as "not configured" and fall back, or surface it on the operator health page the way
  the `TRUSTED_PROXIES` check does.
- **Org licences: the console shows a narrowing only AFTER it is saved.** The spec
  (`2026-09-14-org-level-package-licences-design.md`, §Risks) argues the one-directional
  guard is acceptable because "the UI must show that before saving, not after" — as built,
  the package page renders `emptied_by_licence` on the next load, and the customer page
  carries no registry information at all. That page is where a single edit narrows several
  registries at once, so it is the one that most needs the preview.
- **Org licences: a licence-only package is invisible in the customer portal.**
  `PortalPackages::for()` walks the organization's groups, so a package reachable only
  through `/o/` has no entry. The customer collects their organization-wide token from that
  very portal but cannot see there what they are licensed for.
- **Org licences: `attachPackages()` bypasses the licence guard.**
  `GroupController::attachPackages()` writes `group_package` directly rather than through
  `AssignmentWriter`, so under an EXPIRED licence `assign()` refuses while "add packages to
  registry" accepts. The row serves nothing (`boundsFor()` returns null), so this widens no
  access — but the rule holds at two of the seven write paths rather than all of them.

- **Git credentials embedded in `repository_url`** are an `encrypted` cast since
  2026-09-15, matching `repository_token` beside it; `git`'s argv and the mirror's
  `remote.origin.url` were closed earlier. The credential still lives IN the URL rather than
  in its own column, so the console's redact-and-resubmit round-trip and the redaction on
  read paths both remain — awkwardness, not exposure. Moving it into `repository_token`
  would need username and provider columns for the inline path, or non-GitHub remotes start
  authenticating as `x-access-token`.
- **Open self-registration:** `/register` allows creating a `member` account without an
  organization (which sees nothing in the portal). For a closed instance, `/register` can be
  gated or disabled — it is disabled by default. The endpoint carries `throttle:5,1` per
  source address: it performs a bcrypt-12 hash, inserts a row and sends mail per request.
- **OIDC email linking:** auto-linking across multiple enabled identity providers for member
  accounts — relevant only with multiple, partly untrusted IdPs, and now confined to the
  provider's own organization (a provider with no `default_organization_id` may not link by
  email at all). The address is now one
  identity whatever its case: a unique partial index on `lower(users.email)`, a
  case-insensitive uniqueness check on every write path, and an oldest-first order in the
  resolver. An instance that already held two case-variant addresses gets a *non-unique*
  index instead of a failed deploy, with the addresses named in the log and on the operator
  health page; `php artisan users:enforce-email-uniqueness` installs the unique one once
  they are resolved.
- **API existence oracle:** route model binding runs before the key auth; non-existent
  `{id}` routes return 404 instead of 401. Low value due to non-enumerable UUIDs.
- **API docs in `local`:** `/docs/api` is ungated in the `local` environment (development).
  Set `KONTORFIX_API_DOCS_ENABLED=false` on an instance that does not need the browser. The
  renderer itself is no longer third-party at runtime: Scramble's view is published under
  `resources/views/vendor/scramble` and Stoplight Elements is bundled by Vite, so nothing on
  the page is fetched from a CDN. When Scramble is upgraded, diff its `docs.blade.php`
  against the published copy.
- **API keys minted from an API key:** `POST /api/v1/me/api-keys` cannot carry
  `password.confirm` (the gate reads a session key; `/api/v1` is stateless). A successor may
  be neither wider nor longer-lived than its parent, and a parent with no expiry falls back
  to `KONTORFIX_API_KEY_SUCCESSOR_MAX_TTL_DAYS` (90 days) so the chain ends rather than
  renewing itself — the console form behind `password.confirm` is unaffected and still mints
  perpetual keys. `KONTORFIX_API_KEY_MAX_TTL_DAYS` remains the instance-wide ceiling and now
  also applies to keys issued to robot accounts from the console.
- **No throttle on the registry protocol routes:** a cold `composer install` or `npm ci`
  legitimately issues one request per dependency at once, so any limit low enough to matter
  would break CI. What is bounded is the *work*, not the requests: the proxy cache enforces
  its per-artifact byte cap while the artifact streams; a per-artifact fetch lock collapses
  concurrent misses for one coordinate into a single upstream fetch; the cache evicts to make
  room instead of degrading to permanent pass-through when its budget is reached; and the
  Composer dist build holds a per-archive lock. Note that the byte budget bounds disk, not
  work — an artifact over `KONTORFIX_UPSTREAM_CACHE_MAX_ARTIFACT_BYTES` is served and never
  cached, so setting that value below what your upstreams actually ship leaves those
  coordinates permanently in pass-through, bounded only by the fetch lock.
- **Inline git credentials:** `packages.repository_token` is bound to the authority
  (host *and* port) it was entered for, and `packages.repository_url` is redacted on every
  read path including the activity log. A package whose recorded destination no longer
  matches its URL syncs unauthenticated and fails visibly; re-entering the token rebinds it.
- **JWKS cache:** OIDC reloads the JWKS on each callback (performance/robustness, not a
  security issue).
