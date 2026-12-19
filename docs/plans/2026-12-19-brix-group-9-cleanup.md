# brix group 9: clean-up and parked correctness items Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the brix redesign. Remove the old component layer and the colour aliases, add a CI colour check, and fix the six parked correctness and security items B1–B6.

**Architecture:**
- **Clean-up first** (Tasks 1–2): deletions behind empty greps, then the colour check.
- **Small, independent server fixes next** (Tasks 3–5): throttle buckets, mail TLS, the secure-context guard for history encryption, the portal revoke.
- **Then the cross-cutting items, each split server/client:**
  - B1: the secret scrub (Task 6);
  - B5: expiry by day (Tasks 7–8);
  - B3/W2: check freshness first (Tasks 9–10).
- **The browser walk last** (Task 11).

**Tech Stack:** Laravel 13, Inertia v3 (3.6.1), Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest (node environment, `resources/js/**/*.test.ts`).

**Spec:** `docs/specs/2026-12-19-brix-group-9-cleanup.md`. The parent is `docs/specs/2026-12-15-brix-redesign.md`.

**Backlog (context only):** `.superpowers/sdd/group-9-cleanup/backlog.md`.

**Facts found while planning (decided here):**
- **The hang.** Inertia 3.6.1 does not hang when it *encrypts* without `crypto.subtle`: `encryptData` warns and returns the data. It hangs because `createKey` returns null, so `getOrCreateKey` resolves null and the encrypt path throws inside a promise that never settles (8b final review, finding 8).
  - No client hook can drop the page's `encryptHistory` flag without patching `node_modules`.
  - **Ruling:** a server-side guard that mirrors the browser's secure-context rule. It encrypts when `$request->secure()` (true behind a trusted proxy), or when the host is `localhost`, `127.0.0.1`, `[::1]` or ends in `.localhost`. This is the spec's fallback, and it keeps encryption on DDEV's HTTPS, behind a trusted proxy and on plain localhost.
- **W2 mechanism.** The flash is consumed by the gated GET that redirects to the confirmation screen, before the screen is ever shown, so reflashing on the screen is too late.
  - **Ruling:** when the `password.confirm` gate redirects, it copies `success` into a plain session key `kontorfix.heldSuccess`.
  - The shared `flash.success` prop falls back to pulling that key on the first Inertia response that is not the confirmation screen. This works for every proof path: password, passkey and the set-password link.
- **Invalid `return` target.** A refused `return` value is ignored, and `url.intended` stays as the gate set it (the dashboard if none).
  - The spec says "falls back to the page's own index". The server cannot know that page from a forged value, and only a forged value is ever refused.
  - **Ruling:** dashboard fallback, noted for the owner.
- **Clock skew.** Freshness travels as *seconds left* (`auth.confirmSecondsLeft`), not as an instant. The client sets its own deadline on receipt, so server and browser clocks never get compared.
- **Preset surfaces** (console create page, portal, registry tokens, registry setup) need the server's day. A shared prop `serverToday: 'YYYY-MM-DD'` carries it.

Paths are relative to the repo root for PHP and to `resources/js/` for the frontend.

## Global Constraints

- **Branch** `feat/brix-group-9-cleanup` from `main` (9ceee3d). The spec file `docs/specs/2026-12-19-brix-group-9-cleanup.md` and this plan go into the first commit of Task 1.
- **Contract.**
  - Inertia component names, route names and verbs stay.
  - Props are only added: `minExpiresOn`, `serverToday`, `auth.confirmSecondsLeft`.
  - Flash keys stay.
  - Middleware changes:
    - `admin.tokens.create` (GET) gains `password.confirm`;
    - the `password.confirm` alias points at a kontorfix subclass;
    - every plain `throttle:N,M` in `routes/web.php` and `routes/auth.php` gains a third argument, its route name with dots as dashes (e.g. `throttle:10,1,admin-packages-probe`).
- **Additive data.** No migration rewrites `expires_at`; old rows keep their value and display. `smtp_encryption` values stay `'tls' | 'ssl' | null`, and nothing rewrites them.
- **Copy (verbatim):**
  - Confirm button: „Zum Erstellen kurz bestätigen“.
  - Mail option label for `null`: „Automatisch (STARTTLS, wenn angeboten)“.
  - Server `success` texts are unchanged („Token widerrufen.“ etc.).
- **Secrets.** A secret appears only through `SecretReveal`/`CopyField` fed by `useHeldFlash`. It is never logged and never put in a `title`. After Task 6, no page leaves a secret flash key readable in `history.state`.
- **Colours.** Theme roles only. `text-verdigris` stays as kontorfix's role; `ink`, `panel`, `paper`, `copper`, `copper-hi` and `destructive-foreground` go.
- **No `node_modules` patches.** Run node, npm and vitest only in DDEV: `ddev exec "…" </dev/null`. Run `ddev mutagen sync` after creating files.
- **Checks per task:** the task's own tests; `vendor/bin/pint --dirty`; `vendor/bin/phpstan` when PHP changed; `npm run lint:check`, `npm run types` and `npm run test` when TS/Vue changed.
- **Commits.** Conventional Commits, lower-case subject, body lines ≤ 100 chars, footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No push, no merge.

