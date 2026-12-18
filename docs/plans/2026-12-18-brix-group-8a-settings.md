# brix group 8a: Settings part 1 (Layout, Profil, Passwort, Erscheinungsbild, Zwei-Faktor, Passkeys) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the settings layout and `settings/{Profile,Password,Appearance,TwoFactor,Passkeys}` on brix from the approved mockups. The work includes the owner answers X1 and X2 for these pages, the split W1, and every proposal the 8a mockups show.

**Architecture:**
- **Backend first, two tasks with Pest.**
  - Account: success flashes (P1), the last-super-admin guard on self-delete (P5), a passkey delete response that flashes, and ISO times on the passkey list.
  - Two-factor: `setup.otpauthUrl` replaces `setup.qr` (X2), history encryption on `two-factor.show` (P4 part), and a pinned answer for "Einrichtung abbrechen".
- **Then one shared task:**
  - customer users get toasts on settings pages (P1);
  - the settings layout becomes a grouped brix nav with link tabs below `lg` (P10).
- **Then one task per page,** each with a tested `.ts` module. Copy, payload rules and state mapping live in two page modules:
  - `pages/settings/account.ts`: Profil, Passwort, Erscheinungsbild and the password-proof dialog;
  - `pages/settings/security.ts`: Zwei-Faktor and Passkeys.
- **Then the removals and the browser walk.**

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- page: PageHeader, NavSection, NavItem, Tabs, Tooltip, Badge, Callout, Button, EmptyState, RelativeTime;
- form: SettingsCard, SettingsRow, SettingsList, SettingsListItem, SaveBar, Input, FormField, PinField, AppearancePicker;
- secrets: QrCode, CopyField, CopyButton;
- dialogs: Dialog, ConfirmDialog.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 8, "Per-page process").

**Inventory:** `.superpowers/sdd/group-8-settings/inventory.md`:
- §1–§6 are the layout and the five pages;
- §0.1 lists the routes and gates, §0.3 the flashes, §0.6 the secrets, §0.9 the brix families, §9 the removals;
- in §10, items 1–6 and 9–12 bind here;
- §11 holds the proposals named below.

**Approved mockups:**
- `.superpowers/brainstorm/11801-1797572701/content/settings-8a1.html`: Layout, Profil, Passwort, Erscheinungsbild;
- `settings-8a2.html`: Zwei-Faktor, Passkeys.
- Every "Vorschlag" mark was accepted.
- Screens are named below by their mockup caption, and copy is taken from them verbatim.

**Decisions:** `.superpowers/sdd/group-8-settings/decisions.md`: X1–X3, W1, and "8a mockups approved".

**Not here (8b):** the Zugriffstokens and API-Keys pages, X3 (revoke without a fresh password), and P4 for tokens/API keys. The rebuilt layout still hosts both 8b pages, with their old bodies and breadcrumbs.

**Pattern code:**
- `pages/admin/system/Index.vue` + `pages/admin/saveBar.ts`: one `<form>`, `SettingsCard`s, `SaveBar` state, and `saveBarClass`;
- `components/kontorfix/ShellToasts.vue` + `lib/shellToasts.ts`: toast delivery;
- `components/kontorfix/PortalAreaTabs.vue` + `lib/customerNav.ts`: brix link tabs from a pure module;
- `components/kontorfix/LabelScope.vue`: overrides one brix label locally;
- `pages/auth/TwoFactorChallenge.vue`: `PinField` inside a `FormField`.
- `SecretReveal` and `useHeldFlash` are 8b's: nothing in 8a is a flash-held secret.

Paths are relative to the repo root for PHP and to `resources/js/` for the frontend.

## Global Constraints

- **Contract** (inventory §10 item 1).
  - Inertia component names, routes, verbs and middleware of §0.1 stay. That includes `password.confirm` on two-factor and passkeys, `ConfirmPasswordOnEmailChange`, and `ConfirmPasswordUnlessSubmitted` on account delete and 2FA disable.
  - Props of §2–§6 stay, with three named changes:
    - `settings/TwoFactor`: `setup.qr` is removed, and `setup.otpauthUrl: string` is added (X2).
    - `settings/Passkeys`: each passkey gains `last_used_at_iso: string|null` and `created_at_iso: string|null`.
    - No other prop changes.
  - Flash keys `success`, `status` (`verification-link-sent`) stay.
  - New `success` texts:
    - „Profil gespeichert.“
    - „Passwort geändert. Andere Sitzungen wurden abgemeldet.“
    - „Passkey entfernt.“
    - „Einrichtung abgebrochen.“ (plan copy)
  - A changed test says why in its commit body.
- **Password-or-empty** (§10 item 2). The password field in the delete-account, 2FA-disable and setup-cancel dialogs is never `required` on the client. An empty submit sends `password: ''`, and the server routes it to the confirmation screen. The passwordless hint stays on all three dialogs, verbatim.
- **Secrets.**
  - `setup.otpauthUrl` is only ever the `value` of `QrCode`. It is never shown as text, put in a `title`, logged, or sent to `console`.
  - The TOTP secret appears only in the setup state: in a `CopyField`, grouped in fours for display, with the raw value as `value`.
  - The recovery codes appear only in the setup state.
  - History encryption needs a secure context (HTTPS or localhost/127.0.0.1). Without one, Inertia warns and stores the entry unencrypted (`@inertiajs/core` `encryptData`): the page works, the protection doesn't.
- **Copy.**
  - German, formal register.
  - The English strings of Profile, Password, DeleteUser, Appearance and the layout are replaced by the mockup's German (§10 item 11). Every German string of §4–§5 moves unchanged unless the mockup changes it.
  - Where the mockup shows no text for a state, the plan's sentence is marked "plan copy" and named in the task report.
  - All page copy lives in `pages/settings/account.ts` / `security.ts` (`*_COPY` constants). The nav copy lives in `lib/settingsNav.ts`.
- **Names.**
  - Layout: h1 „Einstellungen“, lead „Profil, Anmeldung und Zugänge Ihres Kontos.“
  - `<Head>` titles: „Profil“, „Passwort“, „Erscheinungsbild“, „Zwei-Faktor“, „Passkeys“.
  - Crumbs: „Einstellungen“ › page name (P10).
