# Kontorfix user documentation on docs.noix.dev, with scripted screenshots

Status: draft for approval, 2026-12-21

## Intent

Kontorfix has a public project page on noix.dev but no user documentation. The README promises
screenshots that do not exist. This work adds Kontorfix as a product on docs.noix.dev (repo
`noix-docs`). It is written for three audiences:

1. **The operator**, who installs and runs Kontorfix on their own server.
2. **The team**, who maintain packages, registries, customers and tokens in the admin UI.
3. **Customers**, who sign in to their portal, find their packages and wire them into Composer,
   npm, pip or Docker. The team links customers straight to these pages, so the pages must not
   assume admin knowledge.

The UI changed heavily this month (brix redesign, brix 1.4 and 1.5). Hand-made screenshots would
rot quickly, so screenshots come from a script that can be re-run after any UI change.

## Goals

- **G1.** Kontorfix is a product on docs.noix.dev with four groups: Administration, Handbook,
  Customer portal, Reference.
- **G2.** Every page follows the `noix-docs` CLAUDE.md checklist: `title`, a one-sentence
  `description`, `sidebar.order`, internal links that resolve, and an OG image and llms.txt entry
  (both generated).
- **G3.** The customer-portal group stands on its own and can be linked to a customer. It covers
  signing in, finding packages, getting a token, and using it from Composer, npm, pip and Docker.
- **G4.** Screenshots are real UI with believable demo data. They come from one command in the
  kontorfix repo, which writes them into `noix-docs/src/assets/kontorfix/`.
- **G5.** A demo seeder in kontorfix creates that data. It is also useful to a developer who wants
  a presentable local state.
- **G6.** The README's "Screenshots coming soon" is replaced by two or three of the same
  screenshots.
- **G7.** Once the docs are live, the noix.dev project page links to them.

## Non-goals

- No English UI. Kontorfix stays German-only, and this work does not add a locale.
- No dark-mode screenshots. Light mode only, so every image reads the same.
- No docs for the developer workflow (DDEV, tests, CI). That stays in `kontorfix/docs/`.
- No video or animated captures.

## Anti-goals (failure even if it "works")

- Screenshots that show real customer names, real tokens or anything from the developer's own
  local data. Every name in a screenshot is fictional, and every secret on screen is a demo value.
- A screenshot run that destroys or alters the developer's normal local database.
- Public copy that names the implementation stack. `products.ts` and the start-page entry follow
  noix-docs' copy rules. Inside a guide, reference material such as environment variables may
  name what it must.
- Claims the code does not support. Facts come from the kontorfix repo: code, `docs/*.md`, and
  config.

## Decisions taken (owner, 2026-12-21)

- **D1. Audience.** All three audiences above, customers included.
- **D2. Language.** The docs are in English. The UI stays German. A UI label is quoted as shown,
  in italics, with an English gloss on its first use on a page: *Speichern* (Save). Later uses on
  the same page give the German label only.
- **D3. Screenshots.** A script, not hand-made, with a demo seeder behind it.
- **D4. Version.** The docs describe the current `main` (the brix UI), not v0.15.1. The owner cuts
  a release (for example 0.16.0) before the docs go live. The installation page names that release
  as the minimum version. Merging the noix-docs PR and the noix.dev link (G7) wait for that
  release. Until then, the docs PR stays open for review.

## Approaches considered (screenshots)

| Approach | Trade-off | Outcome |
|---|---|---|
| Hand-made in a browser | Fastest once. Every UI change means retaking by hand, and size and crop drift. | Rejected |
| Demo seeder plus a screenshot script | More work once, and a dev dependency for browser automation. One command refreshes everything. | **Chosen (D3)** |
| Demo seeder, hand-made shots | Data is repeatable, but the shooting is not. | Rejected |

## Design

### Kontorfix repo

**DemoSeeder** (`database/seeders/DemoSeeder.php`)

- It refuses to run outside `local` and `testing`, with the same guard and reasoning as
  `E2eSeeder`.
- It is idempotent on an empty database and expects one, because it is run after
  `migrate:fresh`.
- It creates one operator organization: a fictional agency.
- It creates three or four customer organizations with fictional German small-business names.
  At least one has its portal enabled and a licence that ends soon.
- It creates registries (groups) with their own paths, one with a custom domain.
- It creates packages of all four types (Composer, npm, Python, Docker) with several versions each.
  Their sync states cover synced, syncing, pending and failed, so the dashboard legend and the
  dots show every state. Packages must not need network access to render. Versions are written
  directly, as the test factories do.
- It creates upstreams (one enabled, one disabled), mirror sources, a webhook with a few
  deliveries, notification recipients, a retention policy, and enough activity entries to fill
  the activity log.
- It creates an admin user and a customer-portal user, each with a documented demo password.
  Tokens and API keys use generated demo values. The seeder prints neither, and they are never
  committed anywhere except as the seeder's own literals for the demo passwords.

**Screenshot script**

- It is a Node script under `scripts/` that uses Playwright (a new devDependency), run from the
  host.
- It must not touch the developer's normal local database (anti-goal). How it isolates the data is
  the builder's choice. Examples are a dedicated database in DDEV that the run points the app at,
  or a separate app process on its own port. It must leave `.env` and the normal database as they
  were, including when the run fails.
- It signs in as the demo admin, then as the demo customer. It visits a fixed list of pages and
  writes PNGs.
