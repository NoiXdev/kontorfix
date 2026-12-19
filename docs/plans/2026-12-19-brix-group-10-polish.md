# brix group 10: polish and clean-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every open item of the group 10 inventory (sections 1a–1d), so the brix redesign reads finished instead of only converted.

**Architecture:**
- **Risk H first** (Tasks 1–2): the passkey throttle buckets, the held notice and the dead `ConfirmReturn` branch, then the stored secret that must not reach a new target.
- **Risk M next** (Tasks 3–7): confirm flows, the last super-admin and the badge, one time format.
- **Low risk after** (Tasks 8–17): copy sources, settings polish, activity, personal settings, theme and shell, test gaps, docs.
- **Last:** the colour check (Task 18), because its wider scan may surface hits elsewhere. Then the controller's browser walk (Task 19).

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` 1.3.0 (with `brix-core` and `brix-tokens` 1.3.0), Pest, Vitest 4 (node environment, `resources/js/**/*.test.ts`), esbuild (comes with Vite 6).

**Spec:** `docs/specs/2026-12-19-brix-group-10-polish.md` (committed in 5206bc5e). It is the authority. Item ids (G9-2, 7b-D8, …) come from it and from `.superpowers/sdd/group-10-polish/inventory.md` (scratch, context only).

**Facts found while planning (decided here):**
- **No component runner.** Vitest runs in `node`. There is no `@vue/test-utils` and no DOM (see the notes in `components/kontorfix/activityTimeline.ts:1-3` and `registrySetupProps.test.ts:11-17`). The spec says "Vitest in node", so no DOM library is added. Each "component vitest" in the spec becomes one of two house patterns:
  - **Logic:** the rule moves into a `.ts` module and is tested there (example: `activityTimeline.ts`).
  - **Wiring:** a source-text test reads the `.vue` file with `readFileSync` and pins the binding (example: `layouts/app/ConsoleShell.test.ts`).
  - Dialogs teleport, so `renderToString` is not used for them.
- **D8b contradicts two existing tests.** They change the target with an empty secret and expect the secret kept. Task 2 rewrites both to the same target, and its commit body says why:
  - `MailSettingTest` „keeps the stored secret when the field is submitted empty“ (`tests/Feature/Admin/MailSettingTest.php:37-54`);
  - `StorageSettingTest` „updates to s3 and keeps the existing secret when left blank“ (`tests/Feature/Admin/StorageSettingTest.php:25-35`).
- **Where 7b-D8 is enforced.** It goes in form-request `after()` hooks.
  - `UpdateStorageSettingRequest` serves both storage `update` and `test`.
  - `ValidatesMailSettings` serves mail `update`, the mail probe and the setup wizard's probe.
  - So one comparison covers probe and save, and splitting the unit into save and probe is not natural. U2 is one task.
  - On save, "422" means a validation error: an Inertia PUT redirects back with session errors, and `putJson` answers 422.
- **Targets exactly as the spec defines them.**
  - smtp is host + port, postal is domain + mailer, s3 is endpoint + region.
  - The stored smtp mailer and the stored storage driver are not part of a target. A switch back to `s3` or `smtp` whose target equals the stored one reuses the secret stored for that target.
  - Only postal counts a mailer switch.
- **7a-FixA locations differ from the spec.**
  - The module-level `timeFormatter` with `hour12: false` is at `lib/activityPresentation.ts:227`.
  - `lib/dates.ts:25` is `formatDateTime`, which builds its formatter per call and also uses `hour12: false`.
  - `formatDateTime` lives in `lib/dates.ts`, not in `activityPresentation.ts`.
  - Task 7 fixes all three spots.
- **7a-sweeper day headers.** brix `Timeline` draws the visible day headers from each item's `at`, which is already `created_at_iso` (`entryAt`).
  - `groupByDay` (`lib/activityGroups.ts:78`) has no production caller, only its tests. `burstKey` (`:164`) is the live reader of `created_at_exact`.
  - Both move to the instant, with a time zone parameter so tests do not depend on `process.env.TZ`.
- **G9-6, stale and dirty.** Spec choice (a) keeps the dirty form mounted, and `guardSubmit` still refuses a stale submit. A kept form must not leave the person with no way forward, so stale + dirty draws the confirm button above the kept form. Stale + clean draws the button only, as today.
  - The confirm detour itself still leaves the page, so what was typed is lost once the person clicks the button.
  - The spec accepts that ("it goes through confirmation as today"). The gain is that the input is no longer dropped unseen at the deadline.
- **G9-9 has three mounts.** `RegistrySetup` is mounted in `portal/Setup.vue:185`, `admin/groups/Show.vue` and `portal/Registry.vue:365`. The flag lives inside `RegistrySetup`, so all three get it.
- **7b-11 is brix's.** brix `SettingsRow` always renders `<Label :for="controlId">` (`node_modules/@noix-dev/brix-vue/src/components/settings/SettingsRow.vue`, the two `Label` lines in the template), even when the control is a group. Task 9 ledgers it. The kontorfix side only binds `attrs.id` where the control is a labelable input.
- **G1-14 is kontorfix's.** brix 1.3.0 `ResultWindow` reads its placeholder from the family label `resultWindowPlaceholder`, and kontorfix's `LabelScope.vue` overrides family labels. The old hint was „Pakete, Registries, Kunden suchen…“ (`git show b63be4ba^:resources/js/components/kontorfix/CommandPalette.vue`, line 211), and it matches the three sections of `lib/consoleSearch.ts`.
- **G1-10 build reality.**
  - `@noix-dev/brix-core` exports raw TypeScript (`./src/index.ts`), so a plain node script cannot import it. esbuild bundles it.
  - The Docker `assets` stage copies only `public/build` into the image (`docker/Dockerfile:56`).
  - So the partial is committed (Pest, dev and fresh checkouts need it), regenerated by `npm run build`, and copied from the assets stage. A vitest pins it against `appearanceBootScript()`.
- **8a-7.** A mail-failure rollback test already exists (`tests/Feature/Settings/ProfileUpdateTest.php:169`). Task 15 adds only the flash assertions it lacks.
- **8a-11 and the prop contract.** `PasswordController@edit` sends `mustVerifyEmail` and `status` (`app/Http/Controllers/Settings/PasswordController.php:23-26`). Prop contracts stay, so the server keeps sending them. The page drops the declarations and sets `inheritAttrs: false`, so the undeclared props raise no fallthrough warning on its two-root template.
- **Order.** U7 (Task 8) comes before U6 (Task 9), so 7b-13's Callout uses the shared `invalid` copy. 7b-14's wiring tests go into Task 9, so 7b-12a's dialog move has tests before it lands. 8a-10b goes with 8a-10 (Task 11), so the refocus fix ships with its test.
- **Ledger for brix exits:** `.superpowers/sdd/group-10-polish/brix-asks.md` (append a section per ask, same shape as the existing ones).

Paths are relative to the repo root for PHP and scripts, and to `resources/js/` for the frontend.

## Global Constraints

- **Branch** `feat/brix-group-10-polish` (checked out; base `main` @ 14e7cac). This plan goes in as the first commit of Task 1. No push, no merge: merged only on the owner's word.
- **Contract.**
  - Inertia page names, route names and verbs stay.
  - Props are only added:
    - `isLastSuperAdmin` on `settings/Profile`;
    - `is_effective_super_admin` on each row of `admin/users/Index`;
    - `last_run.created_at_iso` on `admin/oci/Sweeper`.
  - Flash keys stay. No migration.
- **Behaviour changes (all named in the spec's non-goals, no others):** the disabled delete row, the effective super-admin badge, the dark sidebar accent, the portal tab label, the brand progress bar, no light flash, stacked 2FA setup rows, the secret refusal on probe and save, browser-zone day headers and bursts, one activity reset, the create form open after the detour, and small copy and a11y fixes.
- **Copy (verbatim):**
  - „Bitte das Passwort erneut eingeben, wenn sich der Server ändert.“
  - „Bitte den Schlüssel erneut eingeben, wenn sich der Server ändert.“
  - „Bitte das Secret erneut eingeben, wenn sich der Endpunkt ändert.“
  - „Der letzte Super-Admin kann nicht gelöscht werden.“ (unchanged server text)
  - „Sortierung“, „Rohdaten“, „Speicher“ (health label)
  - „Pakete, Registries, Kunden suchen…“
- **Secrets.** A stored secret is never sent to a target it was not stored for (anti-goal). `ConfirmReturn` is never weakened.
- **Deletions.** Every deletion (G9-5, 7a-T6, G1-13, the 8a-11 props, `ACTIVITY_COPY.resetFilter` if it ends unused) is preceded by a grep that must come back empty. Name the grep in the task report.
- **brix exits.** A defect that is brix's is ledgered in `brix-asks.md`, never worked around. Never patch `node_modules`.
- **Colours.** Theme roles only. `ddev npm run check:colours` passes after every task, and is not made green by excluding a real hit.
- **Testing.** Pest for PHP. Vitest in node for TS, following the two house patterns above. Every new rule comes with a test.
  - Some cases are pins of behaviour that may already hold. Examples: the `/a:b` dataset row, the `00:05` hour case (node's ICU may already print h23 for de-DE), and the 7b-14 wiring tests.
  - A "run, expect FAIL" step that passes for such a pin is fine. Say which ones passed in the report.
- **Commands (DDEV only):**
  - Pest: `ddev artisan test --filter=…`
  - vitest: `ddev exec "npx vitest run <path>" </dev/null`
  - Pint: `ddev exec vendor/bin/pint --dirty`
  - Larastan: `ddev exec vendor/bin/phpstan analyse`
  - Lint and types: `ddev exec "npm run lint:check" </dev/null` and `ddev exec "npm run types" </dev/null`
  - Colour check: `ddev npm run check:colours`
  - Build: `ddev npm run build`
  - Run `ddev mutagen sync` after creating files.
- **Checks per task:**
  - the task's own tests;
  - for Tasks 1–7 (risk H and M), the full `ddev artisan test` and the full vitest run too;
  - Pint and Larastan when PHP changed;
  - lint, types, the full vitest suite (`ddev exec "npx vitest run" </dev/null`) and the colour check when TS or Vue changed.
- **Commits.**
  - Conventional Commits, lower-case subject, body lines ≤ 100 chars.
  - Each commit body names the item ids it closes. A commit that changes an existing test says which, and why.
  - Footer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - At least one commit per unit; G1-10 in its own commit. `CHANGELOG.md` is generated, so never edit it.

## Review Focus

1. **Cosmetic target differences must not refuse a blank secret.** Each of these counts as the same target (Task 2 Pest dataset):
   - endpoint `https://S3.Example.com/` vs `https://s3.example.com:443`;
   - region ` eu-central-1 ` vs `eu-central-1`;
   - smtp port `"587"` vs `587`;
   - host `SMTP.acme.test` vs `smtp.acme.test`.