## Review Focus

1. **A forged `return` must not redirect off-site.** `//evil.example`, `/\evil.example`, `https://evil.example/x`, `javascript:…` and a 3000-char path are all refused, and the user ends on the dashboard (Task 9 Pest).
2. **Two consumers of one flash on one page.** `admin/groups/Show.vue` mounts `RegistryTokens` and `RegistrySetup`. Both must still receive a fresh token before the scrub nulls the prop (Task 6 vitest: two holders, one scrub).
3. **The edges of a date-only expiry.**
   - Today is refused and tomorrow accepted, at 23:30 and 00:30 UTC.
   - On the ceiling's last day, a successor of a parent stored at 00:00 is accepted (Task 7 Pest).
4. **A page left open past the deadline.** Rendered fresh, after the deadline (less the margin) the inline form turns into the confirm button without a reload (Task 10 vitest with fake timers).
5. **A stale held `success`.** The user abandons the confirmation and goes elsewhere. The held text shows once, on the next page, and never twice (Task 9 Pest).

---

### Task 1: Remove the old component layer and its packages (A1, A2)

**Files:**
- Delete: `components/ui/` (whole folder), `components/Icon.vue`, `lib/utils.ts`
- Modify: `package.json`, `package-lock.json`, `.github/workflows/ci.yml` (comment above "Runtime props", lines ~58–62)
- Add to the commit: `docs/specs/2026-12-19-brix-group-9-cleanup.md`, `docs/plans/2026-12-19-brix-group-9-cleanup.md`

**Interfaces:** Produces nothing new. Later tasks may rely on `@/components/ui/*` and `@/lib/utils` no longer existing.

- [ ] **Step 1: Create the branch and commit the spec and plan**

```bash
git checkout -b feat/brix-group-9-cleanup
git add docs/specs/2026-12-19-brix-group-9-cleanup.md docs/plans/2026-12-19-brix-group-9-cleanup.md
git commit -m "docs: add the brix group 9 design and plan"
```

- [ ] **Step 2: Prove there are no importers**

Run from the repo root (bash):
`grep -rnE "components/ui|@/components/Icon|lib/utils|from 'radix-vue'|class-variance-authority|from 'clsx'|tailwind-merge|from 'lucide'" resources/js --include=*.vue --include=*.ts | grep -v "^resources/js/components/ui/" | grep -v "^resources/js/components/Icon.vue" | grep -v "^resources/js/lib/utils.ts"`
Expected: no output. Any hit is a stop: report it, don't delete.

`from 'lucide'` must match exactly `'lucide'`, not `'lucide-vue-next'`. If `lucide` has a non-layer importer, keep that package and say so in the report.

- [ ] **Step 3: Delete the files and uninstall the packages**

`ddev exec "npm uninstall radix-vue class-variance-authority clsx tailwind-merge lucide" </dev/null` (drop `lucide` if Step 2 kept it). Then run `ddev mutagen sync`.

- [ ] **Step 4: Fix the stale CI comment**

In `.github/workflows/ci.yml`, the comment above `Runtime props (Vue components)` now reads "Compiles every Vue component under resources/js …". Check `scripts/check-runtime-props.mjs` for any `components/ui` reference and fix that too.

- [ ] **Step 5: Verify**

Run `ddev exec "npm run build && npm run types && npm run lint:check && npm run test && npm run check:props" </dev/null`.
Expected: all green.

- [ ] **Step 6: Commit**

`refactor: remove the old component layer and its packages`

---

### Task 2: Remove unused colour aliases and add the CI colour check (A3, A4)

**Files:**
- Modify: `resources/css/app.css` (the alias block, lines ~30–42), `resources/js/theme/appStylesheet.test.ts`
- Create: `scripts/check-colours.mjs`, `scripts/check-colours.d.mts`, `resources/js/theme/colourCheck.test.ts`
- Modify: `package.json` (script `check:colours`), `.github/workflows/ci.yml` (step after `Lint (eslint)`)

**Interfaces:**
- Produces: `findFixedColours(source: string): { line: number; match: string }[]`, exported from `scripts/check-colours.mjs` and typed in `check-colours.d.mts`.
- When run directly (`node scripts/check-colours.mjs`), the script scans `resources/js/**/*.{vue,ts}` except `*.test.ts`, prints `path:line match` for each hit and exits 1 on any hit.

- [ ] **Step 1: Write the failing matcher test** in `resources/js/theme/colourCheck.test.ts` (import from `../../../scripts/check-colours.mjs`)

