# brix group 8b: Settings part 2 (Zugriffstokens, API-Keys) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `settings/AccessTokens` and `settings/ApiKeys` on brix from the approved 8b mockup. This includes X3 (revoke without a fresh password), P4 for both pages (one-time secrets stay one-time, history encryption, `clearHistory` on logout), P5 (brix revoke confirms), P6 (the token form tells the truth), P7 (the API key form knows the ceiling) and the token revoke aligned with the console (row kept, `revoked_at` set).

**Architecture:**
- **Backend first, two tasks with Pest:** tokens (props, revoke-and-keep, ungated revoke, history encryption) and API keys (props, ungated revoke, history encryption) plus `clearHistory` on logout.
- **Then one pure module** `pages/settings/access.ts` with every word and small decision of both pages, tested with vitest, plus a `wide` prop on the settings layout.
- **Then one task per page,** each with its create dialog and its revoke dialog as partials.
- **Then the removals and the browser walk.**

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used: SettingsCard, DataTable, SearchField, SelectField, ResultCount, Badge, RelativeTime, Button, EmptyState, Callout, Dialog, FormField, Input, SearchSelect, SegmentedChoice (per-option `disabled`), DatePicker (`min`/`max`), ConfirmDialog; kontorfix `SecretReveal`, `useHeldFlash`, `useConfirmVisit`, `useTableState`.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 8, "Per-page process").

**Inventory:** `.superpowers/sdd/group-8-settings/inventory.md`: §7 and §8 are the two pages; §0.1 routes and gates, §0.5 destructive acts, §0.6 secrets; §10 items 1, 7, 8, 10–12 bind here; §11 P4–P7, P9.

**Approved mockup:** `.superpowers/brainstorm/98581-1797683033/content/settings-8b.html`. Every "Vorschlag" mark was accepted. Screens are named below by their mockup caption; copy is taken from it verbatim.

**Decisions:** `.superpowers/sdd/group-8-settings/decisions.md`: X1–X3 and "8b mockups approved" (including the token revoke that keeps the row).

**Facts found while planning (not in the mockup, decided here):**
- `RegistryToken::issue()` applies `defaultExpiry()` when no date is given (`kontorfix.registry_token_ttl_days`, env `KONTORFIX_REGISTRY_TOKEN_TTL_DAYS`, default 0). So the empty-date hint depends on that value (new prop `tokenTtlDays`, plan copy for the non-zero case).
- `StoreAccessTokenRequest::authorize()` refuses every user without a home organization, memberships or not. So the "Kein Token möglich" notice shows whenever `home` is `null`, not only when there are no memberships.
- The app runs on UTC (`config/app.php` `timezone`). A last allowed day computed in a Berlin browser after local midnight is one day past the server's `now()->addDays(n)`. So the server sends that day as a string (`maxExpiresOn`), and the client does no ceiling arithmetic.
- Revoke-and-keep makes revoked rows visible wherever a list forgets `notRevoked()`: `Portal\SetupController@show` (`tokens`, line ~53) and `Portal\RegistryController@show` (`tokens`, line ~205) list the user's tokens without it. Console revokes and `RegistryTokenLifecycleService` already keep rows, so this is an existing gap the settings change widens; Task 1 closes it.
- No unique index on a token or key `name` (only `token_hash`, `key_hash`), so a new token under a revoked token's name is fine.

**Pattern code:**
- `pages/admin/tokens/Index.vue` + `tokens.ts`: brix `DataTable` on `useTableState`, `headColumns`, greyed revoked cells, status filter, `SecretReveal` held by `useHeldFlash`.
- `pages/admin/tokens/partials/RevokeTokenDialog.vue`: `ConfirmDialog` on `useConfirmVisit` with `guardOpen`, words taken when it opens.
- `pages/admin/robots/partials/IssueKeyDialog.vue`: create dialog with `useForm`, `SegmentedChoice`.
- `pages/settings/security.ts` + `Passkeys.vue` (8a): copy module style, `settingsCrumbs`, `SettingsCard`.
- `lib/dates.ts`: `formatDay('2026-12-10')` → `10.12.2026`.

Paths are relative to the repo root for PHP and to `resources/js/` for the frontend.