2. **Leaving the secret driver must still save.** `log` or `local` with all secret fields empty saves with no error, and stored secrets stay untouched (Task 2 Pest). `exclude_unless` drops the target fields, so a naive compare would see a changed target.
3. **The open-create flag keeps the page's other query keys.** `?tab=tokens&create=1` returns as `?tab=tokens`. A flag on a page where the viewer may not mint opens nothing (Task 3 vitest).
4. **A legacy entry without `created_at_iso` still groups.** It falls back to the wall time, the same as `entryAt` does today, and is never dropped (Task 7 vitest).
5. **The last-super-admin prop agrees with the guard when the other super-admin is a robot.** The prop is true and the delete is refused, because robots do not count (Task 5 Pest).

---

### Task 1: Throttle and held-notice correctness (U1: G9-2, G9-10, G9-5)

**Files:**
- Modify:
  - `config/passkeys.php:104`;
  - `app/Providers/AppServiceProvider.php` (beside the other `RateLimiter::for` calls, lines ~147–186);
  - `app/Http/Middleware/HandleInertiaRequests.php:86-91`;
  - `app/Support/ConfirmReturn.php:31-36`.
- Test:
  - `tests/Feature/Http/ThrottleBucketTest.php` (add);
  - `tests/Feature/Auth/ConfirmFirstTest.php` (add).
- Add to the first commit: `docs/plans/2026-12-19-brix-group-10-polish.md`.

**Interfaces:**
- Produces the named limiter `passkeys`: `Limit::perMinute(6)`, keyed by `route name | user id` (or `route name | ip` for a guest).
- Produces the rule that a fresh `success` drops `RequirePasswordHoldingSuccess::HELD_KEY`.

- [ ] **Step 1: Commit the plan.**

```bash
git add docs/plans/2026-12-19-brix-group-10-polish.md
git commit -m "docs(plans): add the group 10 polish plan"
```

- [ ] **Step 2: Write the failing Pest tests.**
  - In `ThrottleBucketTest.php`: `it('gives every passkey route its own bucket')`.
    - As a guest, `getJson(route('passkey.login-options'))` six times: none returns 429.
    - The seventh returns 429.
    - Then `postJson(route('passkey.login'), [])` does not return 429 (a 422 is fine).
    - Shape: `tests/Feature/Admin/SettingsProbeThrottleTest.php:30-37`.
  - In `ConfirmFirstTest.php`: `it('drops a held notice when a fresh one arrives')`.
    - `withSession([RequirePasswordHoldingSuccess::HELD_KEY => 'API-Key widerrufen.'])`.
    - `patch('/settings/profile', ['name' => 'Neuer Name', 'email' => $user->email])` flashes „Profil gespeichert.“.
    - `get('/settings/profile')`: `flash.success === 'Profil gespeichert.'`.
    - A second `get('/settings/profile')`: `flash.success === null`.
    - Do not put `success` in `withSession`. That writes a plain, persisting value instead of a flash.
  - In the `'judges return values by the documented rules'` dataset, add `'colon in the path' => ['/a:b', true]`.
    - It pins that removing the head check changes no answer.
    - `'protocol-relative'` and `'backslash'` are already in `'refuses a foreign return'` (`ConfirmFirstTest.php:77-78`), so nothing else is added.

- [ ] **Step 3: Run, expect FAIL**: `ddev artisan test --filter='own bucket|drops a held notice'`. The throttle case 429s on `passkey.login`; the held case shows „API-Key widerrufen.“ on the second GET.

- [ ] **Step 4: Implement.**
  - `RateLimiter::for('passkeys', fn (Request $request): Limit => …)`, keyed `'passkeys:'.($request->route()?->getName() ?? $request->path()).'|'.($request->user()?->getAuthIdentifier() ?? $request->ip())`. Add a comment on why: the vendor file appends one middleware string to six routes.
  - Set `'throttle' => 'throttle:passkeys'` in `config/passkeys.php`, with its comment updated.
  - `flash.success`: when `session('success')` is filled, `forget(HELD_KEY)` and return it. Otherwise keep today's branch (null on `password.confirm*`, else `pull(HELD_KEY)`). Update the comment.
  - `ConfirmReturn::isSafe`: delete the `$head` lines and their comment (lines 31–36).
    - Grep first: `grep -n "head" app/Support/ConfirmReturn.php` must show only the lines being deleted.

- [ ] **Step 5: Run, expect PASS**: `ddev artisan test --filter='ThrottleBucket|ConfirmFirst|Passkey'`, then Pint and Larastan.

- [ ] **Step 6: Commit** `fix(auth): split the passkey throttle buckets and drop a stale held notice` (body: G9-2, G9-10, G9-5).

---

### Task 2: A probe or save never sends a stored secret to a new target (U2: 7b-D8)

**Files:**
- Create: `app/Support/SecretTarget.php`
- Modify:
  - `app/Http/Requests/Concerns/ValidatesMailSettings.php` (add `after()`);
  - `app/Http/Requests/Admin/UpdateStorageSettingRequest.php` (add `after()`);
  - the comments on `MailManager::fromInput` (`app/Services/Mail/MailManager.php:137-143`) and `StorageController@test` (`:51-52`), which now state the guard.
- Test:
  - `tests/Feature/Admin/SecretTargetTest.php` (new);
  - rewrite `MailSettingTest.php:37-54` and `StorageSettingTest.php:25-35`.

**Interfaces:**
- Produces `final class App\Support\SecretTarget`:
  - `public const MAIL_PASSWORD = 'Bitte das Passwort erneut eingeben, wenn sich der Server ändert.';`
  - `public const POSTAL_KEY = 'Bitte den Schlüssel erneut eingeben, wenn sich der Server ändert.';`
  - `public const STORAGE_SECRET = 'Bitte das Secret erneut eingeben, wenn sich der Endpunkt ändert.';`
  - `public static function url(?string $value): ?string`. It returns `scheme://host:port`, lower-case, with the default port made explicit (`https` 443, `http` 80). Path, query and user info are dropped. Blank or unparsable input gives `null`.
  - `public static function mailSecretRefusal(MailSetting $stored, array $input): ?array{0: string, 1: string}`. It returns `[field, message]` when the input's driver secret is blank, the stored one is filled and the target changed. Otherwise it returns null.
    - The smtp target is `smtp_host` (trimmed, lower-case) + `(int) smtp_port`. The stored mailer is not compared.
    - The postal target is `url(postal_domain)` + mailer: a switch to `postal` from another mailer is a change.
    - `log` never refuses.
  - `public static function storageSecretRefusal(StorageSetting $stored, array $input): ?array{0: string, 1: string}`. It returns `['secret', STORAGE_SECRET]` when the input driver is `s3`, `secret` is blank, the stored secret is filled and the target changed.
    - The target is `url(endpoint)` + `strtolower(trim(region))`. The stored driver is not compared.
    - `bucket` and `key` are not part of the target (D7). `local` never refuses.
- Both `after()` hooks return `[fn (Validator $v) => …]`. When a refusal comes back, they `$v->errors()->add($field, $message)`. They read the stored row with `MailSetting::current()` / `StorageSetting::current()`, as the existing `requiredIf` rules do.

- [ ] **Step 1: Write the failing Pest tests** in `SecretTargetTest.php`.
  - Seed with `MailSetting::current()->update(…)` / `StorageSetting::current()->update(…)`.
  - Act as an operator admin, using the `mailAdmin()` shape from `MailSettingTest.php:12`.
  - Spy with `$this->partialMock(MailManager::class, …)` and `$this->partialMock(StorageManager::class, …)`.
  - **Probe, mail smtp.** Stored smtp `smtp.acme.test:587`, password `stored-secret`.
    - `it('probes smtp with the stored password on the same server')`: `sendTest` once, with a `MailSetting` whose `smtp_password === 'stored-secret'` (return `['ok' => true, 'message' => 'ok']`).
    - `it('refuses an smtp probe to a new server without the password')`: host `evil.test` → `assertJsonValidationErrors(['smtp_password' => SecretTarget::MAIL_PASSWORD])`, and `shouldNotReceive('sendTest')`.
    - `it('probes a new smtp server with a retyped password')`: `sendTest` with `smtp_password === 'typed'`.
  - **Probe, mail postal.** Stored postal `https://postal.acme.test`, key `stored-key`. The same three cases, on `postal_key` with `POSTAL_KEY`.
    - Add one case: `it('treats a switch to postal as a new target')`. Stored smtp with a leftover `postal_key`; a probe with mailer `postal` and an empty key → refused.
  - **Probe, storage.** Stored s3 `https://minio.acme.test`, region `eu`, secret `stored`. The same three cases on `secret` with `STORAGE_SECRET`, spying `testConfig` (assert `$config['secret']`).
    - Add one case: `it('keeps the target when only the bucket or key changes')` → `testConfig` gets `secret === 'stored'`.
  - **Save, the same three drivers, three cases each** (`put('/admin/mail', …)`, `put('/admin/storage', …)`):
    - changed target, empty secret → `assertSessionHasErrors([field => message])`, and the DB secret and target are unchanged;
    - changed target, new secret → saved with the new secret;
    - same target, empty secret → saved, stored secret kept.
  - **Review Focus 1:** `it('reads cosmetic differences as the same target', …)` with a dataset:
    - endpoint `https://S3.Example.com/` vs stored `https://s3.example.com:443`;
    - region `' eu '` vs `'eu'`;
    - port `'587'` vs `587`;
    - host `SMTP.acme.test` vs `smtp.acme.test`.
    - Each saves with an empty secret and no errors.
  - **Review Focus 2:** `it('saves a switch to log or local with empty secrets')`: no errors, and the stored secrets are unchanged.
  - `it('reuses the stored secret when switching back to the stored target')`: the stored driver is `local` with a leftover s3 secret, endpoint and region. A probe with `s3`, the same endpoint and region and an empty secret → `testConfig` gets the stored secret.
  - `it('keeps the setup wizard probe working with nothing stored')`: `postJson(route('setup.mail-test'), …)` with smtp and an empty password on a fresh install → not 422 on `smtp_password`. Unlock the setup the way the existing setup tests do (`grep -rln "setup.mail-test" tests`).
  - **Unit:** `SecretTarget::url()` gives `'https://s3.example.com:443'` for `'https://S3.Example.com/path?x'`, `'http://h:80'` for `'http://h'` and `null` for `''`.

- [ ] **Step 2: Run, expect FAIL**: `ddev artisan test --filter=SecretTarget` (class not found).

- [ ] **Step 3: Implement** `SecretTarget` and the two `after()` hooks as the Interfaces say.
  - `ValidatesMailSettings::after()` serves `UpdateMailSettingRequest` and `TestMailRequest` alike. Read the input with `$this->all()`, not `validated()`, so a hidden field's raw value is ignored: `mailSecretRefusal` reads only the fields of the input's own mailer.

- [ ] **Step 4: Rewrite the two contradicting tests.**
  - `MailSettingTest` „keeps the stored secret…“: the second save keeps `smtp.acme.test:587` and changes `from_name`.
  - `StorageSettingTest` „updates to s3…“: seed `endpoint => 'https://minio.test', region => 'eu'`, so only the bucket changes.
  - Both keep their names and assertions.

