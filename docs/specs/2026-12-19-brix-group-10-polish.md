# Brix redesign, group 10: polish and clean-up

Date: 2026-12-19. Base: main @ 14e7cac. Parent spec: `docs/specs/2026-12-15-brix-redesign.md`.
Previous group: `docs/specs/2026-12-19-brix-group-9-cleanup.md` (its non-goals named this list).
Source: the verified inventory `.superpowers/sdd/group-10-polish/inventory.md` (scratch). This
spec copies every fact a planner needs, so it stands without it.

## Intent

Groups 1–9 moved every page to brix and fixed the parked security items. What is left is the
backlog C list and group 9's own leftovers: small bugs, a11y and copy slips, duplicated code,
test gaps and two theme colours that differ from the mockup. Each is small. Together they are
the difference between "converted" and "finished". Group 10 closes them in one round, while the
pages are still fresh, so no later group inherits them.

Every item keeps its inventory id. Plans, commits and reviews cite it.

## Goals

Close every open item of inventory sections 1a–1d, grouped into the units below. Each unit
lists its ids, what changes for users (if anything), and the tests that prove it. "Done" for a
unit means its tests are green, `php artisan test`, `npm run test`, lint, Pint, Larastan and
`npm run check:colours` pass, and the visible changes have been looked at in the browser.

Items marked **(re-verify)** were taken from a ledger, not re-read on 14e7cac. The builder checks
them first. If one is already fixed, it is closed with evidence (file:line or commit) instead.

Items marked **(brix exit)** may turn out to be brix's. The builder checks against brix-vue
1.3.0 first. If the cause is in brix, the item is ledgered as a brix ask, not worked around.

### U1 fix(auth): throttle and held-notice correctness (3 items, risk H)

- **G9-2 Passkey routes share one throttle bucket.** `config/passkeys.php:104` sets
  `throttle` to the plain string `throttle:6,1`. The vendor route file
  (`vendor/laravel/passkeys/routes/routes.php:11-14`) appends it to all six routes (login
  options, login, confirm options, confirm, registration options, store), so they drain one
  per-user/IP bucket. The vendor file cannot take a per-route key.
  Done: a named limiter (`RateLimiter::for('passkeys', …)`) keyed by route name plus user/IP,
  set as `throttle:passkeys` in the config. 6/min per route stays.
  Test: Pest, same shape as the mail/storage probe throttle case. Six hits on one route make
  the seventh 429, and a different passkey route still answers.