- **Colours.**
  - Theme roles only in a rebuilt file. None of these:
    - raw palette (`red-*`, `green-*`, `amber-*`, `neutral-*`) or `bg-white`;
    - `copper`/`verdigris`;
    - `border-sidebar-border/…`, `bg-muted/…`;
    - shadcn `@/components/ui/*`, `InputError`, `Heading`/`HeadingSmall`, `@headlessui/vue`, `TransitionRoot`, hand-rolled buttons.
  - Tones:
    - 2FA badge: „Aus“ `neutral`, „Einrichtung offen“ `warning`, „Aktiv“ `success`;
    - Profil badge „Geändert“ `info`;
    - unverified `warning`, link sent `info`;
    - refusals and the `two_factor` error `danger`;
    - unsupported browser `warning`;
    - passkey added `success`.
- **lib modules.**
  - `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`. The nav keeps the literal `/settings/...` paths it has today.
  - Icons come from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`. The SaveBar, dialog, copy, QR and PinField words come from the German catalogue. The one exception is `qrCodeFailed`, overridden through `LabelScope` (Task 6).
- **Focus.** brix `Input` exposes no `focus()`, so focus a field by its element id (`document.getElementById(id)?.focus()` after `nextTick`). The id is the one passed to `SettingsRow`/`FormField`. Never use a template ref on `Input`.
- **brix gaps.** No `node_modules` patches. A gap becomes a small kontorfix part plus a note in the task report.
- **Not in scope:**
  - P8 (gate prompts keep work, and the 423/422/429 passkey mapping);
  - regenerating recovery codes;
  - P11 (setting a password);
  - P12 rename;
  - the „letzter Passkey“ warning;
  - throttling `two-factor.confirm`;
  - `clearHistory` on logout (see Review Focus 2);
  - dropping the composer package `pragmarx/google2fa-qrcode`. Its `Google2FA` class is still the engine.
- **Gates,** in order:
  1. after creating files: `ddev mutagen sync`;
  2. per touched module: `ddev exec npx vitest run <path> </dev/null`; the whole suite in Task 8;
  3. `ddev exec npm run types </dev/null`, then `lint:check`, `check:props`, `build`;
  4. when PHP changed:
     - `ddev exec vendor/bin/pint --test`;
     - `ddev exec vendor/bin/phpstan analyse --no-progress --memory-limit=1G`;
     - the touched Pest files via `ddev exec "php artisan test --filter='A|B'" </dev/null`.
  - Always quote the filter, because `|` breaks the shell otherwise.
  - Pest runs serially, never `--parallel`.
  - Host `node_modules` are linux, so `npm`, `build` and `vitest` run in DDEV.
- **Commits.**
  - Conventional Commits, one per task, on branch `feat/brix-settings-a` cut from `main`.
  - Subject lower case after the type.
  - Body lines at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly, `package-lock.json` included when it changed.

## Review Focus

1. **A customer user sees each settings toast exactly once.** Examples are „Profil gespeichert.“ and „Zwei-Faktor-Authentifizierung aktiviert.“ in the customer shell. Back/Forward never replays one. A customer page that is neither portal nor settings still toasts nothing. Owners: Task 3 (vitest `deliverVisit`), Task 8 (walk).
2. **The TOTP secret and the codes stay where they belong.**
   - After confirming, `setup` is `null`.
   - The `two-factor.show` response carries `encryptHistory`.
   - The otpauth URI is not text anywhere under `#app`.
   - Known limit, stated on purpose: without `clearHistory` on logout, Back in the same tab can still decrypt until the tab closes. That call goes with 8b's token work.
   - Owners: Task 2 (Pest), Task 6 (walk: Back after confirm shows no codes; DOM text check).
3. **Password-or-empty never blocks.**
   - In all three dialogs an empty password submits.
   - A fresh confirmation (≤ 300 s) passes; an older one lands on the confirmation screen.
   - A wrong password shows „Das eingegebene Passwort ist nicht korrekt.“ on the field, and the dialog stays open.
   - Owners: Task 2 (Pest cancel cases), existing `PasswordlessAccountEscapeHatchTest`, Task 4 + Task 6 (vitest `proofPayload`, walk).
4. **The last super-admin cannot delete themselves.** The dialog shows „Nicht gelöscht“ with „Der letzte Super-Admin kann nicht gelöscht werden.“ The account still exists and the session is still signed in. Owners: Task 1 (Pest), Task 4 (walk).
5. **Exactly one nav entry is current on every settings URL.** That holds with a query string or hash too (`/settings/tokens?x=1`), in both the column and the phone tabs. No entry is current elsewhere. Owners: Task 3 (vitest `currentSettingsHref`), Task 8 (walk).

---

### Task 1: Account backend (P1, P5, passkey times)

**Files:**
- Modify: `app/Http/Controllers/Settings/ProfileController.php`, `app/Http/Controllers/Settings/PasswordController.php`, `app/Http/Controllers/Settings/PasskeyController.php`, `app/Providers/AppServiceProvider.php`
- Create: `app/Http/Responses/PasskeyDeletedResponse.php`, `tests/Feature/Settings/SettingsFlashTest.php`, `tests/Feature/Settings/SelfDeleteGuardTest.php`, `tests/Feature/Settings/SettingsRoutesTest.php`
- Test: `tests/Feature/Settings/ProfileUpdateTest.php`, `PasswordUpdateTest.php`, `PasskeyManagementTest.php`

**Interfaces (Produces):**
- **`ProfileController@update`:** flashes `success` „Profil gespeichert.“ on both success paths. On the verification-link path it flashes it next to `status`. A rolled-back mail failure flashes nothing.
- **`PasswordController@update`:** `back()->with('success', 'Passwort geändert. Andere Sitzungen wurden abgemeldet.')`.
- **`ProfileController@destroy`:**
  - The guard runs after `$request->validate(...)` and before `Auth::logout()`:
    `if ($user->isSuperAdmin() && User::effectiveHumanSuperAdminCount() <= 1)`.
  - It throws `ValidationException::withMessages(['user' => 'Der letzte Super-Admin kann nicht gelöscht werden.'])`.
- **`App\Http\Responses\PasskeyDeletedResponse`** implements `Laravel\Passkeys\Contracts\PasskeyDeletedResponse`.
  - With `wantsJson()`: `['status' => 'passkey-deleted']`, 200, unchanged.
  - Otherwise: `back()->with('status', 'passkey-deleted')->with('success', 'Passkey entfernt.')`.
  - Bound as a singleton in `AppServiceProvider::register()`. Packages register first. If the Pest case shows the package's class still wins, move the binding to `boot()`.