```ts
it.each([
    'class="bg-red-500"', 'class="text-white"', 'class="bg-black/80"', 'class="border-slate-200/50"',
    'class="hover:text-emerald-600"', 'class="bg-[#ff0000]"', 'class="text-[rgb(1,2,3)]"',
    'class="fill-[hsl(0_0%_0%)]"', 'class="bg-copper"', 'class="text-paper"', 'class="bg-ink"',
    'class="bg-panel"', 'class="text-copper-hi"', 'class="text-destructive-foreground"',
    "const c = 'ring-amber-400';",
])('flags %s', (src) => expect(findFixedColours(src)).toHaveLength(1));

it.each([
    'class="text-verdigris"', 'class="bg-primary text-foreground"', 'class="text-[var(--kf-verdigris-text)]"',
    'class="bg-destructive-wash"', 'class="font-mono"', '<path fill="#4B5563" />', "color: '#4B5563',",
    '// bg-red-500 in a comment', '/* text-white */', '<!-- bg-black -->', 'class="text-whitespace"',
    'class="bg-redish"',
])('allows %s', (src) => expect(findFixedColours(src)).toEqual([]));

it('reports the line', () => expect(findFixedColours('a\nclass="bg-red-500"')[0].line).toBe(2));
```

- [ ] **Step 2: Run it, expect FAIL** (`ddev exec "npx vitest run resources/js/theme/colourCheck.test.ts" </dev/null`, module not found).

- [ ] **Step 3: Implement `scripts/check-colours.mjs`**

The approach:
- Strip comments first, keeping line numbers: `<!-- -->`, `/* */`, and `//` at line start or after whitespace (so `https://` survives).
- Then match a colour utility prefix: `bg|text|border(-[trblxy])?|ring(-offset)?|outline|fill|stroke|from|via|to|divide|placeholder|caret|accent|decoration|shadow`.
- The prefix may follow variants (`hover:`). It must start at a class boundary: string start, whitespace, quote, backtick or `:`.
- After the prefix comes one of:
  - a Tailwind palette name plus optional `-\d{2,3}`, then optional `/\d+`;
  - `white` or `black`, then optional `/\d+`;
  - an arbitrary `[#…]`, `[rgb(…)`/`rgba`/`hsl`/`hsla`/`oklch`/`oklab`/`color(`;
  - a removed alias (`ink`, `panel`, `paper`, `copper`, `copper-hi`, `destructive-foreground`).
- The match must end at a non-`[\w-]` boundary.

- [ ] **Step 4: Run the test, expect PASS.** Then run `ddev exec "node scripts/check-colours.mjs" </dev/null`.
  - Expected: exit 0 on the tree after Step 5, with Task 1 done.
  - A remaining hit outside the removed layer gets moved to a theme role in this task and named in the report.

- [ ] **Step 5: Remove the aliases and rewrite the stylesheet test**
  - In `app.css`, remove `--color-ink`, `--color-panel`, `--color-paper`, `--color-copper`, `--color-copper-hi` and `--color-destructive-foreground`, and their comments. Keep `--color-verdigris`, `destructive-wash`, `font-display`, `font-mono`, `--kf-verdigris-text` and `.kfx-portal-tabs`.
  - Before removing, check each alias with `grep -rnE "(bg|text|border|ring|fill|stroke)-ALIAS\b" resources/js` → no hits.
  - In `appStylesheet.test.ts`, replace the `it.each` over seven aliases with two tests:
    - `it('keeps text-verdigris on the verdigris text rung')`: `--color-verdigris: var(--kf-verdigris-text);`.
    - `it.each(['ink','panel','paper','copper','copper-hi','destructive-foreground'])('drops the legacy alias %s')`: `css` does not contain `--color-${name}:`.

- [ ] **Step 6: Wire CI.** Add the `package.json` script `"check:colours": "node scripts/check-colours.mjs"`, and a ci.yml step `- name: Fixed colour classes` / `run: npm run check:colours` directly after `Lint (eslint)`.

- [ ] **Step 7: Verify** `ddev exec "npm run check:colours && npm run test && npm run build" </dev/null` → green.

- [ ] **Step 8: Commit** `ci: fail on fixed colour classes and drop unused colour aliases`

---

### Task 3: Separate throttle buckets and strict STARTTLS (B6)

**Files:**
- Modify: `routes/web.php` (lines 28, 30, 33, 61, 66, 139, 156, 185, 216, 218, 236), `routes/auth.php` (lines 26, 37, 54, 56, 64, 68, 80), `app/Services/**/MailManager.php:88` (find it with `grep -rln "smtps" app`), `pages/admin/mail/mail.ts:124` and its comments (lines ~10, ~54), `pages/admin/mail/mail.test.ts`, `pages/setup/Wizard.vue:306`, `CHANGELOG.md`
- Test: `tests/Feature/Http/ThrottleBucketTest.php` (new), `tests/Feature/Admin/MailSettingTest.php` or a new `tests/Unit/MailManagerSchemeTest.php`

**Interfaces:**
- Produces: the throttle prefix convention `throttle:N,M,<route-name-with-dashes>`.
  - For routes without a name, use the nearest named sibling's name plus a suffix, and say which in the report.
  - `routes/webhooks.php` is out of scope.