- [ ] **Step 5: Run, expect PASS**: `ddev artisan test --filter='SecretTarget|MailSetting|StorageSetting|Setup'`, then the full `ddev artisan test` (the wizard and other suites share these requests), Pint and Larastan.

- [ ] **Step 6: Commit** `fix(secrets): ask for the secret again when the probe or save target changes`.
  - The body names 7b-D8 and D8b.
  - Then these lines, each ≤ 100 chars:
    - "Changed tests: MailSettingTest and StorageSettingTest saved to a new target"
    - "with a blank secret, which D8b now refuses. They now keep the target."

---

### Task 3: Confirm flows keep typed input and the open form (U3: G9-6, G9-9)

**Files:**
- Modify:
  - `components/kontorfix/ConfirmFirst.vue`, `components/kontorfix/RegistrySetup.vue:166-195` and `:413`;
  - `pages/portal/Registry.vue:480`, `pages/admin/groups/partials/RegistryTokens.vue:196`.
- Create:
  - `components/kontorfix/confirmFirst.ts`, `components/kontorfix/confirmFirst.test.ts`;
  - `components/kontorfix/ConfirmFirstWiring.test.ts`.
- Modify: `components/kontorfix/registrySetup.ts` and `registrySetup.test.ts`.
- Test: `tests/Feature/Auth/ConfirmFirstTest.php` (add).

**Interfaces:**
- Produces `confirmFirstView(fresh: boolean, dirty: boolean): { slot: boolean; button: boolean }`:

| fresh | dirty | slot | button |
|---|---|---|---|
| yes | either | yes | no |
| no | yes | yes | yes, drawn above the kept slot |
| no | no | no | yes |

- `<ConfirmFirst :dirty="…">`: new optional prop `dirty?: boolean`, default `false`. `guardSubmit` stays as it is.
- Produces, in `registrySetup.ts`:
  - `CREATE_FLAG = 'create'`;
  - `withCreateFlag(pathname: string, search: string): string`. It returns `pathname` plus the query with `create=1` set. The other keys stay in order, and an existing `create` is overwritten.
- `RegistrySetup` reads the flag with `useUrlParam(CREATE_FLAG)` on mount.
  - If present, it sets it to `null` (`replaceState`, so Back and a reload stay closed).
  - Then, if `mayMint && isFresh()`, it runs the open path of `openCreate()`.
  - A stale `openCreate()` calls `confirmFirst(withCreateFlag(location.pathname, location.search))`.

- [ ] **Step 1: Write the failing vitests.**
  - `confirmFirst.test.ts`: the three rows of the table above, each as `expect(confirmFirstView(f, d)).toEqual({…})`.
  - `registrySetup.test.ts`:
    - `withCreateFlag('/c/acme/setup', '')` → `'/c/acme/setup?create=1'`;
    - `withCreateFlag('/admin/groups/5', '?tab=tokens')` → `'/admin/groups/5?tab=tokens&create=1'`;
    - `withCreateFlag('/x', '?create=0&a=b')` → `'/x?create=1&a=b'`.
  - `ConfirmFirstWiring.test.ts`, source tests in the `ConsoleShell.test.ts` style:
    - `ConfirmFirst.vue` contains `confirmFirstView(fresh, props.dirty)` and keeps `@submit.capture="guardSubmit"`;
    - `RegistrySetup.vue` contains `useUrlParam(CREATE_FLAG)` and `confirmFirst(withCreateFlag(`, and passes `:dirty="form.isDirty"` to `<ConfirmFirst`;
    - `portal/Registry.vue` passes `:dirty="tokenForm.isDirty"`, and `RegistryTokens.vue` passes `:dirty="form.isDirty"`.
  - **Review Focus 3:**
    - the `?tab=tokens` case above keeps `tab`;
    - a source assertion that the mount handler checks `mayMint.value` before opening.

- [ ] **Step 2: Write the failing Pest test**: `it('keeps the open-create flag through the confirmation')`.
  - `get(route('password.confirm', ['return' => '/admin/groups/5?tab=tokens&create=1']))`.
  - Then `session('url.intended') === url('/admin/groups/5?tab=tokens&create=1')`.
  - And `ConfirmReturn::isSafe('/c/acme/setup?create=1')` is true.

- [ ] **Step 3: Run, expect FAIL**: `ddev exec "npx vitest run resources/js/components/kontorfix" </dev/null` (missing exports). The Pest test may already pass. If it does, it stays as a pin, and the report says so.

- [ ] **Step 4: Implement** as the Interfaces say.
  - Keep the comment in `RegistrySetup.openCreate` truthful: the page comes back with the form open.
  - Check all three mounts (`portal/Setup.vue`, `admin/groups/Show.vue`, `portal/Registry.vue`). Each must keep working with no change of its own.

- [ ] **Step 5: Run, expect PASS**: the vitest path above, `ddev artisan test --filter=ConfirmFirst`, lint, types.

- [ ] **Step 6: Commit** `fix(confirm): keep a dirty inline form and reopen the create form after confirming` (G9-6, G9-9).

---

### Task 4: Dialog failure paths, a busy dialog and the Safari download (U3: 8b-11, 7b-12b, 8a-4)

**Files:**
- Create: `composables/useFormFailure.ts`, `composables/useFormFailure.test.ts`
- Modify:
  - `pages/settings/partials/CreateTokenDialog.vue:98-122`, `CreateApiKeyDialog.vue:73-94`;
  - `pages/admin/system/partials/RiskyChangesDialog.vue:27`;
  - `pages/settings/TwoFactor.vue:44-53`, `pages/settings/security.ts` and `security.test.ts`.
- Create: `pages/admin/system/partials/riskyChangesDialog.test.ts` (source test).

**Interfaces:**
- Produces `useFormFailure(failed: string): { error: Ref<string | null>; reset: () => void; callbacks: { onHttpException: (response: { status: number }) => false; onNetworkError: () => false } }`.
  - Both callbacks set `error` to `failed` and return `false`.
  - `callbacks` has no `onError`, so a 422 reaches `form.errors` untouched.
- Produces `downloadTextFile(text: string, fileName: string, env?: { url: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>; document: Pick<Document, 'createElement' | 'body'>; defer: (run: () => void) => void })`.
  - It lives in `pages/settings/security.ts`.
  - The defaults are the globals and `(run) => setTimeout(run, 0)`.
  - It revokes through `defer`, after `click()`.

- [ ] **Step 1: Write the failing vitests.**
  - `useFormFailure.test.ts`:
    - `callbacks.onHttpException({ status: 403 })` returns `false`, and `error.value === 'X'` (with `failed = 'X'`);
    - `callbacks.onNetworkError()` returns `false`, and the error is `'X'`;
    - `'onError' in callbacks` is `false`, and after `reset()` the error is `null` (a 422 passes through).
  - `security.test.ts`, `it('revokes the download url only after the click')`:
    - fake timers, a stub `document` whose `createElement` returns `{ click: vi.fn(), remove: vi.fn(), href: '', download: '' }`, and a stub `url`;
    - right after the call, `revokeObjectURL` was not called and `click` was;
    - after `vi.runAllTimers()`, `revokeObjectURL` was called once with the created URL.
  - `riskyChangesDialog.test.ts` (source): the `<Dialog` tag contains `:persistent="props.busy"`. This is the 7b-12b Escape case: brix `persistent` holds the panel against Escape and an outside press.

- [ ] **Step 2: Run, expect FAIL** (`ddev exec "npx vitest run resources/js/composables/useFormFailure.test.ts resources/js/pages/settings/security.test.ts resources/js/pages/admin/system/partials" </dev/null`).

- [ ] **Step 3: Implement.**
  - Both create dialogs replace their hand-written `onHttpException`/`onNetworkError` with `...failure.callbacks`, and `createError` with `failure.error`. `submit()` calls `failure.reset()` where it nulled `createError`.
  - `TwoFactor.vue` `saveCodes` calls `downloadTextFile(recoveryCodesText(codes), RECOVERY_FILE_NAME)`.
  - `RiskyChangesDialog` gets `:persistent="props.busy"`.

- [ ] **Step 4: Run, expect PASS**, plus lint and types. Manual check (controller, Task 19): „Als Textdatei speichern“ in Safari.

- [ ] **Step 5: Commit** `fix(settings): share the create-dialog failure path and keep busy dialogs open` (8b-11, 7b-12b, 8a-4).

---

### Task 5: The last super-admin's delete row (U4: 8a-6)

**Files:**
- Modify:
  - `app/Models/User.php` (beside `effectiveHumanSuperAdminCount`, line ~341);
  - `app/Http/Controllers/Settings/ProfileController.php:27-33` and `:103-107`;
  - `pages/settings/Profile.vue:13-17,128-132`, `pages/settings/account.ts` (`DELETE_COPY`, line ~50), `account.test.ts`.
- Test: `tests/Feature/Settings/SelfDeleteGuardTest.php` (add cases)
- Create: `pages/settings/profileWiring.test.ts` (source test)

**Interfaces:**
- Produces `User::isLastSuperAdmin(): bool`, which is `$this->isSuperAdmin() && static::effectiveHumanSuperAdminCount() <= 1`. Both the prop and the guard in `destroy` call it.
- Produces the prop `isLastSuperAdmin: boolean` on `settings/Profile`.
- Produces `DELETE_COPY.lastSuperAdmin = 'Der letzte Super-Admin kann nicht gelöscht werden.'` and `deleteRow(isLastSuperAdmin: boolean): { disabled: boolean; hint: string }`, in `account.ts`.
  - When true: `{ disabled: true, hint: DELETE_COPY.lastSuperAdmin }`.
  - When false: `{ disabled: false, hint: DELETE_COPY.rowHint }`.

- [ ] **Step 1: Write the failing tests.**
  - Pest:
    - `it('tells the profile page that the user is the last super-admin')`: the only super-admin → `isLastSuperAdmin === true`.
    - `it('does not for a plain user or one of two super-admins')` → `false` for both.
    - **Review Focus 5:** `it('counts a robot super-admin out of the prop too')`: one human super-admin plus a robot super-admin (the shape of `SelfDeleteGuardTest.php:22-30`) → the prop is `true`, and the delete is refused.
  - The existing `it('refuses to delete the only super-admin')` stays unchanged.
  - Vitest (`account.test.ts`): `deleteRow(true)` and `deleteRow(false)` as above.
  - Source (`profileWiring.test.ts`): `Profile.vue` binds the delete `Button` with `:disabled="deleteRowView.disabled"`, and the row's `:hint="deleteRowView.hint"`.

- [ ] **Step 2: Run, expect FAIL** (`ddev artisan test --filter=SelfDeleteGuard`; vitest on `pages/settings`).

- [ ] **Step 3: Implement.** `edit` adds `'isLastSuperAdmin' => $request->user()->isLastSuperAdmin()`, `destroy` uses the same method, and `Profile.vue` adds `const deleteRowView = computed(() => deleteRow(props.isLastSuperAdmin))`. The server refusal stays.

- [ ] **Step 4: Run, expect PASS**, plus Pint, Larastan, lint, types.

- [ ] **Step 5: Commit** `fix(settings): disable the delete row for the last super-admin` (8a-6, D1).

---