- **`PasskeyController@index`:** each row adds `last_used_at_iso` and `created_at_iso` (`?->toIso8601String()`).

- [ ] Pest, failing first:
  - `SettingsFlashTest`:
    - „flashes on a profile save“: a name change gives `success` „Profil gespeichert.“
    - „flashes on a password change“: the new text.
    - „flashes on a passkey removal“: an Inertia `DELETE /user/passkeys/{id}` with a fresh confirmation gives `success` „Passkey entfernt.“
    - „keeps the json answer for a passkey removal“: `deleteJson` gives `{status: 'passkey-deleted'}`.
  - `SelfDeleteGuardTest`:
    - „refuses to delete the only super-admin“: a user with `is_super_admin` true, the correct password → `assertSessionHasErrors(['user' => 'Der letzte Super-Admin kann nicht gelöscht werden.'])`. The user exists and `assertAuthenticated()`.
    - „counts a global robot as no super-admin“: as `UserRobotApiTest`'s robot case → still refused.
    - „lets one of two super-admins delete themselves“ → redirect `/`, user gone.
    - „checks the password first“: the only super-admin with a wrong password → the error is on `password`, not `user`.
  - `SettingsRoutesTest`:
    - „redirects /settings to the profile“;
    - „renders the appearance page without props“: component `settings/Appearance`;
    - „rejects a seven-character password“ on `password.update`, with an error on `password`. This pins the hint „Mindestens 8 Zeichen.“
    - „answers in German“. These are the texts the mockup shows:
      - a wrong `current_password` gives exactly „Das eingegebene Passwort ist nicht korrekt.“ (`lang/de/auth.php` `password`, via `CurrentPassword`);
      - a mismatched confirmation gives an error on `password` that starts with „Die Bestätigung des Felds“ (`lang/de/validation.php` `confirmed`).
  - `PasskeyManagementTest`, extend the list case: `passkeys.0.created_at_iso` is ISO-8601, and `last_used_at_iso` is `null` for an unused key.
- [ ] Implement. Run Pint, PHPStan, Pest `--filter='SettingsFlash|SelfDeleteGuard|SettingsRoutes|ProfileUpdate|PasswordUpdate|PasskeyManagement|PasswordlessAccountEscapeHatch|PasswordChangeEvictsSessions'`.
- [ ] Commit `feat(settings): flash account changes, guard the last super-admin and send passkey times`.

### Task 2: Two-factor backend (X2, P4 part, setup cancel)

**Answer to "Einrichtung abbrechen", from the code (decided):** it uses `DELETE two-factor.disable` as it is.
- `disable()` clears secret, codes and stamps without looking at `confirmed`, so it ends an unconfirmed setup.
- `ConfirmPasswordUnlessSubmitted` compares a typed password inline (`CurrentPassword`, throttled).
- An empty password passes when `auth.password_confirmed_at` is at most 300 s old. `DisableTwoFactorRequest`'s `requiredIf` asks the same question. Otherwise the request goes to the confirmation screen.
- The page itself sits behind `password.confirm` (900 s). So a cancel within 5 minutes of that prompt needs no password, and a later one asks again.
- No new route. The only change is the flash text for an unconfirmed setup.

**Files:**
- Modify: `app/Services/Auth/TwoFactorAuthenticator.php`, `app/Http/Controllers/Settings/TwoFactorController.php`
- Create: `tests/Feature/Settings/TwoFactorSetupCancelTest.php`
- Test: `tests/Unit/TwoFactorAuthenticatorTest.php`, `tests/Feature/Settings/TwoFactorSetupTest.php`

**Interfaces (Produces):**
- **`TwoFactorAuthenticator`:**
  - `otpauthUrl(string $company, string $holder, #[\SensitiveParameter] string $secret): string` = `$this->engine->getQRCodeUrl(...)`.
  - `qrCodeDataUri()` is removed. Nothing else calls it (grep).
- **`TwoFactorController@show`:**
  - `setup` = `['otpauthUrl' => $this->tfa->otpauthUrl(config('app.name'), $user->email, $user->two_factor_secret), 'secret' => …, 'recoveryCodes' => …]`.
  - Calls `Inertia::encryptHistory()` before rendering.
- **`TwoFactorController@disable`:** reads `$wasConfirmed = $user->hasConfirmedTwoFactor()` before clearing. It flashes „Zwei-Faktor-Authentifizierung deaktiviert.“ when confirmed, else „Einrichtung abgebrochen.“ (plan copy).

- [ ] Pest, failing first:
  - Unit: replace „produces an inline svg qr code data uri“ with „builds the otpauth uri“. Assertions:
    - it starts with `otpauth://totp/Kontorfix:user%40example.test?secret=`;
    - it contains the secret and `issuer=Kontorfix`.
    - The commit body names X2.
  - `TwoFactorSetupTest` „enables then confirms“:
    - `->has('setup.otpauthUrl')->missing('setup.qr')`;
    - `setup.otpauthUrl` starts with `otpauth://totp/`;
    - after confirming, `setup` is `null` (kept).
  - `TwoFactorSetupTest`, new „encrypts the two-factor page in the history“: `expect($response->viewData('page'))->toHaveKey('encryptHistory', true)`. The page object only has the key when true (`Inertia\Response`).
  - Same file, a separate `it()`: „leaves other settings pages unencrypted“. A `GET /settings/profile` → `->not->toHaveKey('encryptHistory')`. It is separate because `ResponseFactory` is a singleton, so the flag set by `show()` would leak into a later request in the same test.
  - `TwoFactorSetupCancelTest`. Each case first does `POST enable` and leaves the setup unconfirmed:
    - „cancels with the password“: `DELETE /settings/two-factor` with `password` → `hasEnabledTwoFactor()` false, `success` „Einrichtung abgebrochen.“
    - „cancels with no password right after the gate“: session stamp `time()`, `password` `''` → cleared.
    - „sends a stale cancel to the confirmation screen“: stamp `time() - 301`, `password` `''` → redirect to `route('password.confirm')`, setup still there.
    - „still says deactivated for an active factor“: confirm first, then disable with the password → „Zwei-Faktor-Authentifizierung deaktiviert.“