- [ ] **Step 1: Write the failing Pest tests**
  - `it('keeps the probe and the mirror probe in separate buckets')`:
    - An admin posts 10 times to `route('admin.packages.probe')`; 422s are fine.
    - The 11th post to the same route returns 429.
    - A post to `route('admin.packages.probe-mirror')` does not return 429.
    - Use the real route names from `php artisan route:list`.
  - The mail mapping test asserts on `MailManager`'s config array for `smtp_encryption`:
    - `'ssl'`: `mail.mailers.smtp.scheme === 'smtps'`;
    - `'tls'`: scheme `null` and STARTTLS **required**;
    - `null`: scheme `null`, STARTTLS not required.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement.**
  - Add the prefixes in both route files.
  - **Strict TLS.** Find in `vendor/laravel/framework/src/Illuminate/Mail/MailManager.php` (`createSmtpTransport`) and `vendor/symfony/mailer/Transport/Smtp/EsmtpTransport.php` how to require TLS: a `require_tls` config key, or `setRequireTls(true)` after creation. Use whichever exists without patching vendor.
    - If only `setRequireTls` exists, extend the mailer through `Mail::extend('smtp', …)`, or set the key the framework passes through. Name the mechanism in the report.
  - **Label.** Change the `null` option to „Automatisch (STARTTLS, wenn angeboten)“ in `mail.ts` and in `Wizard.vue`. Rewrite the comments saying `null` means unencrypted, and update `mail.test.ts` test names and labels to match (the value sentinel stays).
  - **CHANGELOG.** Under the unreleased section, add: "Mail: „TLS“ now requires STARTTLS and fails if the server does not offer it. „Keine“ is renamed „Automatisch (STARTTLS, wenn angeboten)“; its behaviour is unchanged."

- [ ] **Step 4: Run the tests, Pint, PHPStan, vitest → PASS.**

- [ ] **Step 5: Commit**
  - `fix(routes): give each throttled route its own bucket`
  - `fix(mail): require starttls for tls and relabel the automatic mode`

  Two commits.

---

### Task 4: History encryption only in a secure context (B4)

**Files:**
- Create: `app/Support/HistoryEncryption.php`
- Modify: `app/Http/Controllers/Settings/AccessTokenController.php:23`, `Settings/ApiKeyController.php:20`, `Settings/TwoFactorController.php:32` (`Inertia::encryptHistory()` → the helper), `docs/development.md` (section "Deployment & hardening", line ~540)
- Test: `tests/Feature/Http/HistoryEncryptionTest.php`

**Interfaces:**
- Produces: `App\Support\HistoryEncryption::applyFor(Request $request): void`. It calls `Inertia::encryptHistory()` exactly when `isSecureContext($request)` is true.
- Also produces `HistoryEncryption::isSecureContext(Request $request): bool`. It is true when `$request->secure()`, or when the host is `localhost`, `127.0.0.1` or `::1`, or ends in `.localhost`.
- Task 6 calls `applyFor` on six more controllers.

- [ ] **Step 1: Failing tests:**
  - `it('encrypts history over https')`: `get('https://kontorfix.test/settings/api-keys')` → the Inertia page has `encryptHistory === true`. Read the flag the way `tests/Feature/Settings/ApiKeyPageTest.php` already does.
  - `it('encrypts history on plain localhost')` for `http://localhost/...` and `http://127.0.0.1/...`.
  - `it('does not encrypt history over plain http on another host')` for `http://kontorfix.example/...` → flag false or absent, and status 200.
  - The user is password-confirmed in each test.

- [ ] **Step 2: Run → FAIL.**
- [ ] **Step 3: Implement** the helper and replace the three calls.
  - In `docs/development.md` "Deployment & hardening", add a short "HTTPS is required" paragraph. It covers history encryption, passkeys and secure cookies, and that over plain HTTP on a non-local host the app runs but without history encryption. TrustProxies must be right behind TLS termination.
  - Plain localhost development stays supported.
- [ ] **Step 4: PASS, plus the existing `ApiKeyPageTest`, `AccessTokenPropsTest` and `TwoFactorSetupTest`.**
- [ ] **Step 5: Commit** `fix(security): encrypt history only in a secure context`

---

### Task 5: Portal revoke keeps the row (B2)

**Files:**
- Modify: `app/Http/Controllers/Portal/TokenController.php:123-133`
- Test: `tests/Feature/Portal/PortalTokenIsolationTest.php` (or a new `PortalTokenRevokeTest.php`)

**Interfaces:** Consumes the existing `RegistryToken::scopeNotRevoked` and the portal lists that already filter it (8b Task 1).

- [ ] **Step 1: Failing tests:**
  - `it('keeps a revoked portal token as a row with revoked_at')`: `delete(route('portal.tokens.destroy', …))` → `assertDatabaseHas('registry_tokens', ['id' => $token->id])` and `revoked_at` is not null.
  - `it('hides a revoked token from the portal setup and registry lists')`: the Inertia `tokens` props of `portal.setup` and `portal.registries.show` miss it.
  - `it('revokes idempotently')`: a second delete keeps the first `revoked_at`, and the response redirects with „Token widerrufen.“.
  - Update any existing test that asserted `assertDatabaseMissing` for this route. The commit body says why.