### Task 6: The badge for effective super-admins (U4: G6-badge)

**Files:**
- Modify:
  - `app/Http/Controllers/Admin/UserController.php:36-54`;
  - `pages/admin/users/Index.vue:38,241-242`.
- Test: `tests/Feature/Admin/UserAdminTest.php` (add)
- Create: `pages/admin/users/indexWiring.test.ts` (source test)

**Interfaces:**
- Produces the row field `is_effective_super_admin: boolean` from `$user->isSuperAdmin()`. `is_super_admin` stays: the edit form and API V1 toggle the flag.
- The eager load becomes `organization:id,name,is_operator`. Today `is_operator` is not selected, so `isSuperAdmin()` would read it as missing and give false for every operator admin.

- [ ] **Step 1: Write the failing Pest tests.**
  - `it('marks an operator-org admin without the flag as effective super-admin')` → that row's `is_effective_super_admin === true` and `is_super_admin === false`.
  - `it('does not mark an admin of another organization')` → `false`.
  - `it('lists users without a query per row')`:
    - `DB::enableQueryLog()`; count the queries of `get('/admin/users')` with 2 users, then with 5 users;
    - the two counts are equal.
  - Source: `Index.vue` draws the `ShieldCheck` badge under `v-if="row.is_effective_super_admin"`, and the row type declares `is_effective_super_admin: boolean`.

- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement.** **Step 4: Run, expect PASS** (`ddev artisan test --filter=UserAdmin`, vitest on `pages/admin/users`), plus Pint and Larastan.

- [ ] **Step 5: Commit** `fix(users): show the super-admin badge for effective super-admins` (G6-badge, D2).

---

### Task 7: One time format across pages (U5: 7a-sweeper, 7a-FixA, 7a-T3b, 7a-debounce)

**Files:**
- Modify:
  - `app/Http/Controllers/Admin/OciSweeperController.php:42-48`;
  - `pages/admin/oci/Sweeper.vue:34-38,129`, `pages/admin/oci/sweeper.ts` and its test;
  - `lib/activityGroups.ts` (`dayKey` :45, `groupByDay` :78, `burstKey` :164, `groupBursts` :233) and its test;
  - `lib/activityPresentation.ts:176,227-232` and its test;
  - `lib/dates.ts:16-27` and its test;
  - `components/kontorfix/activityTimeline.ts:17,32,42`;
  - `lib/debouncedReload.ts` and its test;
  - type-only fields in `pages/admin/groups/Show.vue:108`, `packages/Show.vue:118`, `packages/DockerTags.vue:134`.
- Test: `tests/Feature/Oci/OciSweeperPageTest.php` (add)

**Interfaces:**
- Server: `last_run.created_at_iso: string | null` (`->toIso8601String()`). `created_at_exact` keeps being sent (contract), but the page no longer reads it.
- Produces `lastRunTitle(lastRun: { created_at_iso: string | null } | null): string | undefined` in `sweeper.ts`, which is `formatDateTime(iso, { seconds: true })`.
- Produces, in `activityGroups.ts`:
  - `entryInstant(entry: ActivityEntry): Date | null`. It uses `created_at_iso`, or else `created_at_exact` read as local wall time (the `isoLocal` fallback). Null when neither is set.
  - `localDay(date: Date, timeZone?: string): string` → `YYYY-MM-DD`.
  - `localMinute(date: Date, timeZone?: string): string` → `YYYY-MM-DDTHH:mm`.
  - Both use `Intl.DateTimeFormat('en-CA', { …, hourCycle: 'h23', timeZone })`. `undefined` means the browser's zone.
  - `groupByDay(entries, now = new Date(), timeZone?: string)` and `groupBursts(entries, chronological, timeZone?: string)` take the zone and key on `entryInstant`.
  - `timeOfDay` stays as the fallback reader.
- Produces `export type TimelineDensity = 'comfortable' | 'compact'` in `activityTimeline.ts`, used at all three places.
- `entryTime`'s formatter is created on first use (a `let` cached per module, built lazily) with `hourCycle: 'h23'`. `formatDateTime` uses `hourCycle: 'h23'` instead of `hour12: false`. `dateFormatter` in `activityGroups.ts:37` becomes lazy too.
- `formatChangeValue(undefined)` returns `{ kind: 'null', text: ACTIVITY_COPY.nullValue }`.
- `createDebouncedReload(run: () => void, ms = 1000, maxWait = 5000)`. A stream of triggers runs `run` at most `maxWait` ms after the first trigger of a stream. A trailing run follows the last trigger as today.

- [ ] **Step 1: Write the failing tests.**
  - Pest (`OciSweeperPageTest`): `it('sends the last run as an iso time with an offset')` → `last_run.created_at_iso` matches `/[+-]\d{2}:\d{2}$|Z$/`.
  - Vitest, with every zone argument `'Europe/Berlin'`:
    - `localMinute(new Date('2026-12-19T22:30:00Z'), 'Europe/Berlin')` → `'2026-12-19T23:30'` (a UTC ISO time renders in the given zone);
    - `groupByDay([entry('2026-12-19T22:30:00Z')], new Date('2026-12-20T10:00:00Z'), 'Europe/Berlin')[0].label` is not `'Heute'`, and its key is `'2026-12-19'` (23:30 local groups under its local day);
    - `groupBursts`, three same-key entries at `2026-12-19T22:59:40Z` and three at `2026-12-19T23:00:10Z`, gives two burst rows (no merge across local midnight);
    - **Review Focus 4:** an entry with only `created_at_exact: '2026-12-19 10:00:00'` still lands in a group and in a burst bucket;
    - `formatDateTime('2026-12-19T23:05:00Z', { timeZone: 'UTC' })` contains `23:05`, and at `2026-12-20T00:05:00Z` it contains `00:05`, not `24:05`;
    - `formatChangeValue(undefined)` → `{ kind: 'null', text: 'null' }`;
    - `lastRunTitle({ created_at_iso: null })` → `undefined`.
  - `debouncedReload.test.ts`, `it('reloads during a steady stream by maxWait')`: fake timers, trigger every 300 ms for 6 s → `run` was called once by 5000 ms.
  - The existing activity, dates and debounce tests stay green unchanged.

- [ ] **Step 2: Run, expect FAIL** (`ddev artisan test --filter=OciSweeperPage`; `ddev exec "npx vitest run resources/js/lib resources/js/pages/admin/oci" </dev/null`).

- [ ] **Step 3: Implement** as the Interfaces say.
  - `Sweeper.vue` shows `created_at` (relative) with `:title="lastRunTitle(props.last_run)"`.
  - Drop `created_at_exact` from the three type-only declarations. Grep each file first, to prove that only the type names it.
  - `ScanCardPresenter`'s `*_exact` fingerprint fields are out of scope.

- [ ] **Step 4: Run, expect PASS**, plus Pint, Larastan, lint, types, the full vitest suite.

- [ ] **Step 5: Commit** `fix(time): read activity and sweeper times in the browser's zone` (7a-sweeper, 7a-FixA, 7a-T3b, 7a-debounce, D11).

---

### Task 8: One source per admin label (U7: 7b-4, 7b-5, 7b-6, 8b-2)

**Files:**
- Create: `lib/adminSettingsCopy.ts`
- Modify:
  - `pages/admin/system/system.ts:150-151`, `mail/mail.ts:95,134-135`, `storage/storage.ts:92-93,119-120` and their copy tests;
  - `app/Http/Controllers/Admin/SystemController.php:71-79`, `pages/admin/ociAutoCreate.ts` (comment).
- Move:
  - `tests/Feature/Admin/SharedPackageSettingTest.php:116-125` → `tests/Feature/Admin/SystemSettingTest.php`;
  - `pages/admin/webhooks/revealHandoff.ts` (+ `.test.ts`) → `composables/revealHandoff.ts` (+ `.test.ts`).
- Modify (importers):
  - `pages/settings/{AccessTokens,ApiKeys}.vue`, `pages/settings/partials/Create{Token,ApiKey}Dialog.vue`;
  - `pages/admin/robots/{Index.vue,partials/IssueKeyDialog.vue}`, `pages/admin/webhooks/{Index.vue,partials/RegenerateDialog.vue}`.

**Interfaces:**
- Produces `ADMIN_SETTINGS_COPY = { changed: 'Geändert', invalid: 'Bitte prüfen Sie die markierten Felder.', secretSet: 'Gesetzt', secretPlaceholder: 'unverändert lassen' } as const`. The three copy modules spread or reference it, and their exported keys keep their names.
- `revealHandoffKey`'s `Symbol` description becomes `'reveal-handoff'`. The import path becomes `@/composables/revealHandoff`.
- PHP attribute names: `'registration_enabled' => 'Selbst-Registrierung erlauben'`, and `'enabled_registry_types'` / `'.*' => 'Erlaubte Typen'`. Put one comment above the array naming `system.ts` and `ociAutoCreate.ts`, and a matching comment in each of those pointing back.

- [ ] **Step 1: Write the failing tests.**
  - Vitest:
    - `ADMIN_SETTINGS_COPY.invalid === SYSTEM_COPY.invalid === MAIL_COPY.invalid === STORAGE_COPY.invalid` (use the real export names of each module);
    - the same check for `secretSet` / `secretPlaceholder` on mail and storage.
  - Pest, in `SystemSettingTest.php`:
    - move `it('names the refused general setting by its page label')` here unchanged, using `systemAdmin()` in place of `superAdmin()`;
    - add `it('names the registry types by their row label')`:
      - `putJson(route('admin.system.update'), ['registration_enabled' => false, 'enabled_registry_types' => ['nope']])`;
      - then `expect($response->json('errors')['enabled_registry_types.0'][0])->toContain('Erlaubte Typen')`;
      - first read the `enabled_registry_types.*` rule in `SystemController@update` and check that it refuses `'nope'`. If it does not, use a value it does refuse and name it in the report.
  - The moved `revealHandoff.test.ts` asserts the symbol: `expect(revealHandoffKey.description).toBe('reveal-handoff')`.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement.**
  - Move the files with `git mv`.
  - Update the eight importers. Check with `grep -rn "webhooks/revealHandoff" resources/js` → empty.
  - Delete the test from `SharedPackageSettingTest.php`.

- [ ] **Step 4: Run, expect PASS**: `ddev artisan test --filter='SystemSetting|SharedPackageSetting'`, full vitest, lint, types, Pint.

- [ ] **Step 5: Commit** `refactor(admin): one source for the settings labels and the reveal handoff` (7b-4, 7b-5, 7b-6, 8b-2).

---

### Task 9: Settings admin polish (U11: 7b-14; U6: 7b-9, 7b-8, 7b-13, 7b-10, 7b-11, 7b-12a, 7b-15, 7b-2)