- [ ] Implement. Run Pint, PHPStan, Pest `--filter='TwoFactorAuthenticator|TwoFactorSetup|TwoFactorPasswordConfirmation|PasswordlessAccountEscapeHatch|PasswordAttemptThrottle'`.
- [ ] Commit `feat(settings): hand the authenticator uri to the page and encrypt its history`.

### Task 3: Customer toasts on settings, settings layout and nav (P1, P10)

**Files:**
- Modify: `lib/shellToasts.ts`, `lib/shellToasts.test.ts`, `components/kontorfix/ShellToasts.vue`, `layouts/app/CustomerShell.vue`, `layouts/settings/Layout.vue` (rewrite)
- Create: `lib/settingsNav.ts`, `lib/settingsNav.test.ts`

**Interfaces (Produces):**
- **In `lib/shellToasts.ts`:**
  - `isSettingsPath(url: string): boolean`: the path part (before `?`/`#`) is `/settings` or starts with `/settings/`.
  - `ShellPageLike` gains `url?: string`.
  - `deliverVisit`: for audience `portal`, a visit delivers when `portal` is non-null **or** `isSettingsPath(props.url ?? '')`.
  - `ShellToasts.vue` passes `event.detail.page.url` and, on first load, `page.url`.
  - `CustomerShell.vue` mounts `<ShellToasts audience="portal">` when `portal || isSettingsPath(page.url)`.
- **In `lib/settingsNav.ts`:**
  - `type SettingsHref = '/settings/profile' | '/settings/password' | '/settings/appearance' | '/settings/two-factor' | '/settings/passkeys' | '/settings/tokens' | '/settings/api-keys'`
  - `type SettingsNavItem = { label: string; href: SettingsHref; gated: boolean }`
  - `SETTINGS_NAV: { label: string; items: SettingsNavItem[] }[]`:
    - „Konto“: Profil, Passwort, Erscheinungsbild;
    - „Sicherheit“: Zwei-Faktor, Passkeys;
    - „Zugänge“: Zugriffstokens, API-Keys.
    - `gated` is true for exactly the last four.
  - `SETTINGS_COPY`:
    - `{ heading: 'Einstellungen', lead: 'Profil, Anmeldung und Zugänge Ihres Kontos.'`;
    - `navLabel: 'Einstellungen'`;
    - `gatedHint: 'Fragt nach Ihrem Passwort, wenn Sie es 15 Minuten nicht eingegeben haben.' }`.
  - `currentSettingsHref(url: string): SettingsHref | null`: compares the path part exactly. A trailing `/` is ignored.
  - `settingsTabs(url: string): { items: { value: string; label: string; to: string }[]; active: string | null }`: flat, in nav order, `value` = href.
  - `settingsCrumbs(href: SettingsHref): BreadcrumbItem[]`: `[{ title: 'Einstellungen', href: '/settings/profile' }, { title: <label>, href }]`.

**Layout (mockup "Layout, Konsole" / "Layout, Kunden-Shell" / "Profil · Telefonbreite"):**
- `PageHeader` with `heading` and `lead`.
- From `lg` up, a 190 px column holds a `<nav :aria-label="navLabel">` with one brix `NavSection :title` per group and one `NavItem :to :current` per item.
  - A gated item ends with a lucide `Lock` (`aria-hidden`).
  - A gated `NavItem` is the default slot of a brix `Tooltip as="description"` with `gatedHint` as `#content`. The trigger is `asChild`, so the link itself gets the hover/focus listeners and `aria-describedby`. A lock inside the link would nest a trigger in a link, so it is not the trigger.
  - Check in `Tooltip.vue` that `NavItem` passes those attributes to its single root link. If it doesn't, put `gatedHint` on the row as visually hidden text and drop the tooltip; name this in the report.
- Below `lg`, brix `Tabs kind="links" variant="underline" overflow="scroll" :list-label="navLabel"` replaces the column.
- The current entry comes from `usePage().url`, never `window.location`.
- The slot content sits in the second column. There is no `Separator` and no `Heading`.
- `NavItem` inks are sidebar roles (`navClasses.ts`). If the walk (Task 8) finds a resting row unreadable on `bg-background`, the column gets `rounded-lg bg-sidebar p-2`. Theme roles only.

- [ ] Vitest, failing first:
  - `shellToasts.test.ts`:
    - `deliverVisit(null, { portal: null, url: '/settings/profile?x=1', flash: f }, 'portal')` delivers `f.success`;
    - `url: '/dashboard'` with `portal: null` delivers nothing;
    - `url: '/settingsfoo'` delivers nothing;
    - the existing same-object and Back/Forward cases stay green (Review Focus 1).
  - `settingsNav.test.ts`:
    - the labels in order are `['Profil','Passwort','Erscheinungsbild','Zwei-Faktor','Passkeys','Zugriffstokens','API-Keys']`;
    - the gated hrefs are exactly the last four;
    - `currentSettingsHref('/settings/tokens?sort=name')` is `'/settings/tokens'`;
    - `'/settings/passkeys/'` gives `'/settings/passkeys'`;
    - `'/settings'` and `'/dashboard'` give `null` (Review Focus 5);
    - `settingsTabs('/settings/password').active` is `'/settings/password'`;
    - `settingsCrumbs('/settings/password')` is `[„Einstellungen“, „Passwort“]`.
- [ ] Implement. Run vitest for both files, the gates, and vitest `lib/customerNav.test.ts lib/navPath.test.ts lib/shell.test.ts`.
- [ ] Commit `feat(settings): group the settings nav and toast in the customer shell too`.

### Task 4: Profil and account delete (P5, P10)

**Files:**
- Create: `pages/settings/account.ts`, `pages/settings/account.test.ts`, `pages/settings/partials/PasswordProofDialog.vue`
- Modify: `pages/settings/Profile.vue` (rewrite)

