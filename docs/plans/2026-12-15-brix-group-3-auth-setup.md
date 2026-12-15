# brix group 3: auth and setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the seven auth pages, the setup wizard and the welcome page on brix from the approved mockups, and make kontorfix German end to end, server messages included.

**Architecture:** One brix auth frame replaces `AuthLayout` and its three variants. Pages keep their Inertia names and props. Pure wizard logic moves to `resources/js/lib/setupWizard.ts` with tests. Laravel gets German language files, and the app locale becomes `de`.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3 (FrameCentred, FormField, Input, Button, Checkbox, Callout, PinField, SegmentedChoice, Stepper, Switch, SearchSelect), Pest, Vitest.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 3, "Per-page process").
**Inventory:** `.superpowers/sdd/group-3-auth-setup/inventory.md` (behaviour that must stay; section 11 is the contract checklist).
**Approved mockups:** `.superpowers/brainstorm/75575-1797321582/content/auth.html` and `setup.html`. The decisions are in `.superpowers/sdd/group-3-auth-setup/decisions.md`.

## Global Constraints

- The Inertia page names and the props contract stay as they are. A changed test says why in its commit body.
- UI copy is German, and the user is addressed with „Sie“, as everywhere in kontorfix. The texts are the ones in the approved mockups.
- Theme role classes only, with no fixed colours (`bg-card`, `text-primary`, `border-border`, …). Text in light mode must reach at least 4.5:1.
- brix-vue is imported in `lib/` modules only with `import type`. `lib/` modules never call `route()`.
- No `node_modules` patches. A brix gap becomes a small kontorfix part plus a note in the task report.
- The gates, in order: `ddev exec npm run test`, `ddev exec npm run types`, `ddev exec npm run lint:check`, `ddev exec npm run check:props`, `ddev exec npm run build`. When PHP changed, also `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse` and `ddev exec php artisan test` (serial; `--parallel` has a known git-clone race in the webhook tests).
- Conventional Commits, one commit per task, with the footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Body lines are at most 100 characters. Stage files explicitly and never use `git add -A`.

## Review Focus

1. A server validation error on a field from an earlier wizard step still pulls the user back to that step, including `registry_public`, `storage_use_path_style` and `admin_password_confirmation`.
2. Every Login path still works: password with remember-me, passkey (honours remember-me), each OIDC provider (a plain navigation, not an Inertia visit), and the conditional links when `canResetPassword` or `registrationEnabled` is false.
3. 2FA recovery mode shows the throttle error. Switching modes clears the other field.
4. The German locale does not break messages the app writes itself, or tests that assert English strings.
5. The Welcome page and every auth page are readable in light mode, since the old Welcome was always dark.

---

### Task 1: German locale

**Files:**
- Create: `lang/de/auth.php`, `lang/de/passwords.php`, `lang/de/pagination.php`, `lang/de/validation.php`, plus `lang/de.json` if any `__()` string in `app/` needs it.
- Modify: `config/app.php:94` (default `'de'`), `.env.example:7` (`APP_LOCALE=de`). Leave `.env` alone and say so in the report.
- Test: `tests/Feature/LocaleTest.php`

- [ ] Write `LocaleTest`. A failed login posts wrong credentials and asserts the `email` error equals `trans('auth.failed')`, which must be the German text „Diese Zugangsdaten sind uns nicht bekannt.“. A required-field error on register asserts it contains „muss ausgefüllt werden“.
- [ ] Run it and watch it fail.
- [ ] Write the German files by hand (no new Composer package). `validation.php` covers every rule key of Laravel 13's English file, including `attributes` for the fields this app uses (`email` → „E-Mail“, `password` → „Passwort“, `name` → „Name“, `token` → „Token“, …). Mirror the English file's structure with `php artisan lang:publish` into a scratch dir, and never commit the English files unless the app already had them.
- [ ] Find every test that asserts an English framework message (`grep -rn "The .* field\|These credentials\|throttle" tests`). Update them to the German text, or to `trans(...)`, and say why in the commit body.
- [ ] Run the gates with PHP, then commit `feat(i18n): switch the app to German`.

### Task 2: Safety-net tests and wizard logic

