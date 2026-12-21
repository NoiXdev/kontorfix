# Kontorfix user docs and scripted screenshots: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kontorfix becomes a product on docs.noix.dev. The docs have four groups (Administration,
Handbook, Customer portal, Reference), and their screenshots come from a re-runnable script fed by
a demo seeder.

**Architecture:** kontorfix gets a `DemoSeeder` and a Playwright script. The script seeds an
isolated database, serves the app against it, signs in as the demo admin and the demo customer,
and writes PNGs into noix-docs. noix-docs gets `src/content/docs/kontorfix/` with images in
`src/assets/kontorfix/`, a topic in `astro.config.mjs` and an entry in `src/data/products.ts`.

**Tech Stack:** Laravel 13 / Pest / DDEV (Postgres) in kontorfix. Node and Playwright on the host.
Astro Starlight in noix-docs.

**Spec:** `docs/specs/2026-12-21-user-docs-and-screenshots.md` (kontorfix repo). Read it first,
especially the anti-goals and "Calls made after the builder check".

## Global Constraints

- **Language.**
  - Docs are English. The UI is German.
  - A UI label is quoted as shown, in italics, with an English gloss on its first use on a page:
    *Speichern* (Save). Later uses on that page give the German label only.
- **Version.** The docs describe current `main`. The installation page names the next release as
  the minimum version, written as `0.16.0`. If the owner picks another number, it is changed in one
  place before merge.
- **Screenshots.**
  - Viewport 1280×800, device scale factor 2.
  - Light mode, sidebar expanded.
  - Fictional data only. Every secret on screen is a demo value.
- **Isolation.** A screenshot run never changes `.env` or the developer's normal database. That
  holds when the run fails, too.
- **Facts.**
  - Every claim comes from the kontorfix repo: code, `docs/*.md`, `docker/`, config. Nothing is
    written from memory.
  - The customer-portal setup snippets match `resources/js/pages/portal/Setup.vue` and what it
    renders.
- **Public copy.** `products.ts` and the start-page entry name no implementation stack (no
  Laravel, Vue, Inertia, Playwright). Pages inside the guide may name env vars, Docker and
  Postgres.
- **noix-docs page rules.**
  - Each page has a `title`, a one-sentence `description` and a `sidebar.order`.
  - Internal links must resolve.
  - Images are imported via `astro:assets` `<Image … densities={[1, 2]} />` with real alt text, as
    Shotix does.
- **kontorfix.**
  - Pest for new PHP logic, run serially.
  - Pint, Larastan and ESLint clean.
  - Every command runs through DDEV, except Playwright, which runs on the host.
- **Git.**
  - Conventional Commits. Body lines ≤ 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Branches.**
  - kontorfix: `feat/user-docs-screenshots` off `main`.
  - noix-docs: a worktree at `../noix-docs-kontorfix` on `docs/kontorfix` off `origin/develop`.
    The main noix-docs checkout has uncommitted Radarix changes that must not be touched.
- **Merging.** No merging, pushing or PR without the owner's word. kontorfix `main` takes no merge
  commits (fast-forward only).

## Review Focus

1. **The run fails halfway**, through a bad selector, a timeout or Ctrl-C. `.env` and the normal
   database must be exactly as before. Pinned in Task 2, Step 6.
2. **The seeder runs on a database that already has users, or outside local/testing.** It must
   refuse with a clear message and write nothing. Pinned in Task 1's tests.
3. **The demo customer signs in.** They land in the portal with packages visible, not on
   "no organization" or "portal disabled". The demo admin signs in without a 2FA challenge.
   Pinned in Task 1's tests (account state) and Task 2, Step 5 (portal shot exists and is not the
   empty state).
4. **A screenshot shows a real or reusable secret,** for example a token-created dialog. The
   value on screen must be a demo value, and nothing on screen may come from the developer's own
   data. Pinned in Task 3, Step 2 (look at every image).
5. **The portal snippets drift from the real setup page.** Composer, npm, pip and Docker config in
   the docs must match `portal/Setup.vue`. Pinned in Task 7, Step 2.