- Viewport 1280×800, device scale factor 2, light mode, and the sidebar expanded.
- Each shot in the list has a file name, a URL, optional steps (open a dialog, switch a tab,
  scroll to an element) and an optional crop to one element, for example a single card.
- The output directory is an argument, defaulting to `../noix-docs/src/assets/kontorfix/`.
- An npm script runs it (`npm run docs:screenshots`), and `docs/development.md` gets a short
  section on it.
- The README gets a "Screenshots" section with two or three images. They are copied from the same
  run into `docs/screenshots/` in the kontorfix repo, because the README cannot reference
  noix-docs.

### noix-docs repo

- `src/content/docs/kontorfix/` holds `admin/`, `guide/` (Handbook), `portal/` (Customer portal)
  and `reference/`. Images live in `src/assets/kontorfix/` and are imported with Astro's image
  pipeline, as Shotix does.
- A topic in `astro.config.mjs` with the labels "Administration", "Handbook", "Customer portal"
  and "Reference", following the Pulsix and Inventorix pattern.
- `products.ts` entry:
  - tagline copied from the EN project page on noix.dev: "Your private packages, your customers,
    one place. On your server."
  - category `selfhosted`
  - `runsOn` naming only what the user touches, for example "Your own server with Docker ·
    Composer, npm, pip, Docker"
  - links to the first page of each group
  - repo and `site`
  - no `lang` field, because the guide is English
- Work happens on a branch off `develop` in its own worktree. The checkout currently holds
  uncommitted Radarix changes on another branch, and they must stay untouched.

### Page outline (titles may change; coverage may not shrink)

**Administration**

- Introduction: what Kontorfix is and how the three audiences relate.
- Installation:
  - requirements
  - running the container
  - first setup wizard
- Configuration:
  - system settings (allowed registry types, registration, sharing)
  - mail
  - storage
  - sign-in with OIDC
  - retention and blob cleanup
- Operations:
  - status page
  - activity log
  - queue and live updates
  - updating
  - backups (only what the repo supports)
- Security:
  - two-factor
  - passkeys
  - password confirmation
  - token handling

**Handbook (team)**

- Getting started: a tour of the dashboard.
- Packages:
  - adding from a Git source
  - private Git credentials
  - Docker images and tags
  - sync states and failures
  - sharing
- Registries:
  - paths and domains
  - assigning packages
  - availability windows
  - scan blocking
- Customers:
  - organizations
  - licences
  - enabling the portal
  - inviting users
- Tokens and API keys: registry tokens versus personal API keys, read versus publish, revoking.
- Upstreams and mirrors: proxying public packages, mirror sources.
- Webhooks and notifications.

**Customer portal**

- Signing in, including two-factor and passkeys.
- Your packages and registries.
- Getting an access token.
- Using Composer, npm, pip and Docker, one page each, with copy-paste configuration that matches
  what the portal's setup page shows.

**Reference**

- REST API, from `kontorfix/docs/rest-api.md`, with the OpenAPI page at `/docs/api`.
- Environment variables, from config and `docker/`.
- Troubleshooting: sync failures, token errors, mail.

Each page uses screenshots where they help a reader find something on screen, not one per
heading. Expect 20 to 30 images.

### After deploy

- Set `docs:` on the noix.dev Kontorfix project page (DE and EN) to the product root, and set
  `updated:`, once the docs are merged and live on `develop`/`main` of noix-docs (noix.dev
  CLAUDE.md, step 2).

## Constraints

- The kontorfix house style applies:
  - Pest for new PHP logic (the seeder gets a test that it seeds and refuses production);
  - Pint and Larastan clean;
  - DDEV for commands;
  - Conventional Commits with the Opus 5.5 footer;
  - no merge commits on `main`.
- The noix-docs checklist applies: `npm run check` and `npm run build` both pass, `dist/og/` has
  one image per page, and `dist/llms.txt` lists the pages. Check a few pages in light, dark and
  phone width.
- `.dockerignore` and its test: a new root entry in kontorfix (for example a screenshots folder)
  must be excluded from the image or deliberately shipped.

## Calls made after the builder check (author's calls, open to correction)

- **Backups.** The backups page is a short "what to back up" list: the database volume, package
  storage (local volume or the object-storage bucket), and the app key in `.env`, plus how to
  restore them. No new backup tooling.
- **REST API reference.** The page summarises authentication, the key kinds and the main
  resources, then links to the interactive OpenAPI page each install serves at `/docs/api`, and to
  `docs/rest-api.md` in the public kontorfix repo. It does not copy that file, so there is
  nothing to keep in step.
- **Screenshot output.** The script takes `--out <dir>`. Its default stays
  `../noix-docs/src/assets/kontorfix/`, for later re-runs. This first time, the plan passes the
  noix-docs worktree path. The regenerated images are committed in noix-docs on the docs branch,
  in the same change as the pages that use them.
- **Landing the work.** Each repo gets a feature branch with Conventional Commits. kontorfix
  reaches `main` as a fast-forward (no merge commits). noix-docs gets a PR against `develop`.
  Merging, pushing and opening PRs happen only on the owner's word.

## Left to the builder

- How the screenshot run isolates its database and app process, within the anti-goal.
- The exact fictional names and data volumes.
- The final page titles and their order, within the outline.
- Which screens get a screenshot, and whether a shot is full-page or cropped to one element.