**Interfaces:**
- Consumes `settingsCrumbs` (Task 3), `saveBarClass` from `@/pages/admin/saveBar`, and the `user` error key (Task 1).
- Produces, in `account.ts`:
  - `emailChanged(initial: string, current: string): boolean`: compares trimmed and lower-cased, like `ConfirmPasswordOnEmailChange`.
  - `proofPayload(password: string): { password: string }`: the field sent as typed, `''` included. Never `undefined`, never trimmed.
  - `PROOF_COPY`:
    - `label: 'Passwort'`, `placeholder: 'Passwort'`;
    - `hint: 'Kein Passwort für dieses Konto? Feld leer lassen und abschicken — die Bestätigung läuft dann über einen Passkey oder einen zugeschickten Link zum Setzen eines Passworts.'`;
    - `cancel: 'Abbrechen'`.
  - `PROFILE_COPY`:
    - **Page:** `title: 'Profil'`, `card: 'Profil'`, `lead: 'Name und E-Mail-Adresse Ihres Kontos.'`, `changed: 'Geändert'`.
    - **Fields:** `name: 'Name'`, `email: 'E-Mail-Adresse'`, `emailHint: 'Dient zur Anmeldung und für Benachrichtigungen.'`, `emailNote: 'Für eine neue Adresse fragen wir nach Ihrem Passwort.'`.
    - **`gate`:** `{ title: 'Passwort wird abgefragt', body: 'Haben Sie es in den letzten 5 Minuten nicht eingegeben, öffnet sich die Passwortabfrage. Danach die neue Adresse bitte noch einmal eintragen. An die neue Adresse geht ein Bestätigungslink.' }`.
    - **Verification:** `unverified: 'Ihre E-Mail-Adresse ist nicht bestätigt.'`, `resend: 'Bestätigungslink erneut senden'`, `sent: { title: 'Bestätigungslink gesendet', body: 'Ein neuer Bestätigungslink wurde an Ihre E-Mail-Adresse gesendet.' }`.
    - **Validation:** `invalid: 'Bitte prüfen Sie die markierten Felder.'`.
  - `DELETE_COPY`:
    - **Card:** `card: 'Konto löschen'`, `lead: 'Löscht Ihr Konto und alle zugehörigen Daten. Das kann nicht rückgängig gemacht werden.'`.
    - **Row:** `row: 'Konto endgültig löschen'`, `rowHint: 'Sie werden danach abgemeldet.'`, `open: 'Konto löschen'`.
    - **Dialog:** `title: 'Konto wirklich löschen?'`, `description: 'Ihr Konto und alle zugehörigen Daten werden endgültig gelöscht. Geben Sie zur Bestätigung Ihr Passwort ein.'`, `confirm: 'Konto löschen'`, `refused: 'Nicht gelöscht'`.
- Produces, `PasswordProofDialog.vue`, used again by Task 6:
  - props `{ open: boolean; title: string; description: string; confirmLabel: string; cancelLabel?: string; busy: boolean; error?: string; refusal?: string | null; refusalTitle?: string }`;
  - `v-model:password` (string);
  - emits `update:open` and `submit`.
  - It renders brix `Dialog` with a `<form @submit.prevent>` around:
    - a danger `Callout` with `refusalTitle` + `refusal` when `refusal` is set;
    - `FormField :label :error :hint` holding `Input type="password" autocomplete="current-password" :placeholder`, not `required`;
    - footer: secondary cancel and a `destructive` submit button with `loading`.
  - Copy comes from `PROOF_COPY`. It focuses the field on open and after an error, by id.

**Page (mockups "Layout, Konsole", "Profil · geändert", "Profil · E-Mail nicht bestätigt", "Profil · gespeichert und Fehler", "Konto löschen · Dialog/Fehler"):**
- **Shell:** `AppLayout :breadcrumbs="settingsCrumbs('/settings/profile')"`, `<Head title="Profil">`, `SettingsLayout`.
- **Props:** unchanged. `user` is read from `page.props.auth.user` as a `computed`.
- **Unverified:** shown while `!user.email_verified_at`. A warning `Callout` `unverified` with an action `Button` `resend` (`Link` `POST verification.send`, `as="button"`). When `status === 'verification-link-sent'`, an info `Callout` `sent` takes its place.
- **Form:**
  - one `<form>`, `SettingsCard` `card` with the badge `changed` while `form.isDirty`;
  - rows `name` (`autocomplete="name"`, `required`) and `email` (`type="email"`, `autocomplete="username"`, `required`, `emailHint` as the row hint, `emailNote` under the input);
  - the info `Callout` `gate` while `emailChanged(initial, form.email)`.
- **SaveBar:** the state as in `admin/system/Index.vue`: `saving` / `error` / `dirty` / `saved` / `clean`. The error text is `invalid`, the class `saveBarClass`. Discard runs `reset()` + `clearErrors()`.
- **Submit:** `form.patch(route('profile.update'), { preserveScroll: true, onSuccess: () => form.defaults() })`.
- **Danger zone:** `SettingsCard` `class="border-destructive"` with the delete row and a `destructive` button. It opens `PasswordProofDialog` with `DELETE_COPY`.
  - The dialog's form `delete(route('profile.destroy'), { data: proofPayload(pw), preserveScroll: true })`.
  - `error` = `errors.password`; `refusal` = `errors.user`; `refusalTitle` = `refused`.
  - `onFinish` empties the password. The dialog stays open on error.

- [ ] Vitest `account.test.ts`, failing first:
  - `emailChanged('a@b.de', ' A@B.de ')` is false; `('a@b.de', 'c@b.de')` is true.
  - `proofPayload('')` equals `{ password: '' }`; `proofPayload(' x ')` keeps the spaces (Review Focus 3).
- [ ] Rewrite the page and add the dialog. Run vitest, the gates, and Pest `--filter='ProfileUpdate|SelfDeleteGuard|PasswordlessAccountEscapeHatch'`.
- [ ] Commit `feat(settings): rebuild the profile page on brix with a guarded delete dialog`.

### Task 5: Passwort and Erscheinungsbild

**Files:**
- Modify: `pages/settings/account.ts`, `pages/settings/account.test.ts`, `pages/settings/Password.vue` (rewrite), `pages/settings/Appearance.vue` (rewrite)

**Interfaces (Produces, in `account.ts`):**
- `type PasswordField = 'current_password' | 'password' | 'password_confirmation'`
- `passwordErrorPlan(errors: Partial<Record<string, string>>): { reset: PasswordField[]; focus: PasswordField | null }`:
  - an error on `password` (or `password_confirmation`) resets `password` + `password_confirmation` and focuses `password`;
  - an error on `current_password` resets it and focuses it;
  - with both, all three are reset and `current_password` is focused;
  - with none, `{ reset: [], focus: null }`.