- [ ] **Step 2: FAIL.**
- [ ] **Step 3: Implement** like `Settings\AccessTokenController@destroy` (lines 100–107): set `revoked_at` only if null, `forceFill(...)->save()`, same comment.
- [ ] **Step 4: PASS.**
- [ ] **Step 5: Commit** `fix(portal): keep a revoked token as a row`

---

### Task 6: Back never replays a one-time secret (B1)

**Files:**
- Modify: `composables/useHeldFlash.ts`, `composables/useHeldFlash.test.ts`
- Modify (client):
  - `pages/settings/AccessTokens.vue` (drop the local `dropFromHistory`, lines ~63–83) and `pages/settings/ApiKeys.vue` (lines ~59–79);
  - `pages/admin/tokens/Index.vue:87`, `pages/admin/robots/Index.vue:45`, `pages/admin/webhooks/Index.vue:40`;
  - `pages/admin/groups/partials/RegistryTokens.vue:73`, `pages/portal/Registry.vue:177`;
  - `components/kontorfix/RegistrySetup.vue:163,202`.
- Modify (server, `HistoryEncryption::applyFor($request)` in the GET that renders each page): `Admin\TokenController@index`, `Admin\RobotController@index`, the webhooks index controller, the admin group show controller, `Portal\RegistryController@show`, `Portal\SetupController@show`/`PortalSetupController@show`.
- Test: `tests/Feature/Http/HistoryEncryptionTest.php` (extend)

**Interfaces:**
- Produces: `useHeldFlash<T>(read: () => T | null, options?: { scrub?: FlashKey[] }): { held: Ref<T | null>; clear: () => void }`.
  - Here `type FlashKey = 'plainTextToken' | 'plainApiKey' | 'apiKeyIssued' | 'incomingWebhookSecret' | 'incomingWebhookUrl'`.
  - Whenever a non-null value is taken into `held` (immediately or later), it calls `scrubFlash(options.scrub)` after `nextTick()`.
- Produces: `scrubFlash(keys: FlashKey[]): Promise<void>`. It awaits `nextTick()`, then calls `router.replaceProp(\`flash.${key}\`, null)` for each key.
- Consumes: `HistoryEncryption::applyFor` (Task 4).

Scrub keys per page:
- settings tokens, admin tokens, RegistryTokens, portal Registry and RegistrySetup: `['plainTextToken']`;
- settings API keys: `['plainApiKey']`;
- robots: `['plainApiKey', 'apiKeyIssued']`;
- webhooks: `['incomingWebhookSecret', 'incomingWebhookUrl']`.

- [ ] **Step 1: Failing vitest** in `useHeldFlash.test.ts`. Mock `@inertiajs/vue3`'s `router.replaceProp` with `vi.fn()`.
  - `it('scrubs the named keys after it holds a value')`: start with `'tok'` → after `await nextTick(); await nextTick()`, `replaceProp` was called with `('flash.plainTextToken', null)`. `held.value` is still `'tok'` after the source turns null.
  - `it('scrubs every key of a pair')`: `scrub: ['incomingWebhookSecret','incomingWebhookUrl']` → two calls.
  - `it('does not scrub without the option')` → no calls.
  - `it('lets two holders of one flash both keep it')`: two `useHeldFlash` on the same ref with `scrub`, the ref set to `'tok'` → both hold `'tok'` after the scrub sets the ref to null.
- [ ] **Step 2: FAIL.**
- [ ] **Step 3: Implement**, then move each page.
  - **The two `computed` readers** (`RegistryTokens.vue`, `portal/Registry.vue`) become `useHeldFlash(..., { scrub: ['plainTextToken'] })`. Their existing `watch` side effects keep working on the held ref. Where a page dismisses the reveal, call `clear()`.
  - **`RegistrySetup.vue`** keeps its own `sessionTokens` copy. It calls `void scrubFlash(['plainTextToken'])` right after it pushes the token.
  - **Settings pages** use the option and delete their local `dropFromHistory` and its `onMounted` call. Keep `showReveal`/`handoff`.
- [ ] **Step 4: Failing Pest, then server:** `it('encrypts history on every page that flashes a secret')`, a dataset over the six GET routes (https URL), each asserting `encryptHistory === true`. Implement `applyFor` in the six controllers. PASS.
- [ ] **Step 5: Full vitest, types, lint, Pest for the touched controllers → green.**
- [ ] **Step 6: Commit**
  - `feat(secrets): scrub one-time flashes from history through useHeldFlash`: the composable and the settings pages.
  - `fix(secrets): keep one-time secrets out of history on admin and portal pages`: the rest.

  Two commits.

---

### Task 7: Expiry means the whole chosen day: server (B5)