- **G9-10 A held success notice shows up later, out of context.** In
  `app/Http/Middleware/HandleInertiaRequests.php:88-90`, `success` is
  `session('success') ?? (routeIs('password.confirm*') ? null : pull(HELD_KEY))`
  (`RequirePasswordHoldingSuccess::HELD_KEY`). While a fresh success exists, the held one is not
  pulled and surfaces on a later, unrelated page.
  Done: the held key is pulled and dropped whenever a fresh success exists (or stamped and
  dropped when stale; builder's choice).
  Test: Pest. Fresh success plus held key: the response shows the fresh one, and the next
  unrelated GET shows no success.
- **G9-5 Dead colon check in `ConfirmReturn`.** `app/Support/ConfirmReturn.php:~36-42`. The head
  is the text before the first `/`, `?` or `#`, and the value always starts with `/`, so the
  head is always `''` and `str_contains($head, ':')` never fires. Schemes are already refused by
  `str_starts_with('/')` and the `parse_url` check.
  Done: branch and its comment deleted. Security-adjacent: the existing ConfirmReturn and
  `tests/Feature/Auth/ConfirmFirstTest.php` cases stay green unchanged. If no case covers
  `//evil.test` and `/\evil.test`, add them before deleting.

### U2 fix(secrets): a probe never sends a stored secret to a new target (1 item, risk H)

- **7b-D8** (id assigned here; the inventory has it only as decision D8). Today a probe with
  an empty secret field falls back to the stored secret, whatever target the request names.
  This happens in `MailManager::fromInput` (`app/Services/Mail/MailManager.php:144-160`, used by
  `MailController@test`) and in `StorageController@test` (`app/Http/Controllers/Admin/StorageController.php:49-59`).
  Done: the stored secret is used only if the probe's target equals the stored target. The
  target is defined per driver:
  - Mail `smtp`: `smtp_host` + `smtp_port`. Secret: `smtp_password`.
  - Mail `postal`: `postal_domain`. Secret: `postal_key`. A `mailer` switch counts as a change.
  - Storage `s3`: `endpoint` (compared normalised: scheme, host, port) + `region`. Secret:
    `secret`. `bucket` and `key` are not part of the target (D7 stays).
  - Nothing stored means no stored secret, so there is nothing to guard.

  When the target differs and the secret is empty, the server answers 422 on the secret field,
  with the copy „Bitte das Passwort erneut eingeben, wenn sich der Server ändert.“ (mail
  password), „Bitte den Schlüssel erneut eingeben, wenn sich der Server ändert.“ (postal key)
  and „Bitte das Secret erneut eingeben, wenn sich der Endpunkt ändert.“ (storage). The exact
  wording is the builder's, but it must name the field and the reason. The field error shows
  through the existing probe-error path (`useProbeFieldErrors`).
  Test: Pest for mail smtp, mail postal and storage, three cases each:
  - empty secret, same target: the probe uses the stored secret;
  - empty secret, changed target: 422 on the secret field, and the transport is never built
    with the stored secret (assert with a fake/spy);
  - retyped secret, changed target: the probe runs with the typed secret.

  **Save follows the same rule** (decision D8b). `MailController@update` and
  `StorageController@update` today unset a blank secret and keep the stored one
  (`MailController.php:44-47`, `StorageController.php:38-39`), whatever the new target. Done:
  when the per-driver target above changes and the secret field is empty, both update paths
  answer 422 with the same inline copy on the secret field. One shared target comparison serves
  probe and save.
  Test: Pest for save on mail smtp, mail postal and storage, three cases each:
  - target changed, empty secret: 422 on the secret field, stored secret unchanged in the DB;
  - target changed, new secret: saved with the new secret;
  - target unchanged, empty secret: keeps the stored secret, as today.

### U3 fix(confirm): inline forms and stale sessions (5 items, risk M)

- **G9-6 `ConfirmFirst` drops typed input at the deadline.**
  `resources/js/components/kontorfix/ConfirmFirst.vue:21-27` unmounts the slot
  (`v-if="fresh"`) when freshness runs out, even if the person typed into the inline form.
  Done: while the slotted form is dirty, the slot stays mounted. The slot reports dirtiness
  (a `dirty` prop or an event). Submit stays guarded by `guardSubmit`, so a kept form still
  cannot send unconfirmed; it goes through confirmation as today.
  Test: vitest. Dirty form plus deadline: the slot stays. Clean form plus deadline: the confirm
  button shows.
- **G9-9 Create form is closed after the confirm detour** (decision D3). In
  `resources/js/components/kontorfix/RegistrySetup.vue:179-190`, `openCreate()` on a stale
  session calls `confirmFirst()` and returns. After the round trip `showCreate` is false.
  Done: the return URL carries an open-create flag. The page comes back with the create form
  open, like robots' `?key=` and the settings dialogs. The flag must pass `ConfirmReturn`'s
  same-origin and query validation. Once read, it is removed from the URL (replace, not push),
  so Back or a reload does not reopen the form.
  Test: Pest that `ConfirmReturn` keeps the flag. Vitest for `RegistrySetup`: flag present,
  form open, URL cleaned. Check both mounts: `portal/Setup.vue` and `admin/groups/Show.vue`.
- **8b-11 Untested failure paths in the create dialogs.**
  `resources/js/pages/settings/partials/CreateTokenDialog.vue:114-118` and
  `CreateApiKeyDialog.vue:83-87` hand-roll the 403 and network paths that `useConfirmVisit`
  already has. Nothing tests them.
  Done: one shared helper (e.g. `useFormFailure`) used by both dialogs.
  Test: vitest for the helper (403, network error, 422 passes through).
- **7b-12b `RiskyChangesDialog` closes on Escape while busy.**
  `resources/js/pages/admin/system/partials/RiskyChangesDialog.vue` sets `busy` only on the
  buttons (lines 34-35). Done: `:persistent="busy"` on the Dialog, as `ConfirmDialog` does.
  Test: vitest. Busy, Escape: the dialog stays open.
- **8a-4 Safari drops the recovery-code download.** `resources/js/pages/settings/TwoFactor.vue:53`
  revokes the object URL right after `link.click()`. Done:
  `setTimeout(() => URL.revokeObjectURL(url), 0)`. Test: manual check of „Als Textdatei
  speichern“ in Safari; a vitest with fake timers that revoke runs after the click.

### U4 fix(users): last super-admin and the super-admin badge (2 items, risk M)

- **8a-6 Profile delete for the last super-admin** (decision D1). Today, on a stale stamp, the
  delete goes to confirmation, back, resubmit, and is then refused.
  `app/Http/Controllers/Settings/ProfileController.php:103-107` already refuses with
  `$user->isSuperAdmin() && User::effectiveHumanSuperAdminCount() <= 1` and the message
  „Der letzte Super-Admin kann nicht gelöscht werden.“
  Done: the profile page gets a prop from that same check (one method, used by both the prop
  and the guard). When true, the delete row in `pages/settings/Profile.vue` is disabled and shows
  the refusal text inline. No detour. The server refusal stays.
  Test: Pest, prop true for the last super-admin and false for anyone else; the existing
  `SelfDeleteGuardTest` refusal still passes. Vitest: row disabled with the text.
- **G6-badge The „Super-Admin“ badge misses effective super-admins** (decision D2).
  `app/Http/Controllers/Admin/UserController.php:44` sends `is_super_admin` from the flag only;
  `pages/admin/users/Index.vue:241-242` draws the badge from it. `User::isSuperAdmin()` also
  counts admins of the operator organization.
  Done: the list's badge comes from `isSuperAdmin()`, sent as a separate prop (e.g.
  `is_effective_super_admin`). The flag prop stays, because the edit form (`UserController.php:124`)
  toggles the flag itself. No N+1 query: eager-load what `isSuperAdmin()` needs, or compute the
  operator-org admin ids once per request.
  Test: Pest. An operator-org admin without the flag gets the badge prop true; a plain admin of
  another org gets false; the query count does not grow with the row count.