- `PASSWORD_COPY`:
  - **Page:** `title: 'Passwort'`, `card: 'Passwort ändern'`, `lead: 'Verwenden Sie ein langes, zufälliges Passwort.'`.
  - **Fields:** `current: 'Aktuelles Passwort'`, `next: 'Neues Passwort'`, `nextHint: 'Mindestens 8 Zeichen.'`, `confirm: 'Passwort bestätigen'`. The placeholders equal the labels.
  - **Note and button:** `sessions: 'Andere Sitzungen werden abgemeldet. Zugriffstokens, API-Keys und Passkeys bleiben gültig.'`, `save: 'Passwort speichern'`.
- `APPEARANCE_COPY`: `{ title: 'Erscheinungsbild', card: 'Erscheinungsbild', lead: 'Gilt für diesen Browser. Wirkt sofort, ohne Speichern.' }`

**Passwort page (mockups "Passwort", "Passwort · Fehler", "Passwort · gespeichert"):**
- **Card:** `SettingsCard` with three `SettingsRow`s (ids `current_password`, `password`, `password_confirmation`) holding `Input type="password"` with the autocomplete values of §3. Then the info `Callout` `sessions`, then a primary `Button type="submit"` `save` with `loading`. There is no SaveBar.
- **Submit:** `form.put(route('password.update'), { preserveScroll: true })`.
  - `onSuccess`: `form.reset()`.
  - `onError`: apply `passwordErrorPlan(form.errors)`, then focus by id.
- **Shell:** `<Head title="Passwort">` fixes `Password.vue:62`. Crumbs come from `settingsCrumbs`. Props are unchanged; `mustVerifyEmail`/`status` may stay undeclared.

**Erscheinungsbild page:**
- `SettingsCard` `card`/`lead` around the unchanged `AppearancePicker`. The only difference: `:storage-prefix="APPEARANCE_PREFIX"` from `lib/appearance.ts`, which has the same value.
- `<Head title="Erscheinungsbild">`.

- [ ] Vitest, failing first: the four `passwordErrorPlan` cases above, with the exact arrays.
- [ ] Rewrite both pages. Run vitest (`account.test.ts`, `lib/appearance.test.ts`), the gates, and Pest `--filter='PasswordUpdate|PasswordChangeEvictsSessions|PasswordAttemptThrottle|SettingsRoutes'`.
- [ ] Commit `feat(settings): rebuild the password and appearance pages on brix`.

### Task 6: Zwei-Faktor (X2, P3 parts, P5)

**Files:**
- Create: `pages/settings/security.ts`, `pages/settings/security.test.ts`
- Modify: `pages/settings/TwoFactor.vue` (rewrite), `package.json` + `package-lock.json` (`uqr`)

**Interfaces:**
- Consumes `PasswordProofDialog` + `proofPayload` + `PROOF_COPY` (Task 4), and `setup.otpauthUrl` plus the cancel flash (Task 2).
- Produces, in `security.ts`:
  - `type TwoFactorSetup = { otpauthUrl: string; secret: string; recoveryCodes: string[] }`
  - `twoFactorState(p: { enabled: boolean; confirmed: boolean; setup: TwoFactorSetup | null }): 'off' | 'setup' | 'active'`:
    - `confirmed` → `active`;
    - `enabled && setup` → `setup`;
    - else `off`.
  - `groupSecret(secret: string): string`: groups of four joined by one space, e.g. `'K5QWIZLO'` → `'K5QW IZLO'`.
  - `recoveryCodesText(codes: string[]): string`: one code per line, with a trailing newline.
  - `RECOVERY_FILE_NAME = 'kontorfix-wiederherstellungscodes.txt'` (plan copy).
  - `TWO_FACTOR_COPY`:
    - **Page:** `title: 'Zwei-Faktor'`, `card: 'Zwei-Faktor-Authentifizierung'`, `lead: 'Sichern Sie Ihr Konto mit einem zusätzlichen Bestätigungscode.'`.
    - **`badge`:** `{ off: 'Aus', setup: 'Einrichtung offen', active: 'Aktiv' }`.
    - **Off:** `off: { title: 'Derzeit deaktiviert', body: 'Aktivieren Sie sie, um bei jeder Anmeldung mit Passwort zusätzlich einen zeitbasierten Code aus Ihrer Authenticator-App eingeben zu müssen. Mit einem Passkey entfällt der Code.' }`, `enable: 'Zwei-Faktor aktivieren'`, `enabling: 'Wird aktiviert …'`.
    - **Setup lead:** `scan: 'Scannen Sie den QR-Code mit Ihrer Authenticator-App und geben Sie anschließend den generierten Code ein, um die Einrichtung abzuschließen.'`.
    - **QR:** `qr: { label: 'QR-Code', hint: 'Enthält den Schlüssel. Nur Sie sehen ihn.', aria: 'QR-Code für die Authenticator-App', failed: 'Der Code konnte nicht gezeichnet werden. Bitte den Einrichtungsschlüssel von Hand eingeben.' }`.
    - **Secret:** `secret: { label: 'Einrichtungsschlüssel (manuelle Eingabe)', hint: 'Falls Ihre App nicht scannen kann.' }`.
    - **Codes:** `codes: { label: 'Wiederherstellungscodes', hint: 'Für die Anmeldung ohne Authenticator-App. Jeder Code gilt einmal. Sie sehen diese Codes, bis die Einrichtung bestätigt ist.', copyAll: 'Alle kopieren', save: 'Als Textdatei speichern' }`.
    - **Code field:** `code: { label: 'Bestätigungscode', hint: 'Die sechs Ziffern aus Ihrer App.' }`, `confirm: 'Bestätigen'`.
    - **Active:** `active: 'Die Zwei-Faktor-Authentifizierung ist aktiv. Bei jeder Anmeldung mit Passwort fragen wir den Code ab.'`, `disable: 'Zwei-Faktor deaktivieren'`.
    - **`disableDialog`:** `{ title: 'Zwei-Faktor deaktivieren?', description: 'Geben Sie Ihr Passwort ein, um die Zwei-Faktor-Authentifizierung zu deaktivieren. Danach reicht zur Anmeldung wieder das Passwort.', confirm: 'Zwei-Faktor deaktivieren' }`.
    - **`cancelDialog`:** `{ open: 'Einrichtung abbrechen', title: 'Einrichtung abbrechen?', description: 'Schlüssel und Wiederherstellungscodes werden verworfen. Die Zwei-Faktor-Authentifizierung bleibt aus.', confirm: 'Einrichtung abbrechen', back: 'Zurück' }`.