**Files:**
- Create: `pages/admin/settingsPagesWiring.test.ts` (source tests for the three pages)
- Modify:
  - `composables/useProbeFieldErrors.ts:31-50` and its test;
  - `pages/admin/mail/Index.vue:96-110,198-215`, `pages/admin/mail/mail.ts` and its test (a `recipientReady` helper);
  - `lib/settingsProbe.ts:36-45` and its test;
  - `pages/admin/storage/Index.vue:136-150`;
  - `pages/admin/system/Index.vue:250-259`;
  - `app/Services/Health/HealthService.php:362`, `tests/Unit/HealthServiceTest.php` (if it asserts the label);
  - `pages/admin/saveBar.ts:1-11`, `pages/admin/organizations/partials/SettingsTab.vue:226`.

**Interfaces:**
- `useProbeFieldErrors.apply()` skips a key already in `form.errors` that is not a probe key. Skipped keys are not placed, not recorded as probe keys, and not returned in `rest`.
- Produces `recipientReady(value: string): boolean`, which is `value.trim() !== ''`, in `mail.ts`. The probe payload sends `recipient.trim()`.
- `probeOutcome` for `invalid`: `message` is `ADMIN_SETTINGS_COPY.invalid` (Task 8). `fieldErrors` are unchanged.
- Consumes `ADMIN_SETTINGS_COPY` from `@/lib/adminSettingsCopy` (Task 8).
- The driver `SegmentedChoice` on mail and storage binds both:
  - `:aria-invalid="invalid || undefined"` (the row's slot prop);
  - `:aria-describedby`, which names the row's own ids plus the hint id.
  - The hint `<p>` gets `:id="DRIVER_HINT_ID"`. The ids are `'mail-driver-hint'` and `'storage-driver-hint'`.
  - Mail's hint renders only for `log` (`Index.vue:107`), so it joins `aria-describedby` only then: `[attrs['aria-describedby'], form.mailer === 'log' ? DRIVER_HINT_ID : undefined].filter(Boolean).join(' ')`.
  - Storage's hint always renders, so storage adds its id unconditionally.

- [ ] **Step 1: Write the page wiring tests first (7b-14).** These are source tests over `system/Index.vue`, `mail/Index.vue` and `storage/Index.vue`, and they pass on today's code:
  - **decline:** the dialog's `v-model:open` binds `dialogOpen` (system) / `confirmOpen` (storage), and the dialog's cancel path only closes;
  - **accept:** `@confirm="send"` on `RiskyChangesDialog` and `ConfirmDialog`, and `send()` closes the dialog in `onSuccess`;
  - **discard:** `<SaveBar … @discard="discard"`, and `discard()` calls `form.reset()`, `form.clearErrors()` and `probeErrors.forget()`;
  - **watch:** a `watch(` whose callback calls `clear()` and `probeErrors.drop()` (mail and storage).
  - Run them: PASS. They are the guard for 7b-12a.

- [ ] **Step 2: Write the failing tests for the rest.**
  - `useProbeFieldErrors.test.ts`, `it('keeps a save error on a field the probe also names')`:
    - `form.errors = { smtp_host: 'save' }`, then `apply({ smtp_host: 'probe', smtp_port: 'p' })`;
    - `smtp_host` stays `'save'`;
    - after `drop()`, `smtp_host` is still `'save'` and `smtp_port` is gone.
  - `mail.test.ts`: `recipientReady('  ')` → `false`, `recipientReady(' a@b.de ')` → `true`.
  - `settingsProbe.test.ts`: an `invalid` result with message `'X (und 1 weiterer Fehler)'` → `outcome.message === 'Bitte prüfen Sie die markierten Felder.'` and `fieldErrors` unchanged.
  - `settingsPagesWiring.test.ts`:
    - the mail button is `:disabled="!recipientReady(recipient)"`;
    - both driver choices carry `:aria-invalid=` and the hint id in `:aria-describedby`; mail's sits behind `form.mailer === 'log'`;
    - in `system/Index.vue`, `<RiskyChangesDialog` comes after `</form>`;
    - `SettingsTab.vue` uses `saveBarClass(saveState)` on its `<SaveBar`.
  - Pest (`HealthServiceTest` or a new case): the storage check's label is `'Speicher'`.

- [ ] **Step 3: Run, expect FAIL** for the new cases only.

- [ ] **Step 4: Implement** as the Interfaces say.
  - **7b-12a:** move `RiskyChangesDialog` out of the `<form>` in `system/Index.vue`, to sit right after `</form>`, as storage does.
  - **7b-2:** `SettingsTab.vue`'s form is `flex flex-col gap-4` (line 135), the same geometry the helper is built for, so it takes `:class="saveBarClass(saveState)"`.
    - The `saveBar.ts` comment names its `gap-4` dependency and the fourth user.
    - Focus landing on the 0-height clean root is brix's (`SaveBar.vue:86-94`): append it to `brix-asks.md`.
  - **7b-11 (re-verify, brix exit):**
    - Scan every `SettingsRow` default slot in `pages/admin/{system,mail,storage}/Index.vue`. Where the control is a labelable input that does not bind `attrs`, bind `v-bind="attrs"`.
    - Where the control is a group (`role="group"`, `SegmentedChoice`, checkbox lists), the orphan `for` comes from brix's `SettingsRow` (the two `<Label … :for="controlId">` lines). Append the ask to `brix-asks.md`, with that evidence and the kontorfix rows affected.

- [ ] **Step 5: Run, expect PASS**: the vitest paths, `ddev artisan test --filter=HealthService`, lint, types, colour check.

- [ ] **Step 6: Commit** `fix(admin): settings probe, mail, health and save bar polish` (7b-14, 7b-9, 7b-8, 7b-13, 7b-10, 7b-11, 7b-12a, 7b-15, 7b-2).

---

### Task 10: Activity, status and dashboard clean-up (U8: 7a-resets, 7a-empty, 7a-seg, 7a-byline, 7a-dialog-a11y, 7a-emptytext, 7a-refresh, 7a-busy, 7a-T4a, 7a-T4b, 7a-T6, 7a-T8)

**Files:**
- Modify:
  - `pages/admin/activity/Index.vue:43-55,86-130`, `composables/useActivityQuery.ts:90-99` and its test;
  - `lib/activityPresentation.ts:97-143,248-273` and its test;
  - `components/kontorfix/ActivityDetailDialog.vue:30-65`;
  - `components/kontorfix/ActivityTimeline.vue:28-82`;
  - `components/kontorfix/activityTimeline.ts:55-70` and its test;
  - `pages/admin/status/Index.vue:51-63`, `pages/Dashboard.vue:~204`.
- Create: `pages/admin/activity/activityWiring.test.ts` (source tests for the activity index, the dialog, status and dashboard)

**Interfaces:**
- Produces `scopeLabel(scope: ActivityScope): string | null`, the joined parts without the „Gefiltert auf “ prefix. `scopeNotice` becomes `'Gefiltert auf ' + scopeLabel`.
- Produces `activityFilterPills(logLabel: string | null, scope: ActivityScope): { id: 'log' | 'scope'; label: string }[]`.
  - The log pill is `Bereich: …`; the scope pill is `scopeLabel`.
  - In that order; empty when neither is set.
- Produces `clearSubject(): void` in `useActivityQuery`. It syncs `subject_type`, `subject_id` and `causer` to `undefined`, and leaves `log` alone.
- The index's `@remove(id)` runs `setLog('')` for `'log'` and `clearSubject()` for `'scope'`. The FilterBar `@reset` stays `clearScope`.
- `ACTIVITY_COPY` changes:
  - adds `detailDescription: 'Die Felder, die dieser Eintrag geändert hat.'`;
  - adds `rawLabel: 'Rohdaten'` and `sortLabel: 'Sortierung'`;
  - removes `perPageLabel`;
  - `filteredEmptyText` with `scope.causer` set but `scope.causer.name === null` returns `Für diese Auswahl gibt es keine Einträge.`.
- `toTimelineItems` returns `{ items, entries, outcomes: Map<string | number, string> }`. It fills `outcomes` from each burst row while it maps. `burstOutcomes` is deleted.

- [ ] **Step 1: Re-verify 7a-dialog-a11y and 7a-T8**, and note the result in the report.
  - **7a-dialog-a11y:** brix `Dialog` draws `description` screen-reader-only (`Dialog.vue`, the sr-only description block), and the visible meta line is in the body, so it is read twice. The JsonViewer `label` equals the Disclosure summary (`ActivityDetailDialog.vue:63-64`).
  - **7a-T8:** `Dashboard.vue:204` has no `v-if`. Find any `:class="[…, cond && '…']"` in `Dashboard.vue`. If none is left, the class part closes with that evidence.

- [ ] **Step 2: Write the failing tests.**
  - `activityPresentation.test.ts`:
    - `activityFilterPills('Pakete', { causer: { id: 'u', name: 'Ann' } })` → `[{ id: 'log', label: 'Bereich: Pakete' }, { id: 'scope', label: 'Nutzer Ann' }]`;
    - `activityFilterPills(null, {})` → `[]`;
    - `filteredEmptyText({ causer: { id: 'u', name: null } }, 'Pakete')` does not contain `'Unbekannt'`;
    - `'perPageLabel' in ACTIVITY_COPY` is `false`.
  - `activityTimeline.test.ts`, `it('carries the burst outcome in the item map')`: build three sync entries (two `synced`, one `failed`, three subjects), `groupBursts`, then `toTimelineItems(rows, …).outcomes.get('burst-<first id>')` equals `burstOutcome(entries)`. No faked outcome.
  - `useActivityQuery.test.ts`: `clearSubject()` syncs the three keys to `undefined` and keeps `log`.
  - `activityWiring.test.ts` (source):
    - `Index.vue` does not contain `ACTIVITY_COPY.resetFilter` (one reset: the FilterBar's);
    - `<EmptyState` carries `variant="no-results"` and no `#actions`;
    - `:group-label="ACTIVITY_COPY.sortLabel"`;
    - the `#active` slot renders when `filterPills.length > 0`;
    - `ActivityDetailDialog.vue` uses `ACTIVITY_COPY.byLine(` for the „von“ text, and has no literal `>von <` and no `'System'`;
    - `:description="ACTIVITY_COPY.detailDescription"`;
    - the JsonViewer `:label="ACTIVITY_COPY.rawLabel"`;
    - `ActivityTimeline.vue` contains `view.lines.get(item.id)` at most once (one lookup, e.g. a `#default="{ item }"` slot with a `v-for` alias or a `line(item)` helper);
    - status `Index.vue`: the refresh `Button` has `:loading="busy"`, no `:disabled`, and no `<RefreshCw` inside it, and `:aria-busy="busy"` (no string);
    - `Dashboard.vue`: the recent time span has `v-if="r.synced_at"`.

- [ ] **Step 3: Run, expect FAIL.**

- [ ] **Step 4: Implement** as the Interfaces say.
  - The Callout keeps its notice text and loses its button.
  - Before deleting `perPageLabel` and `burstOutcomes`, run `grep -rn "perPageLabel\|burstOutcomes" resources/js` → only the lines removed.
  - If `ACTIVITY_COPY.resetFilter` ends up unused (`grep -rn "resetFilter" resources/js`), remove it.

- [ ] **Step 5: Run, expect PASS**: the full vitest suite, lint, types, colour check.

- [ ] **Step 6: Commit** `refactor(activity): one reset, plain labels and tidier timeline wiring` (the twelve ids).

---

### Task 11: Personal settings pages (U9: 7b-7, 8a-9a, 8a-10, 8a-11, 8a-12, 8a-13; U11: 8a-10b)

**Files:**
- Modify:
  - `pages/admin/storage/Index.vue:204`;
  - `pages/settings/TwoFactor.vue:23-24,104-130,158-164`;
  - `pages/settings/Passkeys.vue:104-123`, `pages/settings/security.ts` and its test;
  - `pages/settings/Profile.vue:113-120`;
  - `pages/settings/Password.vue:10-30`, `pages/settings/account.ts` and its test;
  - `pages/settings/partials/PasswordProofDialog.vue:38-49`.
- Create: `pages/settings/settingsPagesWiring.test.ts` (source tests)

**Interfaces:**
- Produces `shouldRefocus(was: { busy: boolean }, now: { busy: boolean; open: boolean; error?: string; refusal?: string | null }): boolean` in `account.ts`.
  - True when a request just finished (`was.busy && !now.busy`) while the dialog is open with an error or a refusal.
  - So the same message repeated still refocuses.
  - The dialog watches `[busy, error, refusal]` and calls `focusField()` when it is true. It keeps today's trigger on a changed error.
- Produces `PasskeyView = PasskeyRow & { meta: ReturnType<typeof passkeyMeta> }`. `Passkeys.vue` maps the rows once in a `computed`, and the template reads `p.meta`, with no `as string`.
- `PROFILE_EMAIL_NOTE_ID = 'profile-email-note'` in `account.ts`. The note `<p>` gets that id, and the input binds `:aria-describedby="[attrs['aria-describedby'], PROFILE_EMAIL_NOTE_ID].filter(Boolean).join(' ')"`.
- **7b-7:** every hand-padded wrapper becomes brix `SettingsBlock`. These are `px-[18px] pt-1.5 pb-3.5` on the storage test card, the TwoFactor footer (`px-[18px] py-3`) and the two Passkeys callout wrappers. If a footer slot needs the top rule, keep `border-t border-border` on the block.

- [ ] **Step 1: Write the failing tests.**
  - `account.test.ts`, `shouldRefocus`:
    - `({ busy: true }, { busy: false, open: true, error: 'Falsch' })` → `true`;
    - the same `error` on a second finish → `true` (the 8a-10 repeat);
    - `open: false` → `false`;
    - no error and no refusal → `false`;
    - `was.busy === false` → `false`.
  - `security.test.ts`: `passkeyMeta` for a row with `last_used_at_iso` returns `iso` typed `string`. Use `expectTypeOf`, or assert the value; this is the no-cast case.
  - `settingsPagesWiring.test.ts` (source):
    - no file of `pages/settings/*.vue` or `pages/admin/storage/Index.vue` contains `px-[18px]`;
    - `TwoFactor.vue` calls `usePage()` at the top level, not inside `computed(`;
    - the setup rows (QR, secret, codes) render as stacked blocks: `SettingsBlock` with a label and hint above the control, in place of the side-by-side `SettingsRow`.
      - The mockup is `.superpowers/brainstorm/11801-1797572701/content/settings-8a2.html`, class `.sr.stack` (`grid-template-columns: 1fr`, the control under its label, the copy field capped at `max-width: 420px`).
      - The deferral is recorded in `.superpowers/sdd/group-8-settings/8a-ledger.md:36`.
    - `Profile.vue` binds `PROFILE_EMAIL_NOTE_ID` on the note and in the input's `aria-describedby`;
    - `Password.vue` has no `defineProps`, has `defineOptions({ inheritAttrs: false })`, and its `onError` takes the errors argument (`onError: (errors) =>`) and passes it to `passwordErrorPlan(errors)`;
    - `Passkeys.vue` has no `as string` and no `passkeyMeta(p)` in the template, and has the three branches: `v-if="supported"` row, `v-else` unsupported Callout, `SettingsList v-if=` / `EmptyState v-else`.
  - **8a-10b**, `PasswordProofDialog`, source: the dialog has `:persistent="props.busy"`; `@submit.prevent="emit('submit')"` on the form; the watch source includes `props.busy` and calls `shouldRefocus(`.
  - **8a-12 flow:** `twoFactorState` covers start → setup → confirm → active and cancel → off (existing cases plus one for `{ enabled: false, confirmed: false, setup: null }` after a cancel). Source: the confirm form posts `route('two-factor.confirm')`, and both dialogs end in `route('two-factor.disable')`.
  - **8a-11 copy constant:** `PASSWORD_COPY` keeps its keys (snapshot of `Object.keys`).

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement** as the Interfaces say.
  - Before removing the `Password.vue` props, run `grep -rn "mustVerifyEmail\|className\|props.status\|\bstatus\b" resources/js/pages/settings/Password.vue` → only the declarations. The server keeps sending `mustVerifyEmail` and `status` (contract).
  - **8a-10, re-verify:** confirm by reading that the existing watch on `[error, refusal]` misses a repeated identical error. If it does not miss one, close 8a-10 with that evidence and keep the tests as pins.

- [ ] **Step 4: Run, expect PASS**, plus lint, types, colour check, build.

- [ ] **Step 5: Commit** `refactor(settings): shared blocks, stacked 2fa rows and steady refocus` (7b-7, 8a-9a, 8a-10, 8a-10b, 8a-11, 8a-12, 8a-13).

---

### Task 12: Theme colours and the progress bar (U10: G1-8, G1-9, G1-15, G1-19)

**Files:**
- Modify:
  - `resources/css/themes/kontorfix.css:125,214,217`;
  - `resources/css/app.css:40-47`;
  - `resources/js/theme/kontorfixTheme.test.ts:9-19`, `resources/js/theme/appStylesheet.test.ts`;
  - `resources/js/app.ts:44-46`, `resources/js/lib/appearance.ts` and its test.

**Interfaces:**
- Dark `--sidebar-accent: #2f2c31` (D4).
  - Before committing, run the theme's contrast check (`checkTheme` in the existing test). The spec measured 5.58 and 10.9.
  - If the contract check fails on `#2f2c31`, stop and report. Do not pick another value.
- `--sidebar-ring: var(--brand-dark)` (light) and `var(--brand)` (dark).
- `.kfx-portal-tabs` keeps `--primary: var(--brand-alt)` and sets `--primary-on-wash: var(--foreground)`, so the label is foreground ink and the underline verdigris (D5). Update the comment.
- Produces `progressColour(read: (name: string) => string = cssVar, fallback = '#d07a45'): string` in `lib/appearance.ts`.
  - It returns the trimmed value of `--brand` read from `document.documentElement`, or `fallback` when the read is blank or throws.
  - `app.ts` passes `progress: { color: progressColour() }` after `bootAppearance()`.
- Produces `declarations(sheet: string, selector: string): Map<string, string>` in `kontorfixTheme.test.ts`, replacing `block()`.
  - It finds the rule whose selector list (whitespace normalised) starts with `selector`, at any brace depth and with any formatting.
  - It splits declarations on `;` outside parentheses.
  - The existing assertions read `declarations(css, …).get('--x')`.

- [ ] **Step 1: Write the failing tests.**
  - `kontorfixTheme.test.ts`:
    - the dark map's `--sidebar-accent === '#2f2c31'`;
    - light `--sidebar-ring === 'var(--brand-dark)'`, dark `=== 'var(--brand)'`;
    - `it('reads a rule however it is formatted')`: `declarations('a{--x:1}\n.b ,\n .c {  --y : 2 ; }', '.b,.c')` → `--y` is `'2'`.
  - `appStylesheet.test.ts`: the `.kfx-portal-tabs` rule sets `--primary-on-wash: var(--foreground)` and `--primary: var(--brand-alt)`.
  - `appearance.test.ts`:
    - `progressColour(() => ' #d07a45 ')` → `'#d07a45'`;
    - `progressColour(() => '')` → `'#d07a45'`;
    - `progressColour(() => { throw new Error(); })` → `'#d07a45'`.

- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement.** **Step 4: Run, expect PASS** (`ddev exec "npx vitest run resources/js/theme resources/js/lib/appearance.test.ts" </dev/null`), plus the colour check and the build.

- [ ] **Step 5: Commit** `style(theme): copper sidebar accent, ink portal tabs and a brand progress bar` (G1-8, G1-9, G1-15, G1-19).

---

### Task 13: No light flash for dark users (U10: G1-10, own commit)

**Files:**
- Create:
  - `resources/js/lib/appearanceBoot.ts`, `resources/js/lib/appearanceBoot.test.ts`;
  - `scripts/appearance-boot.mjs`;
  - `resources/views/partials/appearance-boot.blade.php` (generated, committed).
- Modify:
  - `resources/views/app.blade.php:10-14`, `resources/js/app.ts:27-28`;
  - `package.json` (`build`, new `appearance:boot`; `esbuild` as an explicit devDependency at Vite's version if `npm ls esbuild` shows it only as transitive);
  - `docker/Dockerfile` (after line 56).
- Test: `tests/Feature/Http/AppearanceBootTest.php` (new)

**Interfaces:**
- `lib/appearanceBoot.ts` (relative imports only, no `@/`, so esbuild needs no alias):
  - `APPEARANCE_BOOT_OPTIONS = { prefix: 'kontorfix', fallbackTheme: 'kontorfix', knownThemes: ['kontorfix'], defaultMode: 'system' } as const`. These are the same options `bootAppearance()` gives `initAppearance` (`lib/appearance.ts:29-35`).
  - `LEGACY_MIGRATION_SCRIPT: string`, an ES5 mirror of `migrateLegacyAppearance` (exact text below).
  - `appearanceBootPartial(): string`, the whole Blade file.
- `bootAppearance()` stays. It runs again once the bundle loads, harmlessly, and keeps the migration for storage the inline script could not reach.

The legacy script, exact text:

```js
(function(){try{var s=window.localStorage,l=s.getItem("appearance");if(l!==null){if((l==="light"||l==="dark"||l==="system")&&s.getItem("kontorfix.mode")===null)s.setItem("kontorfix.mode",l);s.removeItem("appearance");}}catch(e){}})();
```

The partial: a generated-file Blade comment, then one script element. The script texts sit inside `@verbatim`, so a `{{` or `@` in a later brix body can never be compiled as Blade. The nonce attribute stays outside it.

```blade
{{-- Generated by scripts/appearance-boot.mjs from brix's appearanceBootScript(). Do not edit. --}}
<script nonce="{{ \Illuminate\Support\Facades\Vite::cspNonce() }}">@verbatim<LEGACY_MIGRATION_SCRIPT><appearanceBootScript(APPEARANCE_BOOT_OPTIONS)>@endverbatim</script>
```

The two `<…>` stand for the raw texts, concatenated. Neither text contains `<`.

The generator, which the signatures leave open:

```js
// scripts/appearance-boot.mjs
import { build } from 'esbuild';
const out = await build({ entryPoints: ['resources/js/lib/appearanceBoot.ts'], bundle: true,
  format: 'esm', platform: 'node', write: false });
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
writeFileSync('resources/views/partials/appearance-boot.blade.php', mod.appearanceBootPartial());
```

- `package.json`: `"appearance:boot": "node scripts/appearance-boot.mjs"`, and `"build": "node scripts/appearance-boot.mjs && vite build"`.
- `docker/Dockerfile`, in the `app` stage after line 56: `COPY --from=assets /app/resources/views/partials/appearance-boot.blade.php ./resources/views/partials/appearance-boot.blade.php`.
- `app.blade.php`: `@include('partials.appearance-boot')` right after the favicon link, before `@routes` and `@vite`. Update the "only inline script" comment.

- [ ] **Step 1: Write the failing tests.**
  - `appearanceBoot.test.ts`:
    - `appearanceBootPartial()` contains `'@verbatim' + LEGACY_MIGRATION_SCRIPT + appearanceBootScript(APPEARANCE_BOOT_OPTIONS) + '@endverbatim'` (the boot script imported from `@noix-dev/brix-core`) exactly once, inside the one `<script nonce="{{ … }}">` element;
    - `readFileSync('resources/views/partials/appearance-boot.blade.php', 'utf8') === appearanceBootPartial()` (the drift check);
    - `LEGACY_MIGRATION_SCRIPT` has no `<`.
  - Pest, `AppearanceBootTest.php`:
    - `it('boots the appearance inline with the csp nonce')`: with `config(['security.csp' => 'enforce'])`, or the key `SecurityHeaders::cspMode()` reads, `get('/login')` contains `'<script nonce="'.Vite::cspNonce().'">'` and `kontorfix.mode`;
    - the boot script comes before the first `<script type="module"` in the body;
    - `it('boots without a nonce when csp is off')` → still contains the script.

- [ ] **Step 2: Run, expect FAIL** (file missing).

- [ ] **Step 3: Implement**, then run `ddev exec "npm run appearance:boot" </dev/null` and `ddev mutagen sync`.

- [ ] **Step 4: Run, expect PASS**: the vitest file, `ddev artisan test --filter=AppearanceBoot`, `ddev npm run build` (it regenerates the partial; `git diff --stat resources/views/partials` shows no change), the colour check. Manual check (controller, Task 19): a hard reload in dark mode with `SECURITY_CSP=enforce`, no light flash and no CSP violation in the console.

- [ ] **Step 5: Commit** `fix(shell): apply the stored appearance before first paint` (G1-10). This is its own commit.

---

### Task 14: The Cmd-K scope hint (U10: G1-14)

**Files:**
- Modify:
  - `components/kontorfix/ConsoleSearch.vue:45-57`;
  - `lib/consoleSearch.ts` (constant) and `lib/consoleSearch.test.ts`.

**Interfaces:**
- Produces `CONSOLE_SEARCH_PLACEHOLDER = 'Pakete, Registries, Kunden suchen…'` in `lib/consoleSearch.ts`.
- `ConsoleSearch.vue` wraps `<ResultWindow>` in `<LabelScope :labels="{ resultWindowPlaceholder: CONSOLE_SEARCH_PLACEHOLDER }">`.

- [ ] **Step 1: Write the failing tests.**
  - `consoleSearch.test.ts`: the constant names the section headings the search returns. It contains each of `'Pakete'`, `'Registries'` and `'Kunden'`, which are the headings built at lines 36, 47 and 58.
  - A source test on `ConsoleSearch.vue`: `<LabelScope` with `resultWindowPlaceholder: CONSOLE_SEARCH_PLACEHOLDER`.

- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS**, plus lint and types. Before committing, check in `ResultWindow.vue` that `labels.resultWindowPlaceholder` comes from `useFamilyLabels`, so the provided scope reaches it. If it does not, revert and ledger G1-14 as a brix ask instead.

- [ ] **Step 5: Commit** `fix(shell): name what the console search finds` (G1-14).

---

### Task 15: Close the test gaps (U11: G9-7, G9-3, G9-12, 8a-7, 8a-8, 8a-9b, G1-16)

U11's other two ids moved: 7b-14 is in Task 9, as the guard for 7b-12a, and 8a-10b is in Task 11, beside the 8a-10 fix.

**Files:**
- Modify:
  - `tests/Feature/Settings/ExpiryByDayTest.php` (add two cases);
  - `tests/Feature/Http/HistoryEncryptionTest.php:44-51`;
  - `resources/js/pages/portal/portalTokens.test.ts:38`;
  - `tests/Feature/Settings/SelfDeleteGuardTest.php:1-10` and its uses;
  - `tests/Feature/Settings/ProfileUpdateTest.php` (add), `tests/Feature/Settings/SettingsRoutesTest.php:16-22`, `tests/Feature/Settings/PasskeyManagementTest.php` (add);
  - `tests/Feature/Settings/TwoFactorSetupCancelTest.php:5-19`;
  - `resources/js/lib/settingsNav.ts:51-56`, `resources/js/components/kontorfix/ShellToasts.vue:75-79`, `resources/js/lib/shellToasts.test.ts`;
  - `resources/js/lib/consoleNav.test.ts`.
- Create: `resources/js/layouts/app/CustomerShell.test.ts`

**Interfaces:** None new. Tests only, plus `as const` and one re-indent.

- [ ] **Step 1: Server tests.**
  - **G9-7**, in `ExpiryByDayTest.php`, in the shape of lines 17-26 (the frozen clock comes from `beforeEach`):
    - `it('refuses today and accepts tomorrow as end of day on a console token')`: an operator admin; `post('/admin/tokens', ['name' => 'a', 'organization_id' => $org->id, 'group_id' => $group->id, 'expires_at' => '2026-12-19'])` → error `'Das Ablaufdatum muss frühestens morgen sein.'`; `'2026-12-20'` → stored `'2026-12-20 23:59:59'`;
    - `it('… on a portal token')`: the same on `post(route('portal.tokens.store', ['organization' => $org->slug]), …)`, with a member of `$org` and a `group_id` of that org, as `RegistrySetup` posts it.
  - **G9-3:** use `UserRole::Admin` / `UserRole::Member` in place of `'admin'` / `'member'`. Replace `default =>` with `'portal setup' => [$member, '/c/acme/setup']` and no default, so an unknown key throws `UnhandledMatchError`.
  - **8a-7:**
    - in `SelfDeleteGuardTest.php`, drop the global `const` and the file-top `guardSuperAdmin()`: put the message in `beforeEach` as `$this->message` and inline the factory call;
    - `it('flashes success beside the status on a changed address')` (`ProfileUpdateTest`, with a deliverable mailer as the existing test does): `assertSessionHas('status', 'verification-link-sent')` and `assertSessionHas('success', 'Profil gespeichert.')`;
    - in the existing rollback test (`ProfileUpdateTest.php:169`), add `assertSessionMissing('success')`;
    - `SettingsRoutesTest` `'rejects a seven-character password'` asserts the message `'Das Feld Passwort muss mindestens 8 Zeichen lang sein.'`, built from `lang/de/validation.php` `min.string` and `attributes.password`. If the rule words it otherwise, read the actual text from the lang file and pin that;
    - `PasskeyManagementTest`, `it('sends the last use as an iso time')`: a passkey with `last_used_at` set → `passkeys.0.last_used_at_iso` matches `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}([+-]\d{2}:\d{2}|Z)$/`.
  - **8a-8:**
    - `beforeEach` ends with `expect($this->user->fresh()->hasEnabledTwoFactor())->toBeTrue()` and the setup unconfirmed;
    - `'cancels with the password'` runs with `withSession(['auth.password_confirmed_at' => time() - 301])`, proving the typed password carries a stale session.
  - Run `ddev artisan test --filter='ExpiryByDay|HistoryEncryption|SelfDeleteGuard|ProfileUpdate|SettingsRoutes|PasskeyManagement|TwoFactorSetupCancel'` → PASS. A case that fails reveals a bug: stop and report it.

- [ ] **Step 2: Client tests.**
  - **G9-12:** `expiresAtFor('7' satisfies TokenExpiryChoice, '2026-12-31')`.
  - **8a-9b:**
    - `SETTINGS_COPY` gets `as const`;
    - re-indent the `show(deliverVisit(` call in `ShellToasts.vue` to Prettier's shape (`ddev exec "npx prettier --write resources/js/components/kontorfix/ShellToasts.vue" </dev/null`);
    - in `shellToasts.test.ts`, `it('does not deliver the same flash object twice on a settings page')`: `first = deliverVisit(null, { portal: null, url: '/settings/profile', flash }, 'portal')`, then `deliverVisit(first.delivered, { portal: null, url: '/settings/profile', flash }, 'portal').message` is `null`;
    - in `CustomerShell.test.ts` (source), `<ShellToasts v-if="toasts" audience="portal" />`, and `toasts` is `portal.value !== null || isSettingsPath(page.url)`.
  - **G1-16:** in `consoleNav.test.ts`, `it('pins the console paths')`: for a super user, the flattened `to` values equal the list at `lib/consoleNav.ts:50-111` in order. Write that list out literally in the test, from `'/dashboard'` to `'/admin/activity'`.
  - Run the vitest paths, lint, types → PASS.

- [ ] **Step 3: Commit** in two commits:
  - `test: pin date-only expiry, role datasets and settings flashes` (G9-7, G9-3, 8a-7, 8a-8);
  - `test: pin console paths, settings toasts and the expiry choice type` (G9-12, 8a-9b, G1-16).

---

### Task 16: Settings nav double highlight, reproduce first (U10: G9-14)

**Files:** none unless it reproduces.

The implementer does nothing here. The controller runs this check during the browser walk (Task 19), after all other tasks.

- [ ] **Step 1 (controller): Reproduce.**
  - Open `/settings/profile`. Click „Passwort“, then „Zwei-Faktor“, then press Back.
  - Look at the settings nav. Read the DOM: `document.querySelectorAll('[aria-current="page"]')` inside the settings nav.
  - Also check whether a second item only looks highlighted, through `:hover`/`:focus-visible` or brix NavItem state.

- [ ] **Step 2 (controller): Act on the outcome.**
  - **Not reproduced** (one item current, no second look-alike): close G9-14 in the ledger with that evidence.
  - **Two `aria-current` items:** the cause is kontorfix's (`layouts/settings/Layout.vue:27-40`, `lib/settingsNav.ts` `currentSettingsHref`). Fix it through the normal fix loop:
    - a vitest that `currentSettingsHref` gives one href for the Back URL;
    - commit `fix(settings): mark one nav item current after back`.
  - **One `aria-current`, but a second item styled as current** (focus ring, hover, NavItem state): append a brix ask to `brix-asks.md` with the element, its classes and the state, then close the item here.

---

### Task 17: Docs and tidy (U13: G9-11, G9-13, G6-doc, G1-12, G1-13, G1-12b)

**Files:**
- Modify:
  - `docs/development.md:584-592`, `.env.example`, `config/inertia.php:136-139`;
  - `resources/js/composables/useHeldFlash.ts:49-55` and its test;
  - `resources/js/pages/admin/users/users.ts:146-160`;
  - `resources/js/lib/breadcrumbs.ts`, its test and `layouts/app/ConsoleShell.vue:50`;
  - `resources/js/lib/consoleNav.ts:39-43` and `consoleNav.test.ts:68` (the member case);
  - `resources/js/types/index.ts:91-93`, `resources/js/lib/navPath.ts:3-9`.

**Interfaces:**
- Produces `appBase(): string` in `lib/breadcrumbs.ts`.
  - `@routes` emits `const Ziggy={…}` (`vendor/tightenco/ziggy/src/Output/Script.php:19`). That is a top-level lexical binding, not a property of `globalThis`.
  - So read it the way ziggy-js does (`vendor/tightenco/ziggy/src/js/Router.js:17`): `declare const Ziggy: { url?: string } | undefined;`, then `typeof Ziggy !== 'undefined' ? Ziggy?.url : undefined`.
  - It returns that URL's origin (`new URL(…).origin`), else `window.location.origin`, else `''` without a window.
- `ConsoleShell` passes `appBase()` to `toBreadcrumbs`, whose signature stays.
- `scrubFlash` returns at once when `typeof window === 'undefined'`.

- [ ] **Step 1: Write the failing vitests.**
  - `breadcrumbs.test.ts`:
    - `toBreadcrumbs([{ title: 'A', href: 'http://kontorfix.test/admin/x' }, { title: 'B', href: '' }], 'http://kontorfix.test')[0].to` → `'/admin/x'`;
    - with `vi.stubGlobal('Ziggy', { url: 'http://kontorfix.test/' })` (`typeof Ziggy` sees a global property as well as the browser's lexical binding) and `window` absent, `appBase()` → `'http://kontorfix.test'`. Unstub after.
  - `useHeldFlash.test.ts`: with `window` undefined, `await scrubFlash(['plainTextToken'])` resolves, and `router.replace` was not called.

- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement.**
  - **G9-11:**
    - In `docs/development.md`, beside the "HTTPS is required" bullet, add: "`INERTIA_ENCRYPT_HISTORY=true` turns history encryption on for every page and bypasses that guard, so plain HTTP hangs every page again. Leave it unset."
    - In `.env.example`: `# INERTIA_ENCRYPT_HISTORY=false  # never true over plain HTTP; see docs/development.md`.
    - In `config/inertia.php:138`, a comment pointing at `App\Support\HistoryEncryption`.
  - **G6-doc:** move the „What ‚Anlegen‘ posts“ line to a docblock directly on `createPayload`. `accessModeChange` keeps its own.
  - **G1-13:**
    - `grep -rn "consoleNav(" resources/js | grep -v test` must show only `ConsoleShell`, which `chooseShell` mounts for console users (grep `chooseShell` to confirm).
    - Then delete the `!can.console` branch and the test `'shows a member without console access the portal only'`.
    - Keep the comment's capability list true.
  - **G1-12b (re-verify):**
    - `types/index.ts:91-93` names brix `NavNode` children instead of `SidebarMenuSub`, and says „E-Mail“ and „Speicher“.
    - Make `navPath.ts`'s header wording match the code (no claim about the in-app browser that is no longer true).
    - If both already match, close with evidence.

- [ ] **Step 4: Run, expect PASS**: the vitest paths, lint, types, `ddev artisan test --filter=HistoryEncryption`.

- [ ] **Step 5: Commit** `docs: warn about the history encryption flag and tidy stale comments` (G9-11, G9-13, G6-doc, G1-12, G1-13, G1-12b).

---

### Task 18: A sturdier colour check (U12: G9-1), last

**Files:**
- Modify: `scripts/check-colours.mjs`, `scripts/check-colours.d.mts`, `resources/js/theme/colourCheck.test.ts`.

**Interfaces:**
- `findFixedColours(source: string): { line: number; match: string }[]` keeps its signature. Its comment stripping becomes string-aware.
- Produces `findFixedColoursInCss(source: string): { line: number; match: string }[]`. It strips comments string-aware, then reports colour utilities only:
  - in `@apply` lists;
  - in selectors (the text before `{`) that name a utility class, including escaped variants (`.hover\:text-white`).
  - Declarations (`--x: #fff;`, `color: var(--brand)`) are never matched.
- `walk()` yields:
  - `.vue`, `.ts` and `.mjs` under `resources/js` (not `*.test.ts` / `*.test.mjs`), checked with `findFixedColours`;
  - `.css` under `resources/css`, checked with `findFixedColoursInCss`.

The stripper, which the signatures leave open: a single pass that keeps line numbers.
- State: code, `'…'`, `"…"`, `` `…` ``, `/*…*/`, `//…`, `<!--…-->`.
- Backslash escapes are honoured in strings. A `'` or `"` string also ends at a newline, so a stray apostrophe in template text cannot swallow the file.
- `//` starts a comment only at line start or after whitespace, as today (`https://` survives).
- Comment characters become spaces, newlines are kept, and string contents are kept.

- [ ] **Step 1: Run the widened scan on today's tree first.** Do this with the new walk and the old matcher in a scratch copy, or after Step 4 before committing. List every hit in the report:
  - a real hit is moved to a theme role in this task;
  - a false positive means the matcher is fixed, never excluded.

- [ ] **Step 2: Write the failing tests** (`colourCheck.test.ts`), with multi-line fixtures:
  - `"const s = '/* not a comment';\nconst c = 'bg-red-500';"` → one hit, line 2;
  - `'/*\n bg-red-500\n*/\nclass="text-white"'` → one hit, `text-white`, line 4;
  - ``'const t = `\n  bg-black/80\n`;'`` → one hit, line 2;
  - `"<p>Don't</p>\n<div class=\"bg-red-500\">"` → one hit, line 2;
  - `findFixedColoursInCss('.x {\n  @apply bg-red-500;\n}')` → one hit, line 2;
  - `findFixedColoursInCss('.hover\\:text-white:hover { color: red; }')` → one hit;
  - `findFixedColoursInCss(':root {\n  --sidebar-ring: #a85a2e;\n  color: var(--brand);\n}')` → none;
  - `findFixedColoursInCss('/* .bg-red-500 */ .a { content: "/*"; }\n.b { @apply text-white; }')` → one hit, line 2.
  - The existing single-line cases stay unchanged.

- [ ] **Step 3: Run, expect FAIL.** **Step 4: Implement**, then update `check-colours.d.mts`.

- [ ] **Step 5: Run, expect PASS.**
  - `ddev exec "npx vitest run resources/js/theme/colourCheck.test.ts" </dev/null`.
  - Then `ddev npm run check:colours` → exit 0 with every real hit fixed.
  - Then the full vitest suite and the build.

- [ ] **Step 6: Commit** `ci: scan styles and scripts in the colour check, string-aware` (G9-1).

---

### Task 19: Browser walk (controller)

Not an implementer task.

First the controller runs the full gate, and every check must be green before the walk:
- `ddev artisan test` and `ddev exec "npx vitest run" </dev/null`;
- `ddev exec "npm run lint:check" </dev/null` and `ddev exec "npm run types" </dev/null`;
- `ddev exec vendor/bin/phpstan analyse` and `ddev npm run check:colours`;
- `ddev npm run build`.

Then the controller walks it after Tasks 1–18 with the built-in browser on DDEV, using the walk setup from group 9: back up `.env`, set `APP_URL` to the 127.0.0.1 web port and `config:clear`. Afterwards, restore `.env` and delete the test data.

- **Light, dark and phone width:**
  - the settings pages (Profile, Password, 2FA, Passkeys);
  - the admin mail, storage and system pages, the activity page and the status page;
  - one portal page.
- **G9-14:** run Task 16.
- **7b-D8:** on mail and storage, change the host or endpoint and probe or save with the secret empty → the field error. Retype → it runs.
- **G9-6 / G9-9:**
  - with a stale stamp (tinker, 20 min ago): type into an inline token form past the deadline → the form stays, with the confirm button above it;
  - from `RegistrySetup` on all three mounts, confirm → back with the form open, and the URL has no `create`.
- **8a-6:** as the only super-admin, the delete row is disabled with the refusal text.
- **G6-badge:** an operator-org admin without the flag shows the badge.
- **7a-sweeper:** with the browser zone differing from the app zone, an activity entry near midnight sits under its local day, and the Sweeper's last-run title shows a local time.
- **7a-resets:** a filtered-empty activity view shows one reset.
- **7b-2:** a clean `SettingsTab` (organization „Einstellungen“) shows no empty band under the form.
- **G1-8, G1-9, G1-19:** the dark nav hover and active state; the portal tab label ink with a verdigris underline; the progress bar copper.
- **G1-10:** a hard reload in dark mode with `SECURITY_CSP=enforce` → no light flash, no CSP violation in the console.
- **G1-14:** Cmd-K shows „Pakete, Registries, Kunden suchen…“.
- **8a-4:** „Als Textdatei speichern“ in Safari downloads the file. If Safari is not available, say so in the ledger.
- **8a-12:** the 2FA setup rows are stacked as in the mockup.

Record the results in the ledger. Fix anything found through the normal fix loop.

---

## Coverage

| id | task | id | task | id | task |
|---|---|---|---|---|---|
| G9-2 | 1 | 7a-FixA | 7 | 7a-T4b | 10 |
| G9-10 | 1 | 7a-T3b | 7 | 7a-T6 | 10 |
| G9-5 | 1 | 7a-debounce | 7 | 7a-T8 | 10 |
| 7b-D8 | 2 | 7b-9 | 9 | 7b-7 | 11 |
| G9-6 | 3 | 7b-8 | 9 | 8a-9a | 11 |
| G9-9 | 3 | 7b-13 | 9 | 8a-10 | 11 |
| 8b-11 | 4 | 7b-10 | 9 | 8a-11 | 11 |
| 7b-12b | 4 | 7b-11 | 9 | 8a-12 | 11 |
| 8a-4 | 4 | 7b-12a | 9 | 8a-13 | 11 |
| 8a-6 | 5 | 7b-15 | 9 | 8a-10b | 11 |
| G6-badge | 6 | 7b-2 | 9 | G1-8 | 12 |
| 7a-sweeper | 7 | 7b-14 | 9 | G1-9 | 12 |
| 7b-4 | 8 | 7a-resets | 10 | G1-15 | 12 |
| 7b-5 | 8 | 7a-empty | 10 | G1-19 | 12 |
| 7b-6 | 8 | 7a-seg | 10 | G1-10 | 13 |
| 8b-2 | 8 | 7a-byline | 10 | G1-14 | 14 |
| G9-7 | 15 | 7a-dialog-a11y | 10 | G9-14 | 16 |
| G9-3 | 15 | 7a-emptytext | 10 | G9-11 | 17 |
| G9-12 | 15 | 7a-refresh | 10 | G9-13 | 17 |
| 8a-7 | 15 | 7a-busy | 10 | G6-doc | 17 |
| 8a-8 | 15 | 7a-T4a | 10 | G1-12 | 17 |
| 8a-9b | 15 | G1-16 | 15 | G1-13 | 17 |
| G1-12b | 17 | G9-1 | 18 | | |

68 ids, each in exactly one task. Closed without a task, per the spec: 8a-5, 7b-ledger, D9, D10.