**Files:**
- Create: `app/Support/ExpiryDate.php`, `app/Rules/ExpiresInFuture.php`
- Modify:
  - requests: `Settings/StoreAccessTokenRequest.php:31`, `Portal/StorePortalTokenRequest.php:41`, `Admin/StoreTokenRequest.php:31`, `Api/StoreApiKeyRequest.php:50` and its clamps (lines ~62–121);
  - controllers with `$request->date('expires_at')`: `Settings/AccessTokenController.php:90`, `Settings/ApiKeyController.php:62`, `Portal/TokenController.php:86`, `Admin/TokenController.php:85`, `Api/V1/RobotApiKeyController.php:37`, `Api/V1/RegistryTokenController.php:59`, `Api/V1/ApiKeyController.php:37`;
  - `Admin/RobotController.php:107`;
  - `Settings/AccessTokenController` and `Settings/ApiKeyController` index props;
  - `HandleInertiaRequests.php` (shared `serverToday`);
  - `docs/rest-api.md`.
- Test: `tests/Unit/ExpiryDateTest.php`, `tests/Feature/Settings/ExpiryByDayTest.php`

**Interfaces:**
- Produces: `App\Support\ExpiryDate`:
  - `isDateOnly(mixed $value): bool`: true for a string matching `/^\d{4}-\d{2}-\d{2}$/`.
  - `fromInput(mixed $value): ?\Illuminate\Support\Carbon`: `null`/`''` → null; date-only → that day `endOfDay()` in `config('app.timezone')`; else `Carbon::parse($value)`.
  - `minDay(): string`: tomorrow, `YYYY-MM-DD`, app timezone.
  - `today(): string`: `YYYY-MM-DD`, app timezone.
- Produces: `App\Rules\ExpiresInFuture` (ValidationRule):
  - a date-only value must be `>= minDay()`;
  - any other value must be after `now()`.
  - Messages: „Das Ablaufdatum muss frühestens morgen sein.“ (date-only) and „Das Ablaufdatum muss in der Zukunft liegen.“ (timestamp). Plan copy.
- New props: `settings/AccessTokens` and `settings/ApiKeys` gain `minExpiresOn: string`. Shared prop `serverToday: string` (`ExpiryDate::today()`).

- [ ] **Step 1: Failing tests** (freeze time with `travelTo`):
  - Unit:
    - `fromInput('2027-01-05')` → `2027-01-05 23:59:59` (app tz);
    - `fromInput('2027-01-05T10:00:00Z')` → unchanged;
    - `fromInput('')` → null;
    - `minDay()` at `2026-12-19 23:30 UTC` → `'2026-12-20'`, and at `2026-12-20 00:30 UTC` → `'2026-12-21'`.
  - Feature (settings tokens POST, and once more through the REST API key route):
    - a date-only value of today is refused, with the message on `expires_at`;
    - tomorrow is accepted and stored as tomorrow `23:59:59`;
    - a full timestamp one hour ahead is accepted as given.
  - **API-key ceiling by day:**
    - with `kontorfix.api_key_max_ttl_days = 30`, `maxExpiresOn` (today+30) is accepted and today+31 refused, at 23:30 UTC;
    - a successor that picks its parent's shown last day (parent stored `00:00`) is accepted, and the day after is refused;
    - the 90-day successor fallback compares by day too.
  - **Robot key:** with a ceiling of 30 days, the issued key's `expires_at` is `now()->addDays(30)->endOfDay()`.
  - **Old rows:** a row stored at `00:00` keeps its value (no migration, no accessor change).
  - **Props:** `minExpiresOn` is present on both settings pages and equals `ExpiryDate::minDay()`. Shared `serverToday` equals `ExpiryDate::today()`.
- [ ] **Step 2: FAIL.**
- [ ] **Step 3: Implement.**
  - The four requests use `['nullable', 'date', new ExpiresInFuture]`.
  - Every controller listed uses `ExpiryDate::fromInput($request->input('expires_at'))` instead of `$request->date(...)`. Check with `grep -rn "date('expires_at')" app` → only inside `StoreApiKeyRequest` clamps, which also switch to `fromInput`.
  - Clamps compare `toDateString()` of the resolved value against the ceiling's `toDateString()`. Use `gt` on strings via `strcmp`, or compare `startOfDay()` values.
  - Robot ceiling: `now()->addDays($days)->endOfDay()`.
  - `docs/rest-api.md`, in the token and API-key create sections: "`expires_at` accepts `YYYY-MM-DD` (valid until the end of that day, server time zone, earliest tomorrow) or a full ISO 8601 timestamp (taken as given, must be in the future)."
- [ ] **Step 4: PASS, plus the existing token, API-key, portal and API suites (`php artisan test --filter=Token`, `--filter=ApiKey`).**
- [ ] **Step 5: Commit** `fix(tokens): let a date-only expiry run to the end of the day`

---

### Task 8: Expiry by day: client (B5)