**Files:**
- Create: `resources/js/lib/setupWizard.ts`, `resources/js/lib/setupWizard.test.ts`
- Modify: `resources/js/pages/setup/Wizard.vue` (use the lib; no visual change yet)
- Test: Inertia assertions added to the existing feature tests for each page (find them via the inventory's test refs)

**Interfaces (Produces):**
- `deriveSlug(name: string): string` (lower case, non-alphanumerics to `-`, trimmed of `-`)
- `WIZARD_STEPS: readonly { key: 'admin' | 'organization' | 'mail' | 'storage'; title: string; fields: readonly string[] }[]`. The titles are „Administrator“, „Organisation & Registry“, „E-Mail“, „Speicher“. `fields` adds `admin_password_confirmation`, `registry_public` and `storage_use_path_style` to the lists in `Wizard.vue` today.
- `stepOfFirstError(errors: Record<string, string>): number | null`
- `registryUrlPreview(template: string, slug: string): string` (replaces `{organization}` with `<organisation>` and `{registry}` with the slug, or `slug` when empty)
- `missingRequired(step: number, form: Record<string, unknown>): string[]`, the required fields of that step that are empty. This mirrors the server's `required` rules, including the conditional SMTP, Postal and S3 ones.

- [ ] Write the Vitest cases for all five functions, including each conditional mailer and driver and a `stepOfFirstError` for `registry_public`. Watch them fail.
- [ ] Implement them, then switch `Wizard.vue` over to them.
- [ ] Add Inertia assertions (`assertInertia(fn => $p->component(...)->has(...))`) for Login (with and without OIDC providers), Register, ForgotPassword, ResetPassword, ConfirmPassword, TwoFactorChallenge, VerifyEmail, Wizard (both locked and unlocked) and Welcome. Pin the props the inventory lists.
- [ ] Run the gates with PHP, then commit `test(auth): pin the auth and setup page contracts`.

### Task 3: Auth frame and Login and Register

**Files:**
- Create: `resources/js/layouts/AuthShell.vue`
- Modify: `resources/js/layouts/AuthLayout.vue` (it renders `AuthShell`; its props `title` and `description` stay), `resources/js/pages/auth/Login.vue`, `resources/js/pages/auth/Register.vue`, `app/Http/Middleware/HandleInertiaRequests.php` (drop `quote` and `Inspiring`), `resources/js/types/index.ts` (drop `quote`)
- Delete: `resources/js/layouts/auth/AuthCardLayout.vue`, `AuthSplitLayout.vue`, `AuthSimpleLayout.vue` (once nothing imports them)

- [ ] `AuthShell` is a full-height centred column on the page background. It has `BrandLink` (or the brand mark and word mark) above a brix card that is at most 360px wide, the title as a display heading, the description in muted text, a default slot and a `footer` slot below the card. It matches `auth.html`.
- [ ] Login follows the mockup (V2): email and password `FormField`s with „Passwort vergessen?“ in the password label row when `canResetPassword`, „Angemeldet bleiben“, then the submit button, then „oder“, then the passkey button and one ghost button per OIDC provider („Mit {name} anmelden“, a plain `<a href>`). The footer shows „Noch kein Konto? Registrieren“ when `registrationEnabled`. The status message is a success `Callout`. Keep the passkey logic, its hiding when WebAuthn is unsupported, and the remember-me pass-through exactly as they are. No positive tabindex.
- [ ] Register follows the mockup, with the footer „Schon ein Konto? Anmelden“.
- [ ] Every field: the error is tied to the input (`aria-invalid`, `aria-describedby`), which brix `FormField` gives when it is used as documented.
- [ ] Run the gates with PHP, then commit `feat(auth): rebuild login and register on brix`.

### Task 4: Password, confirmation, 2FA and verify pages

**Files:** Modify `resources/js/pages/auth/{ForgotPassword,ResetPassword,ConfirmPassword,TwoFactorChallenge,VerifyEmail}.vue`

- [ ] ForgotPassword: the status `Callout` above the field, and the footer „Doch erinnert? Anmelden“.
- [ ] ResetPassword (V3): type `email` as `string | null`. The readonly email shows its error, and with any error it adds the link „Neuen Link anfordern“ (`password.request`). The footer is „Zur Anmeldung“.
- [ ] ConfirmPassword: password, then „oder“ and the passkey button only when `canUsePasskey` (its error only then), and „Link zum Setzen schicken“ only when `canRequestPasswordLink`, as a brix link-style button. The status is a `Callout`.
- [ ] TwoFactorChallenge (V4): a `SegmentedChoice` for „App-Code“ and „Wiederherstellungscode“. The app code uses brix `PinField` (6 digits, numeric) and the recovery code a text `Input`. The `code` error (throttle) shows in both modes. Switching modes clears the other field. The footer is „Zurück zur Anmeldung“: a `POST` to logout, because the challenge session is half logged in. Check which route the controller expects, and use the login route if that is the documented exit.
- [ ] VerifyEmail (V5): the resend button in its form, and „Abmelden“ as its own link-style button outside it. A throttled resend (HTTP 429) shows „Bitte warten Sie einen Moment, bevor Sie den Link erneut anfordern.“ as an error `Callout` instead of nothing. Use the Inertia v3 request error hook the codebase already uses, or `onError`/`onHttpException`.
- [ ] Run the gates, then commit `feat(auth): rebuild the password, confirmation, two-factor and verify pages on brix`.

### Task 5: Setup wizard

**Files:** Modify `resources/js/pages/setup/Wizard.vue`

- [ ] The wizard follows `setup.html`: the brand, the „{appName} einrichten“ heading, then the brix `Stepper` with the four steps (V6: done steps are clickable to go back, the current step is marked current, and a later step is never reachable by click), then one card per step, then „Zurück“ and „Weiter“ / „Einrichtung abschließen“.
- [ ] V7: „Weiter“ runs `missingRequired(step, form)`. Each missing field shows „Bitte füllen Sie dieses Feld aus.“ under itself, and the step does not advance. The server check on submit stays, and so does the jump to `stepOfFirstError` and the global error list.
- [ ] V8, locked: the intro sentence is hidden, and `errors.token` shows under the token field. „Entsperren“ shows a processing state (`router.post` `onStart`/`onFinish`).
- [ ] V9: changing any mail field clears the test-mail result.
- [ ] Keep every field, condition, default, hint, the slug derivation (via `deriveSlug`, with `slugTouched`), the test-mail `fetch` and the success redirect as they are in the inventory.
- [ ] Run the gates, then commit `feat(setup): rebuild the setup wizard on brix`.

### Task 6: Welcome

**Files:** Modify `resources/js/pages/Welcome.vue`

- [ ] Same content and copy as today. It uses theme roles, so it follows light and dark (the old one was always dark). It has the header with brand and „Anmelden“ / „Konto anlegen“ (when `registrationEnabled`), the hero with the `composer.json` window, the four feature cards and the footer, as in `setup.html`. Keep the rise animation and its reduced-motion guard. Drop the unreachable `user` branches.
- [ ] Run the gates, then commit `feat(ui): rebuild the welcome page on brix`.

The controller looks at every page afterwards in light and dark and at 375px.