### U5 fix(time): one time format across pages (4 items, risk M)

- **7a-sweeper Zone-less times** (decision for day grouping: D11).
  `app/Http/Controllers/Admin/OciSweeperController.php:44-45` sends the last run as
  `toDateTimeString()` (app-tz wall time, no zone), which the browser reads as local time. Group
  7a fixed the displayed activity times with `created_at_iso`. Readers still on zone-less values:
  - `pages/admin/oci/Sweeper.vue:129` (last run);
  - `lib/activityGroups.ts:86-90` and `:165-169`: day headers and burst minutes are built from
    `created_at_exact`, so they follow the app zone while the shown times follow the browser.

  Not readers: `Dashboard.vue` already gets ISO values. `pages/admin/groups/Show.vue`,
  `packages/Show.vue` and `packages/DockerTags.vue` only declare `created_at_exact` in a type,
  and the timeline already reads `created_at_iso`; those type fields are dropped. Fingerprint-only
  fields are out of scope because they are never shown: `ScanCardPresenter`'s `scanned_at_exact`
  and `failed_at_exact`, used as a change fingerprint in `useScanAwait.ts:40`.
  Done: the Sweeper gets an ISO value (`->toIso8601String()`) and formats it with
  `lib/activityPresentation.ts` `formatDateTime`. Day headers and burst grouping use
  `created_at_iso` in the browser's zone, the same zone as the displayed times. Visible change:
  a day header can shift for entries near midnight when the browser zone differs from the app zone.
  Test: Pest that the Sweeper's ISO field carries an offset. Vitest (fixed browser zone):
  - a UTC ISO time renders in the browser's zone;
  - an entry at 23:30 browser-local groups under its browser-local day;
  - a burst does not merge across a browser-local midnight.
- **7a-FixA** `hour12: false` → `hourCycle: 'h23'` (`lib/activityPresentation.ts:227`); the
  module-level `Intl.DateTimeFormat` in `lib/dates.ts:25` (`timeFormatter`) is created lazily or
  per locale; the density union `'comfortable' | 'compact'`, repeated in
  `components/kontorfix/activityTimeline.ts:17,32,42`, becomes one exported type.
  Test: existing vitests stay green; one case pins 00:xx, not 24:xx.
- **7a-T3b** `formatChangeValue(undefined)` ends in `String(value)` and renders "undefined"
  (`lib/activityPresentation.ts:176`). Done: `undefined` renders like `null`. Test: vitest.
- **7a-debounce** `createDebouncedReload` (`lib/debouncedReload.ts:6-27`) is pure trailing: a
  steady stream of events (< 1 s apart) never reloads. Done: optional `maxWait`, default 5 s.
  Test: vitest in `debouncedReload.test.ts` with fake timers; a 300 ms stream reloads by 5 s.

### U6 fix(settings admin): probe, mail, system and health polish (8 items, risk L)

- **7b-9** A probe 422 overwrites a save error on the same field, and the key becomes a probe key
  that `drop()` then removes (`resources/js/composables/useProbeFieldErrors.ts:44-48`). Done:
  keys already in `form.errors` that are not probe keys are skipped. Test: extend
  `useProbeFieldErrors.test.ts`.
- **7b-8** A whitespace-only test recipient counts as filled (`pages/admin/mail/Index.vue:210`,
  `:disabled="!recipient"`). Done: `!recipient.trim()`, and the payload is trimmed. Test: vitest
  or Pest that `'  '` is refused.
- **7b-13** For `invalid`, `probeOutcome` puts Laravel's summary („… (und 1 weiterer Fehler)“)
  in the Callout while the field error shows the same text (`resources/js/lib/settingsProbe.ts:36-45`).
  Done: the Callout shows a generic line („Bitte die markierten Felder prüfen.“ or the existing
  `invalid` copy); the field keeps the detail. Test: vitest.