---

### Task 1: DemoSeeder

**Files:**
- Create: `database/seeders/DemoSeeder.php`
- Test: `tests/Feature/Console/DemoSeederTest.php`

**Interfaces:**
- Produces:
  - `Database\Seeders\DemoSeeder`, run with `php artisan db:seed --class=DemoSeeder --force`.
  - Demo admin `admin@demo.example` / `demo-password`, role Admin, in the operator org, email
    verified, no 2FA.
  - Demo customer user `portal@demo.example` / `demo-password`, in a customer org with
    `portal_enabled = true` and at least one registry holding packages.
  - Constants `DemoSeeder::ADMIN_EMAIL`, `DemoSeeder::CUSTOMER_EMAIL` and
    `DemoSeeder::PASSWORD` for the script and tests.

Follow `E2eSeeder` for style: the environment guard, `forceFill` for `email_verified_at`, and
`repository_url` written straight to the model. Fake the queue in tests (see the
`E2eSeederTest` header), because the seeder must not dispatch sync jobs at all. Packages get
their versions and sync state written directly.

- [ ] **Step 1: Write the failing tests** in `tests/Feature/Console/DemoSeederTest.php`:
  - `it('refuses to run outside local and testing')`: with `app()->detectEnvironment(fn () => 'production')`,
    seeding throws `RuntimeException` and `User::count()` stays 0.
  - `it('refuses to run on a database that already has users')`: create one user, then seeding
    throws `RuntimeException` with the message containing `empty database`, and `Organization::count()`
    is unchanged.
  - `it('seeds a demo world that covers every screen in the docs')`: after seeding:
    - one operator org and `>= 3` customer orgs, at least one with `portal_enabled = false`;
    - packages of all four `PackageType` cases;
    - every `SyncStatus` case present on at least one package;
    - every package has `>= 2` versions;
    - `>= 1` domain;
    - `>= 2` upstreams, one disabled;
    - `>= 1` mirror source, webhook with deliveries, notification recipient and retention policy;
    - `>= 1` registry token and API key.
  - `it('creates sign-in ready demo accounts')`:
    - the admin is verified, has role Admin and no two-factor secret, and
      `Hash::check(DemoSeeder::PASSWORD, …)` is true;
    - the customer user belongs to a portal-enabled org, and that org has at least one registry with
      `>= 1` package.
  - `it('dispatches no sync jobs')`: `Queue::assertNothingPushed()`.
- [ ] **Step 2: Run them and see them fail.**
  `ddev exec "php artisan test --filter=DemoSeederTest"`. Expected: FAIL, class not found.
- [ ] **Step 3: Implement `DemoSeeder::run(): void`.**
  - Use fictional German small-business names for the operator agency and the customers.
  - At least one customer licence ends within 14 days of `now()`, and all dates are relative to
    `now()`.
  - Give one registry a custom domain.
  - Activity entries should fill the activity log page, with at least 10 rows.
  - Print the two logins and nothing else secret. Tokens get generated demo values and are not
    printed.
- [ ] **Step 4: Run the tests until they pass.** Then run the full gate:
  - `ddev exec "php artisan test"` (serial), green;
  - `vendor/bin/pint --test`, clean;
  - `vendor/bin/phpstan analyse`, `[OK] No errors`.
- [ ] **Step 5: Commit** `feat(seed): add a demo seeder for screenshots and local demos`.

### Task 2: Screenshot script

**Files:**
- Create:
  - `scripts/screenshots/shots.mjs` (the shot list);
  - `scripts/screenshots/run.mjs` (the runner);
  - `scripts/screenshots/shots.test.ts` (Vitest).
- Modify:
  - `package.json`: devDependency `playwright`, and the script
    `"docs:screenshots": "node scripts/screenshots/run.mjs"`.
  - `docs/development.md`: a new "Documentation screenshots" section.
- Possibly modify: `.ddev/` (a `config.screenshots.yaml` with `web_extra_exposed_ports`, if that
  is the isolation chosen) and `.dockerignore`, if the DockerignoreTest asks for it.