**Files:**
- Modify:
  - `pages/settings/partials/CreateTokenDialog.vue:174` (`:min` → `minExpiresOn`), `CreateApiKeyDialog.vue:137` (`expiry.min` from `minExpiresOn`);
  - `pages/settings/access.ts` (drop any client "tomorrow" computation) and `access.test.ts`;
  - `pages/portal/portalTokens.ts:28-47` and its test;
  - every caller of `expiresAtFor`/`withExpiry` (`grep -rn "expiresAtFor\|withExpiry" resources/js`), including `admin/tokens/Create.vue` if it computes a day;
  - `types/index.ts` (`serverToday: string` on shared props).

**Interfaces:**
- Consumes: the props `minExpiresOn` and `serverToday` (Task 7).
- Produces: `expiresAtFor(choice: TokenExpiryChoice, today: string): string | null` and `withExpiry<T>(data: T, choice: TokenExpiryChoice, today: string)`. `today` is `YYYY-MM-DD`. Day arithmetic is in UTC (`Date.UTC`), so the browser's zone cannot shift it.

- [ ] **Step 1: Failing vitest:**
  - `expiresAtFor('30', '2026-12-19')` → `'2027-01-18'`;
  - `expiresAtFor('7', '2026-12-31')` → `'2027-01-07'`;
  - `expiresAtFor('never', …)` → `null`;
  - `access.ts`: the dialog's minimum comes from the passed `minExpiresOn` (adapt to whatever helper exists; if none, the dialogs bind the prop directly and no test changes).
- [ ] **Step 2: FAIL.** **Step 3: Implement.** Callers pass `page.props.serverToday` instead of `new Date()`.
- [ ] **Step 4: vitest, types, lint → green.**
- [ ] **Step 5: Commit** `fix(tokens): take the expiry day from the server`

---

### Task 9: Check freshness first: server (B3, W2)

**Files:**
- Create: `app/Http/Middleware/RequirePasswordHoldingSuccess.php`, `app/Support/ConfirmReturn.php`
- Modify:
  - `bootstrap/app.php` (alias `'password.confirm' => RequirePasswordHoldingSuccess::class` in the existing `$middleware->alias([...])`, line ~144);
  - `app/Http/Controllers/Auth/ConfirmablePasswordController.php@show`;
  - `app/Http/Middleware/HandleInertiaRequests.php` (`auth.confirmSecondsLeft`, `flash.success` fallback);
  - `routes/web.php:142` (`admin.tokens.create` behind `password.confirm`).
- Test: `tests/Feature/Auth/ConfirmFirstTest.php`

**Interfaces:**
- Produces: shared `auth.confirmSecondsLeft: int`.
  - Value: `max(0, session('auth.password_confirmed_at', 0) + config('auth.password_timeout') - time())`; `0` when logged out or never confirmed.
- Produces: `GET route('password.confirm', ['return' => '/path?query'])`. A valid `return` puts `url.intended` to `url($return)`.
- Produces: `ConfirmReturn::isSafe(mixed $value): bool`. It is true only for a string ≤ 2048 chars that:
  - starts with `/`, and not with `//` or `/\`;
  - contains no `\`, no control characters and no `:` before the first `/`, `?` or `#`;
  - has `parse_url` with no scheme and no host.
- Produces: the session key `kontorfix.heldSuccess` (string).
  - `RequirePasswordHoldingSuccess` extends `Illuminate\Auth\Middleware\RequirePassword`. When it is about to redirect to confirmation and the session has `success`, it puts that text into `kontorfix.heldSuccess`.
  - `flash.success` becomes `session('success') ?? ($request->routeIs('password.confirm*') ? null : session()->pull('kontorfix.heldSuccess'))`.

- [ ] **Step 1: Failing Pest:**
  - `it('shares the seconds left on the confirmation')`: confirmed 100 s ago, timeout 900 → `auth.confirmSecondsLeft` is 800 (±1); never confirmed → 0.
  - `it('returns to the given page after confirming')`: `get(route('password.confirm', ['return' => '/settings/api-keys?sort=name']))`, then `post('/confirm-password', ['password' => 'password'])` → redirect to `/settings/api-keys?sort=name`.
  - `it('returns there after a passkey confirmation too')`: assert `session('url.intended')` after the GET is that URL. The vendor passkey response honours it.
  - `it('refuses a foreign return')`: a dataset with `//evil.example`, `/\evil.example`, `https://evil.example/x`, `javascript:alert(1)`, `/` + 3000×`a` → after confirming, redirect to `route('dashboard')`.
  - `it('keeps the revoke notice across the confirmation detour')`:
    - delete an API key with a stale stamp (`auth.password_confirmed_at` 0) → follow to `settings/api-keys`, which redirects to `password.confirm`;
    - the GET of the confirmation screen has no `flash.success`;
    - post the password, then follow → `flash.success === 'API-Key widerrufen.'`.
  - `it('shows a held notice once')`: after the detour is abandoned, the first other page shows it and the next page does not.
  - `it('gates the console create page')`: `admin.tokens.create` with a stale stamp → redirect to `password.confirm`; when fresh → 200.