**Dependency:**
- `ddev exec npm install uqr@^0.1.3 </dev/null`. That is brix-vue's own `devDependencies` range; it is an optional peer there.
- `QrCode` loads it by dynamic `import('uqr')`. Check that `build` emits it as its own chunk.

**Page (mockups "Zwei-Faktor · aus / Sonderfälle / Einrichtung / Zustände / aktiv / deaktivieren / Einrichtung abbrechen"):**
- **Card:** one `SettingsCard` with `lead`. Its `badge` slot holds `Badge` `badge[state]`, in the tones of Global Constraints.
- **off:**
  - an info `Callout` `off`;
  - the `errors.two_factor` text as a danger `Callout` when present;
  - the primary button `enable`. It posts through `useForm({}).post(route('two-factor.enable'), { preserveScroll: true })`. While processing it is disabled with `loading` and reads `enabling`, so a double click posts once.
- **setup:**
  - an info `Callout` `scan`;
  - rows:
    - `qr`: `QrCode :value="setup.otpauthUrl" :label="qr.aria" :size="200"`, inside `LabelScope :labels="{ qrCodeFailed: qr.failed }"`;
    - `secret`: `CopyField :value="setup.secret" :display="groupSecret(setup.secret)" :label="secret.label"`;
    - `codes`: the eight codes as a mono grid list, then `CopyButton :value="recoveryCodesText(codes)" :label="codes.copyAll" labelled` and a secondary `Button` `codes.save`. The save button downloads a `text/plain` Blob named `RECOVERY_FILE_NAME` through a temporary object URL, revoked afterwards;
    - `code`: `FormField` + `PinField` with `length 6`, `:masked="false"`, `variant="boxes"`, `autocomplete="one-time-code"`, `name="code"`, and `errors.code` as the error.
  - Footer: a ghost `cancelDialog.open` that opens the cancel dialog, and a primary `confirm`.
  - Confirm runs `form.post(route('two-factor.confirm'), { preserveScroll: true, onError: () => form.reset('code') })`, then focuses the PinField through its exposed `focus()`.
- **active:** the text `active` and a `destructive` button `disable` that opens the disable dialog.
- **Dialogs:** both are `PasswordProofDialog`s. They send `delete(route('two-factor.disable'), { data: proofPayload(pw), preserveScroll: true })`, with `cancelLabel` = `back` for the cancel dialog. On success they close and empty the password.
- **Head:** `<Head title="Zwei-Faktor">`.
- **Never:** `otpauthUrl` outside `:value`.

- [ ] Vitest `security.test.ts`, failing first:
  - `twoFactorState`:
    - `{enabled:false, confirmed:false, setup:null}` → `off`;
    - enabled with setup → `setup`;
    - `{enabled:true, confirmed:true, setup:null}` → `active`;
    - enabled, unconfirmed, setup `null` → `off`.
  - `groupSecret('K5QWIZLONFXGQ3DPMVZXGZLTOR2G')` → `'K5QW IZLO NFXG Q3DP MVZX GZLT OR2G'`; a length not divisible by four keeps the rest as the last group.
  - `recoveryCodesText(['a','b'])` → `'a\nb\n'`.
- [ ] Rewrite the page and install `uqr`. Run vitest, the gates, and Pest `--filter='TwoFactorSetup|TwoFactorSetupCancel|TwoFactorPasswordConfirmation'`.
- [ ] `grep -n "otpauthUrl" resources/js/pages/settings/TwoFactor.vue` shows only the `:value` binding and the type.
- [ ] Commit `feat(settings): rebuild two-factor on brix with a drawn qr code and a cancel`.

### Task 7: Passkeys (P1, P5, P12 part)

**Files:**
- Modify: `pages/settings/security.ts`, `pages/settings/security.test.ts`, `pages/settings/Passkeys.vue` (rewrite)

**Interfaces (Produces, in `security.ts`):**
- `type PasskeyRow = { id: string; name: string; authenticator: string | null; last_used_at: string | null; created_at: string | null; last_used_at_iso: string | null; created_at_iso: string | null }`
- `passkeyNameError(name: string): string | null`: blank after trim → `PASSKEY_COPY.nameMissing`, else `null`.
- `passkeyErrorMessage(e: unknown): string`: an `Error` with `name === 'NotAllowedError'` → `cancelled`; anything else → `failed`. This is today's mapping, unchanged.
- `passkeyMeta(p: PasskeyRow): { prefix: string | null; word: 'zuletzt' | 'hinzugefügt'; iso: string | null }`:
  - `prefix` = `authenticator`;
  - `zuletzt` + `last_used_at_iso` when `last_used_at_iso` is set, else `hinzugefügt` + `created_at_iso`.
- `PASSKEY_COPY`:
  - **Page:** `title: 'Passkeys'`, `card: 'Passkeys'`, `lead: 'Melden Sie sich passwortlos und phishing-sicher mit einem Passkey an (Touch ID, Windows Hello, Sicherheitsschlüssel).'`.
  - **Add row:** `add: { label: 'Neuer Passkey', hint: 'Ihr Gerät fragt danach nach Fingerabdruck, Gesicht oder PIN.', placeholder: 'z. B. MacBook Touch ID', button: 'Passkey hinzufügen' }`.
  - **Add result:** `added: (name) => \`Passkey „${name}“ hinzugefügt.\``.
  - **Add errors:** `nameMissing: 'Bitte geben Sie dem Passkey einen Namen.'`, `cancelled: 'Registrierung abgebrochen.'`, `failed: 'Passkey konnte nicht registriert werden.'`.
  - **List:** `unsupported: 'Dieser Browser unterstützt keine Passkeys. Vorhandene Passkeys können Sie trotzdem entfernen.'`, `empty: 'Noch keine Passkeys hinterlegt.'`, `remove: 'Entfernen'`.
  - **`removeDialog`:** `{ title: 'Passkey entfernen?', description: 'Mit diesem Passkey können Sie sich danach nicht mehr anmelden.', confirm: 'Entfernen', cancel: 'Abbrechen' }`.