**Interfaces:**
- Consumes: `DemoSeeder` and its constants (Task 1).
- Produces:
  - CLI: `npm run docs:screenshots -- [--out <dir>] [--only <name,…>]`. The default `--out` is
    `../noix-docs/src/assets/kontorfix/`.
  - Shot entries: `{ name: string, as: 'admin' | 'customer', url: string, steps?: Step[], crop?: string }`.
    - `name` is kebab-case and becomes `<name>.png`.
    - `url` is a path starting with `/`.
    - `crop` is a CSS selector.
    - `Step` is one of `{ click: selector }`, `{ waitFor: selector }` or `{ scrollTo: selector }`.
  - Exported `validateShots(shots): string[]`, which returns error messages (empty means valid).
- **Isolation (builder's choice, verified in Step 6).** The run uses a database of its own, for
  example `kontorfix_screens` created in the DDEV Postgres.
  - Order: `migrate:fresh --seed --seeder=DemoSeeder` against it, a production asset build, then
    an app process serving that database on its own port.
  - Configuration comes through process environment or a generated, git-ignored env file. Never
    write to `.env`.
  - Teardown runs in `finally` and on SIGINT. It stops the process and drops the database.

- [ ] **Step 1: Write the failing Vitest tests** for `validateShots`:
  - the real list is valid;
  - a duplicate `name` gives an error;
  - a `url` without a leading `/` gives an error;
  - an `as` other than admin or customer gives an error;
  - the real list has `>= 1` customer shot whose `url` starts with `/portal`.
- [ ] **Step 2: Run them and see them fail.** `ddev exec "npx vitest run scripts/screenshots"`.
- [ ] **Step 3: Write `shots.mjs` and `validateShots`.** The shot list covers every page in the
  spec's outline that the UI has. Each row below names the `resources/js/pages` file to find the
  route:
  - dashboard;
  - packages: index, show, create, Docker tags;
  - groups: index, show (registries);
  - organizations: index, show (customers, licences, portal);
  - tokens: index, create;
  - settings: access tokens, API keys;
  - upstreams, mirror sources, webhooks, notification recipients;
  - retention;
  - status, activity;
  - admin: system, mail, storage, OIDC;
  - setup wizard, login;
  - settings: two-factor, passkeys;
  - portal: packages, package, registries, registry, setup.
- [ ] **Step 4: Write `run.mjs`.**
  - Parse the args, then validate and exit non-zero on errors.
  - Set up the isolated stack.
  - Use Playwright Chromium: viewport 1280×800, `deviceScaleFactor: 2`, `colorScheme: 'light'`.
  - Use one context per role, signed in through `/login` with the demo logins.
  - For each shot: run its steps, wait for the network to go idle, then take a full-page shot or
    `locator(crop).screenshot()`.
  - Write `<out>/<name>.png`.
  - Print one line per file.
- [ ] **Step 5: Run it** with `npm run docs:screenshots -- --out /tmp/kfx-shots`. Expected:
  - one PNG per shot;
  - `portal-packages.png` shows package rows, not an empty state;
  - the dashboard shot shows all four sync states.
  - Open a handful and look.
- [ ] **Step 6: Prove the isolation.**
  - Before the run, record `shasum .env` and the normal DB's `select count(*) from users` and
    `from packages`.
  - Run it once with `--only` naming a shot whose selector does not exist, so it fails.
  - Run it once and press Ctrl-C mid-run.
  - After both: the hashes and counts are identical, no app process is left on the port, and the
    screenshots database is gone.
- [ ] **Step 7: Write the `docs/development.md` section:** what it does, the command, `--out`,
  `--only`, and that it needs Playwright's Chromium (`npx playwright install chromium`).
- [ ] **Step 8: Run the gate.** Vitest, ESLint and Pest serially (the DockerignoreTest is in
  it), all green.
- [ ] **Step 9: Commit** `feat(docs): add a scripted screenshot run for the user docs`.

### Task 3: First screenshot run and README

**Files:**
- Create:
  - the noix-docs worktree `../noix-docs-kontorfix` (branch `docs/kontorfix` off
    `origin/develop`);
  - `docs/screenshots/{dashboard,package,portal-setup}.png` in kontorfix.
- Modify: `README.md` (the "Screenshots" section).

- [ ] **Step 1: Run** `git -C ../noix-docs worktree add ../noix-docs-kontorfix -b docs/kontorfix origin/develop`,
  then `npm ci` there.
- [ ] **Step 2: Run** `npm run docs:screenshots -- --out ../noix-docs-kontorfix/src/assets/kontorfix`.
  Open every image. Check for a real name, a real token, a stray error toast or a half-loaded
  state. Fix the shot or the seeder and re-run until none is left.
- [ ] **Step 3: Copy the three README images** to `docs/screenshots/`. Replace
  "_Screenshots coming soon._" with the three images, each with alt text and a one-line caption.
  The copy follows the README's public tone, with no stack names. Check that the DockerignoreTest
  stays green, since `docs/` is already handled.
- [ ] **Step 4: Commit in kontorfix**
  `docs(readme): add screenshots of the dashboard, a package and the portal setup`.
  The noix-docs images are committed with the pages that use them, in Tasks 4 to 8.

### Task 4: noix-docs product scaffold and introduction

**Files (all in `../noix-docs-kontorfix`):**
- Modify:
  - `src/data/products.ts`: a new entry after `pulsix`;
  - `astro.config.mjs`: a new topic.
- Create: `src/content/docs/kontorfix/admin/introduction.md(x)`.

**Interfaces:**
- Produces:
  - Folders `kontorfix/admin/{installation,configuration}/`, `kontorfix/guide/`,
    `kontorfix/portal/` and `kontorfix/reference/`.
  - Topic labels "Administration" (with the subgroups "Installation" and "Configuration"),
    "Handbook", "Customer portal" and "Reference", autogenerated per folder like the Pulsix topic.
    Topic `link: '/kontorfix/admin/introduction/'`.

- [ ] **Step 1: Add the `products.ts` entry.**
  - `slug: 'kontorfix'`, `name: 'Kontorfix'`.
  - `tagline: 'Your private packages, your customers, one place. On your server.'`
  - `category: 'selfhosted'`.
  - `runsOn: 'Your own server with Docker · Composer, npm, pip, Docker'`.
  - Links:
    - Administration → `/kontorfix/admin/introduction/`
    - Handbook → `/kontorfix/guide/getting-started/`
    - Customer portal → `/kontorfix/portal/signing-in/`
  - `repo: 'https://github.com/NoiXdev/kontorfix'`.
  - `site: \`${SITE}/en/projects/kontorfix\``.
  - No `lang`.
- [ ] **Step 2: Add the topic** in `astro.config.mjs`, modelled on the Pulsix topic.
- [ ] **Step 3: Write the introduction.** It says what Kontorfix is, who the three readers are and
  where each one starts. It includes the dashboard screenshot and a short "UI language" note
  explaining the German labels and English glosses convention.
- [ ] **Step 4: Run the checks.** `npm run check` gives 0 errors. `npm run build` passes, except for
  link errors to the three entry links from Step 1, which later tasks create. If the validator
  fails the build on them, point those links at the introduction for now, and give them their
  real targets in the task that creates the page.
- [ ] **Step 5: Commit**
  `docs(kontorfix): add Kontorfix as a product with its introduction`.

### Task 5: Administration pages

**Files:** `src/content/docs/kontorfix/admin/**`, together with the images they import.

Pages, from the spec outline:
- `installation/`: `requirements`, `docker`, `first-setup`;
- `configuration/`: `system`, `mail`, `storage`, `oidc`, `retention`;
- `operations`: status page, activity log, queue and live updates, updating;
- `backups`;
- `security`.

Sources: `docker/`, `docs/development.md`, `docs/horizon-ops.md`, `docs/reverb-ops.md`,
`docs/oidc-setup.md`, `config/*.php` and `.env.example`.
- `requirements` names `0.16.0` as the minimum version, along with the published image name.
- `backups` follows the spec's call: database, storage and the app key, and how to restore them.

- [ ] **Step 1: Write the pages.** Each one gets its frontmatter (title, description,
  sidebar.order) and the screenshots that help a reader find something on screen.
- [ ] **Step 2: Fact pass.** For every env var, path, default and UI label, find its source line in
  kontorfix and fix anything that does not match.
- [ ] **Step 3: Run** `npm run check` and `npm run build`. Both green.
- [ ] **Step 4: Commit** `docs(kontorfix): add the administration guide`.

### Task 6: Handbook pages

**Files:** `src/content/docs/kontorfix/guide/**` and images.

Pages:
- `getting-started` (a dashboard tour);
- `packages` (Git source, private Git credentials (see `docs/private-github-repos.md`), Docker
  images and tags, sync states and failures, sharing);
- `registries` (paths and domains, assigning, availability windows, scan blocking);
- `customers` (organizations, licences, portal, inviting users);
- `tokens-and-api-keys` (registry tokens vs personal API keys, read vs publish, revoking);
- `upstreams-and-mirrors` (see `docs/git-mirror-python.md`);
- `webhooks-and-notifications`.

- [ ] **Step 1: Write the pages** with screenshots.
- [ ] **Step 2: Fact pass** against controllers, form requests, enums and the Vue pages. Every
  German label gets the gloss rule.
- [ ] **Step 3: Run** `npm run check` and `npm run build`. Both green.
- [ ] **Step 4: Commit** `docs(kontorfix): add the handbook for the team`.

### Task 7: Customer portal pages

**Files:** `src/content/docs/kontorfix/portal/**` and images.

Pages:
- `signing-in` (password, 2FA, passkeys);
- `packages-and-registries`;
- `access-tokens`;
- `composer`, `npm`, `pip`, `docker`.

These pages assume no admin knowledge. They never say "ask your admin to…" without saying what
to ask for.

- [ ] **Step 1: Write the pages** with screenshots, the portal setup shot included.
- [ ] **Step 2: Snippet check.** Each config snippet is compared line by line with what
  `resources/js/pages/portal/Setup.vue` renders for that type, using placeholder hosts and tokens.
  They must match.
- [ ] **Step 3: Run** `npm run check` and `npm run build`. Both green.
- [ ] **Step 4: Commit** `docs(kontorfix): add the customer portal guide`.

### Task 8: Reference pages and final checks

**Files:** `src/content/docs/kontorfix/reference/{rest-api,environment-variables,troubleshooting}.md`.

- `rest-api` summarises authentication, key kinds and main resources, then links to `/docs/api` on
  the install and to `https://github.com/NoiXdev/kontorfix/blob/main/docs/rest-api.md`. It is not
  a copy.
- `environment-variables` is built from `.env.example`, `config/*.php` and `docker/`.
- `troubleshooting` covers sync failures, token errors and mail.

- [ ] **Step 1: Write the pages and run the fact pass.**
- [ ] **Step 2: Check the build.**
  - `npm run check` and `npm run build` are green.
  - `dist/og/kontorfix/` has one image per page.
  - `dist/llms.txt` and `dist/llms/kontorfix.txt` list every Kontorfix page.
  - The start page shows Kontorfix under "For teams".
- [ ] **Step 3: Look at the pages.** Check the introduction, one handbook page and the Composer
  page in light, dark and at phone width (375 px). Screenshots must scale and stay readable.
- [ ] **Step 4: Commit** `docs(kontorfix): add the reference pages`.

### After the owner's release (not part of this run)

- The owner cuts the release. If it is not `0.16.0`, update `requirements`.
- On the owner's word: open the noix-docs PR against `develop`, and fast-forward kontorfix `main`.
- Once docs.noix.dev serves the pages: set `docs:` and `updated:` on
  `noix.dev/src/content/projects/{de,en}/kontorfix.md`, per noix.dev CLAUDE.md.