## Global Constraints

- **Contract** (inventory §10 items 1, 7, 8).
  - Inertia component names, route names and verbs stay. Middleware changes exactly once: `tokens.destroy` and `api-keys.destroy` leave the `password.confirm` group (X3/P9). `tokens.index/store` and `api-keys.index/store` keep it.
  - Flash keys `success`, `plainTextToken`, `plainApiKey` stay. Server `success` texts stay: „Token {name} erstellt.“, „Token widerrufen.“, „API-Key {name} erstellt.“, „API-Key widerrufen.“
  - Props stay, with these named additions (nothing removed):
    - `settings/AccessTokens`: each token gains `organization: string|null` (the token's organization name) and `status: 'active'|'expired'`; each group gains `organization: string` and `may_publish: boolean`; new `home: {name: string, may_publish: boolean}|null`; new `tokenTtlDays: number`.
    - Portal `tokens` lists (setup tab, registry page) no longer contain revoked tokens (bug fix, Task 1).
    - `settings/ApiKeys`: each key gains `status: 'active'|'expired'|'revoked'` and `revoked_at_iso: string|null`; new `maxTtlDays: number` and `maxExpiresOn: string|null` (`YYYY-MM-DD`, the last allowed day by the server's clock, `null` without a ceiling).
  - Token revoke: `revoked_at = now()` instead of a delete (owner decision); the index still lists only `notRevoked()` tokens. A changed test says why in its commit body.
  - Create sends `{name, group_id: string|null, ability, expires_at: string|null}` for tokens and `{name, permission, expires_at: string|null}` for keys; `''` becomes `null` (§10 item 7). Dates are `YYYY-MM-DD`.
- **Secrets.** A new token or key is shown only through `SecretReveal` fed by `useHeldFlash`. It is never put in a `title`, logged or sent to `console`. `tokens.index` and `api-keys.index` call `Inertia::encryptHistory()`; logout calls `Inertia::clearHistory()`. History encryption needs a secure context (HTTPS or 127.0.0.1/localhost).
- **Publish rule (P6).** „Veröffentlichen“ is enabled exactly when the selected scope's `may_publish` is true (`home.may_publish` for "Alle Registries"). Otherwise it is disabled and the form's `ability` is `read`. `auth.can.console` no longer decides this.
- **Copy.** German, formal register, verbatim from the mockup. Strings the mockup lacks are marked "plan copy" here and named in the task report. All page copy lives in `pages/settings/access.ts` (`TOKENS_COPY`, `API_KEYS_COPY`). Kept from today: „Zuletzt genutzt“, „nie“, „Lesen“, „Veröffentlichen“, „Schreiben“, „Berechtigung“, „Geltungsbereich“, „Recht“, „Gültig bis“, „Ablauf“, „Name“, placeholders „ci-token“ and „deploy“, „Noch keine Tokens erstellt.“, „Noch keine API-Keys erstellt.“, „Keine Treffer für diese Filter.“
- **Names.** `<Head>` titles „Zugriffstokens“, „API-Keys“; crumbs from `settingsCrumbs('/settings/tokens')` / `settingsCrumbs('/settings/api-keys')`.
- **Tones.** Badges: „Lesen“ `neutral`, „Veröffentlichen“ and „Schreiben“ `info`, „abgelaufen“ `danger`, „widerrufen“ `neutral`. Reveal `success` (SecretReveal). No-organization notice `neutral` Callout. Revoke `ConfirmDialog tone="danger"`.
- **Colours.** Theme roles only in a rebuilt file. None of: raw palette (`red-*`, `green-*`, `amber-*`, `neutral-*`), `bg-white`, `copper`/`verdigris`, `border-sidebar-border/…`, `bg-muted/…`, shadcn `@/components/ui/*`, `InputError`, `HeadingSmall`, `kontorfix/DataTable`, `window.confirm`, hand-rolled clipboard code.
- **lib modules.** `access.ts` imports brix-vue only with `import type` and never calls `route()`. Icons from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`; brix words come from the German catalogue (`COPY_LABELS_DE` through `SecretReveal`).
- **Focus.** brix `Input` exposes no `focus()`; focus by element id after `nextTick`. Dialogs use `initial-focus="first-field"` and `:persistent="busy"` (8a findings).
- **brix gaps.** No `node_modules` patches. A gap becomes a small kontorfix part plus a note in the task report.
- **Not in scope (group 9):** P8 (a create after the 15-minute window still lands on the confirmation screen and loses the dialog), the portal token revoke (still a hard delete, `Portal\TokenController@destroy`), any other `components/ui/*` removal.
- **Gates,** in order:
  1. after creating files: `ddev mutagen sync`;
  2. per touched module: `ddev exec npx vitest run <path> </dev/null`; the whole suite in Task 6;
  3. `ddev exec npm run types </dev/null`, then `lint:check`, `check:props`, `build`;
  4. when PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse --no-progress --memory-limit=1G`, the touched Pest files via `ddev exec "php artisan test --filter='A|B'" </dev/null` (always quoted; serial, never `--parallel`).
  - Host `node_modules` are linux, so `npm`, `build` and `vitest` run in DDEV.
- **Commits.** Conventional Commits, one per task, on branch `feat/brix-settings-b` cut from `main`. Subject lower case after the type, body lines ≤ 100 chars, footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files explicitly, `package-lock.json` included when it changed.

## Review Focus

1. **Switching the scope never leaves a forbidden right selected.** Pick „Veröffentlichen“ on a registry the user administers, then switch to one where they are only a member: the right falls back to „Lesen“ and the POST never carries `publish` there. Owners: Task 3 (vitest `abilityAfterScopeChange`), Task 4 (walk).
2. **The new secret stays exactly once.** It survives search, sort, filter and revoking another row (`preserveState`); „Schließen“ ends it; Back after leaving the page and Back after logout never show it. Owners: Task 1/2 (Pest `encryptHistory`, `clearHistory` on logout and on account delete), Task 6 (walk: `JSON.stringify(history.state)` holds no `kfx_`/`kfxapi_` value after navigating away).
3. **Date bounds agree with the server around midnight and the ceiling.** `min` is tomorrow by the browser's date (a day the server also accepts, since `after:now` only needs a later instant); the ceiling's `max` and preset are the server's `maxExpiresOn`, so the preset is always accepted whatever the browser's time zone. Owners: Task 2 (Pest `maxExpiresOn` with a frozen clock at 23:30 UTC), Task 3 (vitest with fixed dates incl. 31.12.), Task 5 (walk with `KONTORFIX_API_KEY_MAX_TTL_DAYS=90`).
4. **Revoking works with a stale password stamp and says when it fails.** No confirmation in the session → revoke still succeeds; a 403 or a lost connection keeps the dialog open with the failure sentence. Owners: Task 1/2 (Pest without the stamp), Task 4/5 (`useConfirmVisit`, walk).
5. **Who sees the form.** No home organization → notice, no button, no dialog; a customer user who administers their organization gets „Veröffentlichen“ enabled for it; a plain member never does. Owners: Task 1 (Pest props), Task 3 (vitest `scopeOptions`), Task 4 (walk in the customer shell).

---

### Task 1: Tokens backend (X3, P4 part, P6 props, revoke-and-keep)

**Files:**
- Modify: `app/Http/Controllers/Settings/AccessTokenController.php`, `routes/settings.php`, `app/Http/Controllers/Portal/SetupController.php`, `app/Http/Controllers/Portal/RegistryController.php`
- Create: `tests/Feature/Settings/AccessTokenPropsTest.php`, `tests/Feature/Settings/CredentialRevokeWithoutConfirmationTest.php`, `tests/Feature/Portal/RevokedTokensHiddenTest.php`
- Test: `tests/Feature/Settings/AccessTokenTest.php`, `PublishTokenEscalationTest.php`, `CredentialPasswordConfirmationTest.php`

**Interfaces (Produces):** the props of Global Constraints for `settings/AccessTokens`:
- `tokens[]`: today's keys + `organization` (via `with('organization:id,name')`) + `status` (`$t->status()->value`; `notRevoked()` means only `active`/`expired` occur).
- `groups[]`: `{id, name, organization: string, may_publish: bool}`, `may_publish = $user->administers($group->organization_id)`, ordered by organization name, then name. Load `organizations` once (`$user->loadMissing('organizations')`) so `administers()` does not query per group.
- `home`: `null` when `organization_id` is null, else `['name' => $user->organization->name, 'may_publish' => $user->administers($user->organization_id)]`.
- `tokenTtlDays`: `(int) config('kontorfix.registry_token_ttl_days', 0)`.
- `index()` calls `Inertia::encryptHistory()` before rendering.
- `destroy()`: owner check unchanged; `revoked_at` set when null (as `Admin\TokenController@destroy`); flash unchanged.
- Routes: `tokens.destroy` and `api-keys.destroy` move out of the `password.confirm` group (same auth group, same names); update the comment above the group so it says revoking stays ungated. The robot route comment in `routes/web.php` („like `settings/api-keys` destroy“) becomes true; leave it.
- Portal: add `->notRevoked()` to the `tokens` queries of `SetupController@show` and `RegistryController@show`.

- [ ] Pest, failing first:
  - `AccessTokenTest` „deletes an own token“ → „revokes an own token and keeps the row“: `RegistryToken::find($id)->revoked_at` not null; `GET /settings/tokens` → `has('tokens', 0)`. Commit body names the owner decision.
  - `AccessTokenPropsTest`:
    - „names the organization of each token and group“: home org „Kontor Nord“ + membership in „Hafen Süd“ with a group there → `groups.*.organization` and `tokens.0.organization` are the names.
    - „allows publishing only where the user administers“: maintainer at home, member in the other org → home group `may_publish` true, other group false, `home.may_publish` true.
    - „marks an expired token“: token with `expires_at` yesterday → `status` `expired`; one without → `active`.
    - „has no home for a user without an organization“: `organization_id` null → `home` null.
    - „passes the default token lifetime“: `config(['kontorfix.registry_token_ttl_days' => 30])` → `tokenTtlDays` 30; default 0.
    - „encrypts the tokens page in the history“: `viewData('page')` has `encryptHistory` true.
  - `CredentialRevokeWithoutConfirmationTest` (no `password_confirmed_at` in the session):
    - „revokes an own token without a fresh password“ → redirect back (not to `password.confirm`), `revoked_at` set.
    - „revokes an own api key without a fresh password“ → `revoked_at` set.
    - „still asks for the password before minting“: `POST /settings/tokens` → redirect to `route('password.confirm')`.
  - `RevokedTokensHiddenTest`: a member with one live and one revoked org-wide token → the portal setup page lists only the live one; same for a group token on the portal registry page.
- [ ] Implement. Run Pint, PHPStan, Pest `--filter='AccessToken|PublishTokenEscalation|CredentialPasswordConfirmation|CredentialRevokeWithoutConfirmation|PersonalTokenFlow|TokenDeprovisioning|RevokedTokensHidden|SetupTokenGate|Portal'`.
- [ ] Commit `feat(settings): tell the token page who may publish and revoke without a password`.

### Task 2: API keys backend and logout (P4 part, P7 props)

**Files:**
- Modify: `app/Http/Controllers/Settings/ApiKeyController.php`, `app/Http/Controllers/Auth/AuthenticatedSessionController.php`, `app/Http/Controllers/Settings/ProfileController.php`
- Create: `tests/Feature/Auth/LogoutClearsHistoryTest.php`
- Test: `tests/Feature/Settings/ApiKeyPageTest.php`, `ApiKeyRevocationTest.php`

**Interfaces (Produces):**
- `apiKeys[]`: today's keys + `status` (`revoked` when `revoked_at` set, else `expired` when `expires_at` not null and not after now, else `active`; same boundary as `RegistryToken::status()`) + `revoked_at_iso` (`toIso8601String()`).
- `maxTtlDays`: `(int) config('kontorfix.api_key_max_ttl_days', 0)`; `maxExpiresOn`: `now()->addDays($days)->toDateString()` when `$days > 0`, else `null` (the same `now()` `StoreApiKeyRequest::clampToCeiling` uses).
- `index()` calls `Inertia::encryptHistory()`.
- `AuthenticatedSessionController@destroy`: `Inertia::clearHistory()` after `regenerateToken()` (it writes to the new session, which the `Welcome` render pulls). The same call in `ProfileController@destroy` after its `invalidate()`/`regenerateToken()`, since account delete logs out too.

- [ ] Pest, failing first:
  - `ApiKeyPageTest`: „marks each key's status“ (active, expired yesterday, revoked) → `apiKeys.*.status`; „passes the lifetime ceiling“ (`config(['kontorfix.api_key_max_ttl_days' => 90])`, `$this->travelTo('2026-12-19 23:30:00')` → `maxTtlDays` 90, `maxExpiresOn` `2027-03-19`; without a ceiling `maxExpiresOn` null); „accepts the preset last day“ (same clock, `POST /settings/api-keys` with `expires_at` = `maxExpiresOn` → no `expires_at` error); „encrypts the api key page in the history“.
  - `ApiKeyRevocationTest` „still shows a revoked key, marked as such“: also `revoked_at_iso` not null, `status` `revoked`.
  - `LogoutClearsHistoryTest` „clears the browser history on logout“: `actingAs` → `post('/logout')` → `get('/')` → `viewData('page')` has `clearHistory` true; a second `get('/')` does not. „clears the browser history after deleting the account“: `DELETE /settings/profile` with the password → `get('/')` has `clearHistory` true.
- [ ] Implement. Run Pint, PHPStan, Pest `--filter='ApiKey|LogoutClearsHistory|Authentication|ProfileUpdate|SelfDeleteGuard'`.
- [ ] Commit `feat(settings): mark api key states, pass the ceiling and clear the history on logout`.

### Task 3: Access copy module and wide settings layout

**Files:**
- Create: `pages/settings/access.ts`, `pages/settings/access.test.ts`
- Modify: `layouts/settings/Layout.vue`

**Interfaces (Produces), all in `access.ts`:**
- Types: `TokenRow` (props of Task 1), `TokenGroup`, `TokenHome`, `ApiKeyRow` (props of Task 2), `TokenAbility = 'read'|'publish'`, `KeyPermission = 'read'|'write'`, `ApiKeyStatus = 'active'|'expired'|'revoked'`.
- `TOKENS_COPY`, `API_KEYS_COPY`: every string of the two mockup parts, plus plan copy:
  - token hint with a default lifetime: „Frühestens morgen. Leer lassen: läuft nach {n} Tagen ab.“;
  - revoke failure: „Der Token konnte nicht widerrufen werden. Bitte versuchen Sie es erneut.“ / „Der API-Key konnte nicht widerrufen werden. Bitte versuchen Sie es erneut.“;
  - icon labels `Token „{name}“ widerrufen` / `API-Key „{name}“ widerrufen`;
  - status filter label „Status“, options „Alle“, „Aktiv“, „Abgelaufen“, „Widerrufen“; right/permission filter „Alle“.
- `GLOBAL_SCOPE = ''` (the select value for "Alle Registries").
- `scopeOptions(home: TokenHome|null, groups: TokenGroup[]): {value: string; label: string; group?: string; mayPublish: boolean}[]` — „Alle Registries von {home.name}“ first when `home`, then each group labelled by its name with `group` = organization (SearchSelect groups).
- `tokenScopeLabel(row: {organization: string|null; group: string|null}): string` — `{org} · {group}`, or „Alle Registries von {org}“, or the group alone when `organization` is null.
- `tokenAbilityChoices(mayPublish: boolean): {value: TokenAbility; label: string; disabled?: boolean}[]` (not `portalTokens.ts`'s `abilityChoices`, which drops the option instead of disabling it; the badge label still comes from `portalTokens.abilityLabel`) and `abilityHint(mayPublish: boolean, organization: string): string` (the two mockup hints).
- `abilityAfterScopeChange(current: TokenAbility, mayPublish: boolean): TokenAbility` — `read` when not allowed.
- `tokenExpiryHint(ttlDays: number): string`.
- `tomorrow(today: Date): string`, `addDays(today: Date, days: number): string` — local calendar, `YYYY-MM-DD`.
- `keyExpiry(maxTtlDays: number, maxExpiresOn: string|null, today: Date): {required: boolean; min: string; max: string; preset: string; hint: string}` — `min = tomorrow(today)`; no ceiling (`maxExpiresOn` null): `max ''`, `preset ''`, hint „Frühestens morgen. Leer lassen: läuft nicht ab.“; ceiling: `max = preset = maxExpiresOn`, hint „Pflichtfeld. Höchstens {n} Tage, also bis spätestens {formatDay(max)}. Das ist die Höchstdauer dieser Instanz.“
- `expiryCell(row: {expires_at: string|null; status: string}): {badge: 'expired'|null; text: string}` — `unbegrenzt` / `formatDay`.
- `apiKeyStatusMatches(row: {status: ApiKeyStatus}, value: string): boolean` (`FILTER_ALL` keeps all), `API_KEY_STATUS_DEFAULT = FILTER_ALL`.
- `revokeTokenWords(row)`, `revokeKeyWords(row)`: `{title, subject, detail, body, confirmLabel}` from the mockup dialogs (`detail` = „{scope} · {right}“ / „{permission}“).
- Layout: `defineProps<{ wide?: boolean }>()`; with `wide` the content wrapper drops `max-w-2xl` and the section drops `max-w-xl`; without it nothing changes.

- [ ] Vitest, failing first, one `describe` per function. Pinned cases include: `scopeOptions(null, [])` is `[]`; home „Kontor Nord“ + groups from two orgs → first label „Alle Registries von Kontor Nord“; `abilityAfterScopeChange('publish', false)` → `read`, `('publish', true)` → `publish`; `tokenExpiryHint(0)` and `(30)`; `tomorrow(new Date('2026-12-31T23:30:00'))` → `2027-01-01`; `keyExpiry(90, '2027-03-19', new Date('2026-12-19T10:00:00'))` → `max` and `preset` `2027-03-19`, `min` `2026-12-20`, hint with `90` and `19.03.2027`; `keyExpiry(0, null, …)` → `required` false, `max` `''`; `addDays(new Date('2028-02-28T10:00:00'), 1)` → `2028-02-29`; `expiryCell({expires_at: '2026-12-01', status: 'expired'})` → badge `expired`, text `01.12.2026`; `apiKeyStatusMatches` for all four values; `tokenScopeLabel` three shapes.
- [ ] Implement; Layout prop. Run vitest on the file, types, lint.
- [ ] Commit `feat(settings): add the access copy module and a wide settings layout`.

### Task 4: Zugriffstokens page (P4, P5, P6)

**Files:**
- Modify: `pages/settings/AccessTokens.vue`
- Create: `pages/settings/partials/CreateTokenDialog.vue`, `pages/settings/partials/RevokeTokenDialog.vue`

**Interfaces:**
- Consumes: Task 1 props, Task 3 module, `useHeldFlash`, `SecretReveal`, `useConfirmVisit`, `useTableState`, `settingsCrumbs`.
- `CreateTokenDialog`: props `open: boolean`, `home: TokenHome|null`, `groups: TokenGroup[]`, `ttlDays: number`; emits `update:open`. Own `useForm({name, group_id, ability, expires_at})`, `transform` to `null`s, `post(route('tokens.store'), {preserveScroll: true})`; on success closes and resets the whole form. Scope default: `GLOBAL_SCOPE` when `home`, else the first group. `DatePicker :min="tomorrow(new Date())"`. Field errors on each `FormField`; a 403 answer closes nothing and shows `TOKENS_COPY.createFailed` (plan copy: „Der Token konnte nicht erstellt werden.“) in a danger Callout in the dialog.
- `RevokeTokenDialog`: as `admin/tokens/partials/RevokeTokenDialog.vue`, words from `revokeTokenWords`, `router.delete(route('tokens.destroy', id), {preserveScroll: true, preserveState: true})`.

- [ ] Rebuild the page per mockup „Zugriffstokens · Liste“: `SettingsLayout wide`, `SettingsCard` with title, lead and the „Token erstellen“ button (absent when `home` is null); toolbar SearchField + SelectField „Recht“ + ResultCount; brix `DataTable` columns Name (mono, no wrap), Geltungsbereich, Recht (Badge), Gültig bis (`expiryCell`), Zuletzt genutzt (`RelativeTime` on `last_used_at_iso`, else „nie“; sorts by ISO), revoke icon button. Empty and filtered-empty per mockup. No-home notice per „Sonderfälle“. Reveal above the card per „nach dem Erstellen“ (`useHeldFlash(() => page.props.flash?.plainTextToken ?? null)`, `show()` on a new value).
- [ ] `ddev mutagen sync`; types, lint, check:props, build; vitest `pages/settings`.
- [ ] Commit `feat(settings): rebuild the access tokens page on brix`.

### Task 5: API-Keys page (P4, P5, P7)

**Files:**
- Modify: `pages/settings/ApiKeys.vue`
- Create: `pages/settings/partials/CreateApiKeyDialog.vue`, `pages/settings/partials/RevokeApiKeyDialog.vue`

**Interfaces:**
- Consumes: Task 2 props, Task 3 module, the same composables as Task 4.
- `CreateApiKeyDialog`: props `open`, `maxTtlDays`, `maxExpiresOn`; `useForm({name, permission: 'read', expires_at})`; on open `expires_at = keyExpiry(...).preset`; `DatePicker :min :max`, `required` mark when `required`; server error on `expires_at` shown on the field verbatim; success resets the whole form (P7).
- `RevokeApiKeyDialog`: as Task 4's, words from `revokeKeyWords`, `route('api-keys.destroy', id)`.

- [ ] Rebuild per mockup „API-Keys · Liste“: `SettingsLayout wide`, card + button, toolbar SearchField + SelectField „Status“ (default „Alle“) + SelectField „Berechtigung“ + ResultCount; columns Name (revoked: muted + line-through), Berechtigung (Badge), Zuletzt genutzt, Ablauf (`expiryCell`, or for revoked Badge „widerrufen“ + `RelativeTime` on `revoked_at_iso`), revoke icon only for non-revoked rows; revoked rows greyed in every cell (as admin tokens). Empty, filtered-empty, reveal as Task 4 (`plainApiKey`).
- [ ] Gates as Task 4.
- [ ] Commit `feat(settings): rebuild the api keys page on brix`.

### Task 6: Removals, whole-group check, browser walk

**Files:**
- Delete: `components/HeadingSmall.vue`, `components/InputError.vue`, `components/kontorfix/DataTable.vue`, `components/ui/searchable-select/`

- [ ] Before deleting, from the repo root each must print nothing:
  - `grep -rn "components/HeadingSmall\|components/InputError\|kontorfix/DataTable\|ui/searchable-select" resources/js --include='*.vue' --include='*.ts'`
  - A hit stops that removal; name it in the report.
- [ ] Delete, `ddev mutagen sync`, full suites (`ddev exec php artisan test </dev/null`, `ddev exec npx vitest run </dev/null`), types, lint, check:props, build, Pint, PHPStan.
- [ ] Grep both pages, the four partials and `access.ts` for the forbidden classes and imports of Global Constraints; nothing may match.
- [ ] Commit `chore(settings): remove the parts only the old token pages used`.
- [ ] **Browser walk** (setup as 8a: back up `.env`, `APP_URL="http://127.0.0.1:<port>"`, `config:clear`, restore both afterwards; seed super-admin plus a seed customer member, and a temporary maintainer/member pair across two organizations for Review Focus 1 and 5):
  - both pages in light, dark, phone width, console and customer shell;
  - tokens: create with every scope type, Review Focus 1, date `min`, reveal survives sort/filter/revoke of another row, „Schließen“, navigate away and back (Review Focus 2), revoke after clearing the session stamp (Review Focus 4), expired badge (a token with a past `expires_at` set by tinker script), the no-home notice;
  - API keys: create without and with `KONTORFIX_API_KEY_MAX_TTL_DAYS=90` (preset, `max`, required, server error by editing the date past the ceiling through the field), status filter incl. „Widerrufen“, revoke → row stays greyed;
  - logout, then Back: no secret, no settings page content from history (Review Focus 2);
  - cleanup: delete every test token, key and user; restore `.env`, `config:clear`.
- [ ] Fix what the walk finds, one commit per finding, `fix(settings): …`.