**Page (mockups "Passkeys · Liste / Hinzufügen, Zustände / leer und nicht unterstützt / entfernen"):**
- **Card:** `SettingsCard` with `lead`.
- **Unsupported** (`passkeysSupported()` false): a warning `Callout` `unsupported` instead of the add row. The list and its remove buttons stay.
- **Add row:**
  - `SettingsRow` `add` with `Input` (`autocomplete="off"`, Enter submits) and a `Button` with `loading` while registering;
  - the row error is the name/registration error;
  - a success `Callout` `added(name)` after a registration. It goes away on the next input or attempt.
  - The flow stays: `registerPasskey(name.trim())`, then `router.reload({ only: ['passkeys'] })`.
- **List:**
  - `SettingsList` with one `SettingsListItem :title="p.name"`;
  - its `#meta` slot reads `prefix · word <RelativeTime :datetime="iso" />`. Omit `prefix · ` when null, and the time when `iso` is null;
  - its `#actions` slot holds a secondary small `Button` `remove`.
  - With no passkeys: `EmptyState size="block" :title="empty"`.
- **Remove:** a brix `ConfirmDialog tone="danger"` with `:subject="p.name"` and `removeDialog`.
  - On confirm: `router.delete(route('passkey.destroy', p.id), { preserveScroll: true })` with `busy` while it runs. It closes on finish.
  - Declining sends nothing. The toast comes from the flash (Task 1).
- **Head:** `<Head title="Passkeys">`.

- [ ] Vitest, failing first:
  - `passkeyNameError('  ')` is `nameMissing`; `('Mac')` is `null`;
  - `passkeyErrorMessage(Object.assign(new Error('x'), { name: 'NotAllowedError' }))` is `cancelled`; `new Error('x')` and `'x'` are `failed`;
  - `passkeyMeta` prefers `last_used_at_iso`, falls back to `created_at_iso` with `hinzugefügt`, and gives `prefix: null` without an authenticator.
- [ ] Rewrite the page. Run vitest, the gates, and Pest `--filter='PasskeyManagement|PasskeyWiring|SettingsFlash'`.
- [ ] Commit `feat(settings): rebuild passkeys on brix with relative times and a remove confirm`.

### Task 8: Removals, whole-group check, browser walk

**Files:**
- Delete: `components/DeleteUser.vue`, `components/Heading.vue`, `components/ui/separator/` and `components/ui/dialog/`
- Modify: `package.json` + `package-lock.json` (`@headlessui/vue` out)
- **Kept for 8b:** `HeadingSmall.vue`, `InputError.vue` and `kontorfix/DataTable.vue`, all still imported by `AccessTokens.vue`/`ApiKeys.vue`. Also kept: `ui/{button,input,label,searchable-select}` and `useTableState`.

- [ ] Before deleting, re-run each grep from the repo root. Each must print nothing except the file itself:
  - `grep -rn "components/DeleteUser" resources/js`
  - `grep -rnE "components/Heading(\.vue)?['\"]" resources/js`
  - `grep -rn "ui/separator" resources/js --include='*.vue' --include='*.ts'`
  - `grep -rn "ui/dialog" resources/js --include='*.vue' --include='*.ts'`
  - `grep -rn "@headlessui/vue\|TransitionRoot" resources/js`
  - A hit outside the parts being deleted stops that removal; name it in the report.
- [ ] Delete the files, then `ddev exec npm uninstall @headlessui/vue </dev/null`, then `ddev mutagen sync`.
- [ ] Full suites: `ddev exec php artisan test </dev/null` and `ddev exec npx vitest run </dev/null`, plus types, lint, check:props, build, Pint and PHPStan.
- [ ] Grep the five rebuilt pages, the layout, `PasswordProofDialog.vue` and the two modules for the forbidden classes and imports of Global Constraints. Each must find nothing.
- [ ] Commit `chore(settings): remove the parts only the old settings pages used`.
- [ ] **Browser walk.**
  - **Setup:**
    - Back up `.env`, set `APP_URL="http://127.0.0.1:<port>"` and run `config:clear`; restore both afterwards. 127.0.0.1 is a secure context, which history encryption needs.
    - Log in with the local seed super-admin. For the customer-user cases, a seed member without console access.
  - **Views:** every page in light, dark and at phone width, in the console shell and in the customer shell.
  - **Layout:**
    - one current entry per page (Review Focus 5) and the phone tabs;
    - the lock tooltip;
    - nav row contrast on `bg-background` (fallback in Task 3);
    - collapse the console sidebar to the rail, then open Profil. The settings nav still shows text. `NAV_COLLAPSED` is provided by `NavSidebar` only, and `<main>` sits outside it;
    - Zugriffstokens and API-Keys still work inside the new layout.
  - **Profil:**
    - edit the name → SaveBar, Speichern, then the toast in both shells (Review Focus 1);
    - Verwerfen;
    - change the e-mail → the gate callout;
    - delete with a wrong password, then with an empty one → confirmation screen;
    - as the only super-admin → „Nicht gelöscht“ (Review Focus 4).
  - **Passwort:** a wrong current password → that field emptied and focused; a mismatch → the new fields emptied, focus on „Neues Passwort“; a success → toast.
  - **Erscheinungsbild:** mode and density apply at once.
  - **Zwei-Faktor:**
    - double-click „Zwei-Faktor aktivieren“ → one POST;
    - the QR scans with an authenticator;
    - copy the secret and the codes, save the file;
    - a wrong code → fields emptied;
    - cancel with an empty password;
    - enable again and confirm → toast in the customer shell;
    - in the setup state, go to Passkeys. Then `JSON.stringify(history.state)` contains neither the secret nor a recovery code, which proves the encryption. Also, `document.getElementById('app').innerText` does not contain `otpauth` (Review Focus 2);
    - disable with an empty password inside 5 minutes (Review Focus 3).
  - **Passkeys:**
    - add one (success line);
    - cancel the device dialog → „Registrierung abgebrochen.“;
    - remove → the dialog; decline sends nothing; accept → toast;
    - empty state.
  - **Cleanup:** remove test passkeys and 2FA, and put the seed users back as found.
- [ ] Fix what the walk finds, one commit per finding, `fix(settings): …`.