- [ ] **Step 2: FAIL.**
- [ ] **Step 3: Implement** as the Interfaces say.
  - In `show`, set intended only when `return` is present and `ConfirmReturn::isSafe`; otherwise leave intended untouched.
  - Update the routes comment on `admin.tokens` (line ~142) to say the create page is gated so the form never loses input.
- [ ] **Step 4: PASS, plus `php artisan test --filter=Confirm` and `--filter=Password`.**
- [ ] **Step 5: Commit** `feat(auth): confirm before opening a gated form and return to it`

---

### Task 10: Check freshness first: client (B3)

**Files:**
- Create: `composables/useConfirmFreshness.ts`, `composables/useConfirmFreshness.test.ts`, `components/kontorfix/ConfirmFirst.vue`
- Modify:
  - `types/index.ts` (`auth.confirmSecondsLeft: number`);
  - the openers of `pages/settings/partials/CreateTokenDialog.vue` and `CreateApiKeyDialog.vue` (where the pages open them);
  - `pages/admin/robots/partials/IssueKeyDialog.vue` (its opener);
  - the inline forms in `pages/admin/groups/partials/RegistryTokens.vue:188`, `pages/portal/Registry.vue:485` and `components/kontorfix/RegistrySetup.vue` (the form at ~384/401 and `openCreate`).

**Interfaces:**
- Consumes: `auth.confirmSecondsLeft` and the `return` parameter (Task 9).
- Produces: `confirmDeadline(secondsLeft: number, receivedAt: number, marginMs = 60_000): number` (pure), returning `receivedAt + secondsLeft * 1000 - marginMs`.
- Produces: `useConfirmFreshness(): { fresh: Readonly<Ref<boolean>>; confirmFirst: () => void }`.
  - It watches `page.props.auth.confirmSecondsLeft` (immediate) and sets a deadline from `Date.now()` on each change.
  - `fresh` is true until the deadline: a single `setTimeout` flips it, is re-armed on each prop change and cleared on unmount.
  - `confirmFirst()` does `router.visit(route('password.confirm', { return: window.location.pathname + window.location.search }))`.
- Produces: `<ConfirmFirst>`. Its default slot renders while `fresh`. Otherwise it renders a brix `Button` „Zum Erstellen kurz bestätigen“ that calls `confirmFirst`.
- Dialog openers: `if (!fresh.value) { confirmFirst(); return; }` before opening.

- [ ] **Step 1: Failing vitest** (fake timers; mock `usePage` and `router`):
  - `confirmDeadline(900, 1_000, 60_000)` → `841_000`; `confirmDeadline(30, 0)` → `-30_000` (stale at once).
  - `it('turns stale at the deadline without a reload')`: secondsLeft 120 → `fresh` true; advance 59 s → true; advance 2 s more → false.
  - `it('turns fresh again when the prop is refreshed')`.
  - `it('sends the user to confirm with the current path and query')`: `location` `/c/acme/registries/5?tab=tokens` → `router.visit` gets the URL with `return=%2Fc%2Facme%2Fregistries%2F5%3Ftab%3Dtokens`. Mock `route()` to build the query string.
- [ ] **Step 2: FAIL.** **Step 3: Implement**, then wire the dialogs and inline forms.
  - Wrap only the form, not the token tables.
  - For `RegistrySetup.openCreate` (V19), when stale, call `confirmFirst()` instead of opening.
- [ ] **Step 4: vitest, types, lint, build → green.**
- [ ] **Step 5: Commit** `feat(tokens): send a stale session through confirmation before the form`

---

### Task 11: Browser walk (controller)

Not an implementer task. The controller walks it with the built-in browser on DDEV, using the walk setup from 8b: back up `.env`, set `APP_URL` to the 127.0.0.1 web port and run `config:clear`. Afterwards, restore `.env` and delete the test data.

- **Light, dark and phone width:** one settings page, one admin page and one portal page, to check that nothing styled by a removed alias changed.
- **B1:**
  - mint on each of the 8 surfaces (settings ×2, admin tokens, robots, webhooks, group tokens, portal registry, portal setup);
  - go elsewhere, press Back → no secret on screen;
  - `history.state` holds none of the flash keys.
- **B2:** revoke a portal token; it is gone from the list, and the row exists in the DB with `revoked_at`.
- **B3:**
  - set `auth.password_confirmed_at` to 20 min ago in tinker (`storage/app/x.php`);
  - on each surface, the create button or inline form leads to confirmation and back to the same URL with its query;
  - nothing typed is lost; the passkey path is skipped if no passkey is set up (say so).
- **W2:** with a stale stamp, revoke an API key → after confirming, „API-Key widerrufen.“ shows.
- **B5:** create a token for tomorrow; the DB shows `23:59:59`, and the list shows tomorrow's date.
- **B6:** the mail page shows the new label.

Record the results in the ledger. Fix anything found through the normal fix loop.