- **7b-10** The driver choice lacks `aria-invalid`, and its hint `<p>` is not in
  `aria-describedby` (`pages/admin/mail/Index.vue:100-108`; `pages/admin/storage/Index.vue` the
  same). Done: both wired on both pages. Test: vitest on the attributes.
- **7b-11 (re-verify, brix exit)** The types `SettingsRow` draws a `<label for>` with no target;
  the group is named by `aria-labelledby` (`pages/admin/system/Index.vue:163`). Done
  (kontorfix side): no orphan `for` in the rendered HTML. If brix's `SettingsRow` emits it
  regardless, ledger it for brix.
- **7b-12a** The two confirm dialogs sit in different places: `RiskyChangesDialog` inside the
  `<form>` (`system/Index.vue:252`, form ends 259), `ConfirmDialog` outside
  (`storage/Index.vue:223`, after `</form>` at 201). Done: both outside the form. Test: existing
  page tests (U11's 7b-14) still pass.
- **7b-15** The health check is still labelled "Storage"
  (`app/Services/Health/HealthService.php:362`); V112 renamed nav and page only. Done: the label
  matches the page name. Test: update `HealthServiceTest` if it asserts the label.
- **7b-2 (brix exit for the focus part)** `CLEAN_SAVE_BAR_CLASS = '-mt-4 h-0 overflow-hidden'`
  (`resources/js/pages/admin/saveBar.ts:11`) is hard-wired to the parent's `gap-4`.
  `organizations/partials/SettingsTab.vue:226` uses `<SaveBar>` with no helper and likely shows
  the same empty band. Done: check the band in the browser; if it is there, SettingsTab uses the
  helper too, and the helper's comment names its `gap-4` dependency. Focus landing on the
  0-height clean SaveBar root is brix's (SaveBar.vue:86-94) and is ledgered, not patched.

### U7 refactor(admin copy): one source per label (4 items, risk L)

- **7b-4** `invalid`, `changed`, `secretSet` and `secretPlaceholder` are repeated in
  `pages/admin/system/system.ts:150-151`, `mail/mail.ts:95,134-135` and
  `storage/storage.ts:92-93,119-120`. Done: one shared admin settings copy module; the three
  import it. Test: existing copy vitests updated.
- **7b-5** `SystemController` restates page labels in `$attributes`
  (`app/Http/Controllers/Admin/SystemController.php:72-78`), a third copy beside `system.ts` and
  `pages/admin/ociAutoCreate.ts`. Two do not match their rows: card „Registry-Typen“ vs row
  „Erlaubte Typen“ (`system.ts:164,169`); attribute „Selbst-Registrierung“ vs row
  „Selbst-Registrierung erlauben“ (`system.ts:155`). Done: the PHP attribute names equal the row
  labels, and a comment on each copy points at the others. Test: the Pest that asserts the label
  changes with it.
- **7b-6** The test "names the refused general setting by its page label" sits in
  `tests/Feature/Admin/SharedPackageSettingTest.php:116`. Done: moved to `SystemSettingTest.php`.
- **8b-2** `revealHandoff` lives in `pages/admin/webhooks/revealHandoff.ts` (+ test) but has
  eight importers in settings, robots and webhooks
  (`pages/settings/{AccessTokens,ApiKeys}.vue`, `settings/partials/Create{Token,ApiKey}Dialog.vue`,
  `admin/robots/{Index.vue,partials/IssueKeyDialog.vue}`,
  `admin/webhooks/{Index.vue,partials/RegenerateDialog.vue}`). Done: moved to
  `resources/js/composables/revealHandoff.ts` with its test; the symbol description
  `'webhook-reveal-handoff'` becomes `'reveal-handoff'`. Test: the moved vitest passes.

### U8 refactor(activity): activity, status and dashboard clean-up (12 items, risk L)

All in `resources/js/pages/admin/activity/Index.vue`, `components/kontorfix/ActivityDetailDialog.vue`,
`components/kontorfix/ActivityTimeline.vue`, `activityTimeline.ts`, `lib/activityPresentation.ts`,
`pages/admin/status/Index.vue` and `pages/Dashboard.vue`.

- **7a-resets** The filtered-empty activity view has three reset buttons (FilterBar reset,
  Callout button, EmptyState action; `Index.vue:86,120,127`), and two when a log and a scope are
  both set. Done: one reset, the FilterBar's. Visible change.
- **7a-empty** The filtered EmptyState uses `variant="no-results"` (`Index.vue:125`), keeps its
  explicit title and description, and has no `@reset`.
- **7a-seg** The SegmentedChoice group label still says „Sortierrichtung umschalten — aktuell: …“
  (`Index.vue:105`). Done: a plain group name („Sortierung“).
- **7a-byline** The dialog builds „von“/„System“ by hand (`ActivityDetailDialog.vue:49,51`) beside
  `ACTIVITY_COPY.byLine` (`activityPresentation.ts:143`). Done: it uses `byLine`.
- **7a-dialog-a11y (re-verify)** The dialog description repeats the visible meta line (read
  twice by screen readers); the JsonViewer label equals the Disclosure summary „Rohdaten
  anzeigen“ (`activityPresentation.ts:136`). Done: no duplicate announcement; the viewer gets
  its own label („Rohdaten“).
- **7a-emptytext** `filteredEmptyText` with a null causer reads „Unbekannt hat im Bereich …“
  (`activityPresentation.ts:121-127`). Done: a sentence without a causer for that case.
- **7a-refresh** The status refresh button shows brix's spinner (`loading`) and the `RefreshCw`
  icon while busy (`status/Index.vue:51-54`). Done: spinner only.
- **7a-busy** `:aria-busy="busy ? 'true' : 'false'"` is a string, and `loading` plus `disabled`
  are both set (`status/Index.vue:51,63`). Done: boolean `aria-busy` (or none, if brix's
  `loading` sets it) and `loading` alone.
- **7a-T4a** `view.lines.get(item.id)!` repeated seven times in `ActivityTimeline.vue`. Done: one
  lookup.
- **7a-T4b** `burstOutcomes` (`activityTimeline.ts:66`) pairs rows and items by index; the
  outcome rides in `toTimelineItems`' map instead. Its tests build the outcome from entries
  instead of faking it.
- **7a-T6** `ACTIVITY_COPY.perPageLabel` (`activityPresentation.ts:131`) is dead. Done: removed.
- **7a-T8 (re-verify)** Dashboard recent time span (`Dashboard.vue:204`): no `v-if`, and
  `:class="cond && '…'"` style. Done: `v-if` and object-syntax class.

Tests: the existing activity vitests stay green; new vitest cases for 7a-emptytext, 7a-T4b and
the single reset (7a-resets).

### U9 refactor(settings pages): personal settings and hand-padded rows (6 items, risk L)

- **7b-7** Hand-copied brix row padding (`px-[18px] pt-1.5 pb-3.5`) on the storage test card
  (`pages/admin/storage/Index.vue:204`), the TwoFactor setup footer (`pages/settings/TwoFactor.vue:160`)
  and the Passkeys callout wrappers (`pages/settings/Passkeys.vue:104,109`). Done: `SettingsBlock`
  (or the brix slot meant for it) everywhere; no hand padding left.
- **8a-9a** `emailNote` is not tied to the e-mail input by `aria-describedby`
  (`pages/settings/Profile.vue:117`). Done: tied. Test: vitest on the attribute.
- **8a-10 (re-verify)** `PasswordProofDialog` does not refocus the field when the same wrong
  password error repeats (`pages/settings/partials/PasswordProofDialog.vue`). Done: every failed
  attempt refocuses the password field. Test: with 8a-10b (U11).
- **8a-11** `pages/settings/Password.vue`: unused props `mustVerifyEmail`, `status`, `className`
  (lines 10-14) removed; `onError` reads the callback argument, not `form.errors` (26-27). Test:
  a copy-constant vitest.
- **8a-12** `pages/settings/TwoFactor.vue`: `usePage()` moves out of the computed (line 24); the
  setup footer (159-163) uses the shared block (with 7b-7); the setup rows stack as in the
  mockup (brief-mandated; visible change). Test: a flow vitest (start, show code, confirm,
  cancel).
- **8a-13** `pages/settings/Passkeys.vue`: `passkeyMeta(p)` computed once per row, no `as string`
  cast (116-118); callout wrappers per 7b-7. Test: page vitest for the empty, list and
  unsupported-browser branches.

### U10 style(theme, shell): colours and shell polish (7 items, risk L–M)

- **G1-8 Dark sidebar accent** (decision D4). Dark `--sidebar-accent` changes from slate
  `#1b2739` to the mockup's copper wash (~`#2f2c31`; contrast 5.58 / 10.9 checked) in
  `resources/css/themes/kontorfix.css`. This also changes brix's hover fill, which is intended.
  Test: `kontorfixTheme.test.ts` pins the value; look at nav hover and active in dark.
- **G1-9 Portal tab label** (decision D5). The active portal tab label uses foreground ink; only
  the underline stays verdigris (`resources/css/app.css:44`, `--primary-on-wash`, `.kfx-portal-tabs`).
  Test: the stylesheet vitest; look in light and dark.
- **G1-19** The Inertia progress bar is grey `#4B5563` (`resources/js/app.ts:44-46`). Done: brand
  colour, read from the theme token at runtime (preferred) or the brand hex.
- **G1-10** Dark users see a flash of light background on a full page load: the layout has no
  `appearanceBootScript`, only `bootAppearance()` after the module loads
  (`resources/views/app.blade.php`; `app.ts:28`; `lib/appearance.ts:29`). Done (controller's
  call, see Decisions): brix's `appearanceBootScript()` output is generated at build time into a
  Blade partial (a small Vite plugin or a node script run by `npm run build`), so it cannot drift
  from brix. The layout includes the partial with the existing CSP nonce. The legacy-key
  migration from `bootAppearance()` runs inline before the boot script, or is folded into the
  generated partial. Own commit. Test: Pest that the layout carries the nonce'd script; a vitest
  or build check that the partial equals `appearanceBootScript()` output; a manual load with CSP
  on and no console violation.
- **G1-14 (brix exit)** The Cmd-K window lost its scope hint
  (`components/kontorfix/ConsoleSearch.vue`; placeholder is brix's generic one). Done: a
  per-family placeholder if brix 1.3.0 offers the override; otherwise ledgered as a brix ask.
- **G1-15** The `--sidebar-ring` literals (`kontorfix.css:125,217`) become `var(--brand-dark)` /
  `var(--brand)`; the fragile `block()` helper in `resources/js/theme/kontorfixTheme.test.ts:9`
  becomes a parse that does not depend on formatting.
- **G9-14 (brix exit)** Settings nav showed two items highlighted after Back. By reading,
  `current` comes from `page.url` (`layouts/settings/Layout.vue:15,27-40`, `lib/settingsNav.ts`),
  so only one NavItem gets `:current`. Controller's call (see Decisions): reproduce in the
  browser first; fix only if it reproduces and the cause is kontorfix's; else ledger as brix.

### U11 test: close the test gaps (9 items, risk L)

- **G9-7** No date-only feature test for `POST /admin/tokens` and the portal
  `TokenController@store` / `RegistrySetup` path. Done: two Pest cases with `travelTo`, same shape
  as `tests/Feature/Settings/ExpiryByDayTest.php:17-26`.
- **G9-3** `tests/Feature/Http/HistoryEncryptionTest.php:44-50` uses a `default =>` arm and bare
  role strings. Done: `UserRole::Admin` / `UserRole::Member`, and an explicit arm for
  `'portal setup'` with no default (unknown throws).
- **G9-12** `'7' as never` in `resources/js/pages/portal/portalTokens.test.ts:38`. Done: the real
  union type (`TokenExpiryChoice`) or `satisfies`.
- **8a-7** `tests/Feature/Settings/SelfDeleteGuardTest.php:5-10` has a global
  `LAST_SUPER_ADMIN_MESSAGE` and file-top helpers (scope them); add tests for `success` beside
  `status` on the verification-link path, the mail-failure rollback, the 7-char password message
  (not only the key), and `last_used_at_iso` with a set value (`PasskeyManagementTest.php`, today
  only null at :28).
- **8a-8** `TwoFactorSetupCancelTest` asserts the setup exists in `beforeEach`; "cancels with the
  password" runs on a stale stamp, not a fresh one.
- **8a-9b** `SETTINGS_COPY` gets `as const` (`lib/settingsNav.ts:51-56`); the `show(deliverVisit(`
  indentation at `components/kontorfix/ShellToasts.vue:75-79` is fixed; vitests pin same-object
  dedupe on a settings URL and the CustomerShell mount condition.
- **8a-10b** A component vitest for `PasswordProofDialog` (submit, wrong password, refocus from
  8a-10, persistent while busy).
- **7b-14** Component vitests for the page wiring of `pages/admin/{system,mail,storage}/Index.vue`:
  decline and accept the risky-change dialog, discard, and the watch that clears probe errors.
- **G1-16** `resources/js/lib/consoleNav.test.ts` pins the console paths.

### U12 chore(ci): a sturdier colour check (1 item, risk L)

- **G9-1** `scripts/check-colours.mjs`:
  - scans only `.vue` and `.ts` (`walk()` filter, lines 21-27);
  - strips `/* */` with `/\/\*[\s\S]*?\*\//g` over the whole source (45-47), so a `/*` inside a
    string swallows the code after it;
  - `resources/js/theme/colourCheck.test.ts` has single-line fixtures only.

  Done:
  - comment stripping is string-aware;
  - `.mjs` is scanned like `.ts`;
  - `.css` is scanned for class usage only (`@apply` and selectors that name utilities). Custom
    property definitions in `resources/css/themes/*.css` and `resources/css/app.css` are token
    definitions and stay allowed;
  - multi-line fixtures are added.

  Run the widened check on the tree before the change lands. A real hit is fixed in the same
  unit, and a false positive means the matcher is fixed. Test: the vitest suite.

### U13 docs and tidy (6 items, risk L)

- **G9-11** `INERTIA_ENCRYPT_HISTORY=true` turns encryption on globally (`config/inertia.php:138`),
  so it bypasses `HistoryEncryption::applyFor`'s secure-context guard and plain HTTP hangs every
  page again. Done (docs only, see Decisions): a note in `docs/development.md` (beside 584-592),
  a commented line in `.env.example`, and a comment at `config/inertia.php:138`.
- **G9-13** `scrubFlash` reads `window.location` unguarded (`composables/useHeldFlash.ts:55`).
  It matters only under SSR, which is off. Done: a `typeof window === 'undefined'` guard.
- **G6-doc** In `pages/admin/users/users.ts:150-165` the „What ‚Anlegen‘ posts“ comment sits
  above `accessModeChange`'s block, and `createPayload` has none. Done: each docblock on its
  function.
- **G1-12** `toBreadcrumbs` strips `window.location.origin` (`lib/breadcrumbs.ts:7-11`), but
  crumbs come from Ziggy's app URL; a proxy or scheme mismatch makes every crumb a full page
  load. Done: compare against Ziggy's base. Test: vitest with differing origin and Ziggy URL.
- **G1-13** `consoleNav`'s `!can.console` branch and its test are unreachable
  (`lib/consoleNav.ts:40-42`); `chooseShell` gates the console shell. Done: branch and test
  removed (see Decisions).
- **G1-12b (re-verify)** Stale `SidebarMenuSub` comment in `types/index.ts:91` and the header
  wording of `lib/navPath.ts`. Done: comments match the code.

## Non-goals

- Inventory section 3 (brix-dependent). Three brix issues were filed on 2026-12-19:
  NoiXdev/noix-brix#151 (DatePicker out-of-range wording), #152 (Tabs scroll active into view),
  #153 (Button warning variant). CopyField `wrap` (#103) and StatusDot `decorative`/`bare` (#95)
  are on brix main but unreleased. kontorfix is on brix-vue 1.3.0 (npm latest), so adopting
  them waits for the next brix release.
- Deferred features: recovery-code regeneration and P11 passwordless sign-in (D6).
- New pages or layouts. The only visible changes are:
  - the disabled delete row with inline text for the last super-admin (8a-6);
  - the super-admin badge on effective super-admins (G6-badge);
  - the dark sidebar accent and the portal tab label colour (G1-8, G1-9);
  - the brand-coloured progress bar (G1-19);
  - no light flash on load in dark mode (G1-10);
  - stacked TwoFactor setup rows (8a-12);
  - the field error when a probe changes the target without the secret (7b-D8);
  - Save on mail and storage now refuses what it used to accept: a changed target with an
    empty secret (7b-D8, D8b);
  - activity day headers and bursts follow the browser's zone, so a header can shift near
    midnight (7a-sweeper, D11);
  - one reset button on the filtered-empty activity view (7a-resets);
  - the create form open after the confirm detour (G9-9);
  - small copy and a11y fixes listed per item.
- Changing what the gates protect, throttle rates or timeouts.

## Anti-goals

- A stored secret sent to a target it was not stored for (7b-D8).
- A workaround in kontorfix for a defect that is brix's. Those get ledgered.
- A clean-up that removes something still used: every deletion (G9-5, 7a-T6, G1-13, 8a-11
  props) is preceded by a grep that must come back empty.
- Weakening `ConfirmReturn`: the open-create flag (G9-9) must not open a way to a foreign URL.
- A colour check made green by excluding real hits.

## Constraints

- English code, comments and docs; German UI copy.
- Laravel: Pest (`ddev artisan test`), Pint, Larastan. Vitest in node. New logic comes with tests.
- Theme roles only, no fixed colours; `npm run check:colours` must pass (U12 widens it).
- DDEV for every command (`ddev artisan …`, `ddev npm …`). Never patch `node_modules`.
- Migrations additive only (none expected).
- Conventional Commits, footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. One
  commit per unit at least; G1-10 in its own commit.
- `CHANGELOG.md` is generated from commits. Do not edit it by hand.
- No implementation stack in public texts (release notes, README).
- Inertia page names and prop contracts stay, except added props (8a-6 refusal prop, G6-badge
  effective flag, the ISO time fields of 7a-sweeper).
- Feature branch, merged only on the owner's word.

## Approaches considered

- **G9-2.** (a) A named limiter in `RateLimiter::for`, keyed by route name plus user/IP, set in
  the config (chosen: no vendor change, one place). (b) Re-register the vendor routes ourselves
  (rejected: forks the vendor route file). (c) A middleware that closes over
  `$request->route()->getName()`; same effect as (a), more code.
- **7b-D8.** (a) Server compares the probe target with the stored target and refuses an empty
  secret on change (chosen; the owner asked for server-side enforcement). (b) Client clears the
  secret placeholder when the host changes (not enough on its own: the client can be bypassed;
  may be added as a nicety).
- **G9-6.** (a) The slot reports dirtiness and `ConfirmFirst` holds the last fresh state while
  dirty (chosen). (b) Keep the slot always and only disable submit (rejected: a stale form would
  look usable).
- For the rest there was one sensible way each, stated per item.

## Decisions

Owner's decisions (2026-12-19):

- **D1 (8a-6):** last super-admin profile delete: disable the delete row and show the refusal
  text inline when the server already knows the user is the last super-admin; no detour.
- **D2 (G6-badge):** the users list "Super-Admin" badge shows for effective super-admins
  (`User::isSuperAdmin()`, incl. admins of the operator organization), not only the flag.
- **D8 (7b-D8):** a mail/storage probe with an empty secret must not send the stored secret to a
  host that differs from the stored host: the secret has to be retyped when the host (or
  port/endpoint that identifies the target) changes. Server-side enforcement, with a clear field
  error.
- **D8b (7b-D8):** Save follows the same rule as the probe. When the stored target changes (the
  same per-driver target as D8: SMTP host+port, Postal domain + mailer switch, S3 endpoint +
  region) and the secret field is empty, `StorageController@update` and the `MailController`
  update refuse with a 422 and inline copy on the secret field.
- **D11 (7a-sweeper):** activity day headers and burst grouping move to the browser's time
  zone, the same as the displayed times.
- **D4 (G1-8):** dark-mode `--sidebar-accent` becomes the mockup's copper wash (~#2f2c31;
  contrast 5.58 / 10.9 checked). It also changes brix's hover fill.
- **D5 (G1-9):** active portal tab label in foreground ink, only the underline verdigris, as in
  the mockup.

Controller's calls (the owner may overrule):

- **D3 (G9-9):** after the confirm detour from `RegistrySetup.openCreate()` the page returns
  with the create form open, like robots' `?key=` and the settings dialogs. Why: consistency
  with every other gated create. Cost if wrong: a query flag and a URL clean-up to remove.
- **D6:** recovery-code regeneration and passwordless stay out. Why: features, not polish.
  Cost if wrong: a later feature round, no rework here.
- **D7:** an endpoint change with the same bucket keeps asking nothing (product rule stays). Why:
  W2 settled it. Cost if wrong: one more confirm case in the storage dialog later.
- **D9:** mail.ts long lines are not an issue (prettier `printWidth` is 150); closed. Cost if
  wrong: a lint rule change and a reformat.
- **D10:** accepted as final: Select instead of a segmented role control; icon-only copy buttons
  on the OIDC list and form; „Einladung offen“ in tone `info`; „Trotzdem speichern“ stays
  primary until brix#153 ships. Why: within the mockup's intent; the last one waits on brix.
  Cost if wrong: small template changes.
- **G9-14:** reproduced in the browser first; fixed only if it reproduces and is kontorfix's,
  else ledgered as brix. Why: by reading, only one item can be current. Cost if wrong: one
  more round trip.
- **Ids:** every item keeps its inventory id so the plan and reviews can cite it. D8's item gets
  the id `7b-D8`.

Calls made in this spec (the owner may overrule):

- **G9-11 is docs only**, no runtime guard. The env flag is an operator's explicit choice, and
  the docs warn about it. Cost if wrong: a small config guard later.
- **G1-13 drops** the unreachable branch and its test, since `chooseShell` is the single gate.
  Cost if wrong: two lines back.
- **G6-badge keeps** the `is_super_admin` flag prop (the edit form toggles it). The API V1
  `is_super_admin` field keeps its meaning (the flag). Cost if wrong: an API field to add later.
- **G1-10 boot script generated at build time** (controller's call). Why: inlining a copy would
  drift from brix on the next release. Cost if wrong: a build step to remove in favour of a
  hand-copied script.
- **7b-D8 target** includes `region` for storage (with no endpoint, the region picks the AWS
  host) and excludes `bucket` and `key` (D7).

## Closed without work

- **8a-5** (a commit without the "changed tests, and why" line): process only, moot after merge.
- **7b-ledger** (task-4/5 minors listed only as numbers): cannot be reconstructed; dropped.
- **D9** (mail.ts line length): not an issue, see Decisions.
- **D10** items: accepted as final.

## Left to the builder

- G9-10: drop-on-fresh or stamp-and-expire for the held notice.
- G9-6: the dirty signal's shape (prop or event).
- 8b-11: the helper's name and API.
- 7b-D8: the exact German copy (within the rule above) and how the target is normalised.
- G1-19: runtime token read or brand hex.
- 7b-12a: which side both dialogs end on, as long as it is one (outside the form preferred).
- How to order the units into tasks. Suggested: U1 and U2 first (risk H, Pest first), then U3,
  U4, U5; the low-risk units after; U12 last, because its wider scan may surface hits elsewhere.

## Residuals

- The brix items of section 3 and the brix exits above (7b-11, 7b-2 focus, G1-14, G9-14) wait for
  brix releases.
- The 7a final-review "can wait" list and the per-task review files of 7b/8a are lost; items
  that existed only there cannot be recovered.
