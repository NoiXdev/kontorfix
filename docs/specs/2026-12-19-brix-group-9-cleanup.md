# Brix redesign, group 9: clean-up and parked correctness items

Date: 2026-12-19. Parent spec: `docs/specs/2026-12-15-brix-redesign.md` (group list, item 9).
Backlog this draws from: `.superpowers/sdd/group-9-cleanup/backlog.md`.

## Intent

Groups 1–8 moved every page to brix. Group 9 finishes the redesign. It removes the old component
layer and the colour aliases that only kept unconverted pages styled, and it adds a CI check so
fixed colours cannot come back. While the pages are fresh, it also fixes the correctness and
security items earlier groups parked here, because they touch the same credential flows the
redesign rebuilt: one-time secrets, revoking, password gates and expiry.

## Goals

**A. Clean-up (from the parent spec).**
1. Delete `resources/js/components/ui/` (button, card, checkbox, input, label, sheet, switch, tabs,
   tooltip), `components/Icon.vue` and `lib/utils.ts`. None of them has an importer outside the
   old layer (checked on main 9ceee3d).
2. Remove the packages only that layer uses: `radix-vue`, `class-variance-authority`, `clsx`,
   `tailwind-merge`, and `lucide` if nothing imports it (`lucide-vue-next` stays).
3. `resources/css/app.css`: remove every alias that has no user (`--color-panel`,
   `--color-paper`, `--color-copper`, `--color-copper-hi` today). For each alias that still has
   users (`ink`, `verdigris`, `destructive-foreground`), move those users to the brix role
   utility and remove the alias. Keep `destructive-wash`, `font-display`, `font-mono` and
   `.kfx-portal-tabs`: these are kontorfix's own theme parts, not leftovers. The verdigris text
   rung (`--kf-verdigris-text`) stays as a theme variable, and its users read it through a role
   utility kept for that purpose.
4. A CI check that fails on fixed colour classes in `resources/js`:
   - Fails on Tailwind palette colours (`slate`, `gray`, …, `rose`, `white`, `black`, with or
     without shade or opacity) on any colour utility.
   - Fails on arbitrary colour values (`bg-[#…]`, `text-[rgb(…)]` and the like).
   - Fails on the removed brand aliases.
   - Runs in `ci.yml` beside lint, as an npm script, with a vitest of its own matcher.
   - Comments and test fixtures are not scanned, or are explicitly excluded.

**B. Parked correctness and security items.**

- **B1 Back never replays a one-time secret.** On every page that flashes a secret, leaving the
  page and pressing Back must show no secret and leave none readable in `history.state`. Today
  that holds only for settings tokens and API keys. Five pages remain:
  - `portal/Registry.vue`;
  - `admin/groups/partials/RegistryTokens.vue`;
  - `admin/tokens`;
  - `admin/robots`;
  - `admin/webhooks`.

  The pattern from 8b becomes an opt-in of `useHeldFlash`, so it is written once and tested in
  vitest: hold the value, then scrub the flash prop from the current history entry. Each page's
  controller calls `Inertia::encryptHistory()`. The settings pages switch to the shared opt-in
  and drop their local copies.
- **B2 Portal revoke keeps the row.** `Portal\TokenController@destroy` sets `revoked_at` instead of
  deleting, as settings and console now do. Portal lists already filter `notRevoked()` (8b
  Task 1), so the portal user sees the token disappear, while the audit row stays. Pest pins
  both: the row exists with `revoked_at`, and the portal lists don't show it.
- **B3 Gate prompts never cost the user's input (P8), and the success toast survives the
  confirmation detour (W2).**
  - **Check first (chosen approach).** These open a create dialog for a password-gated mint:
    - settings tokens and settings API keys;
    - console tokens (`admin.tokens.store`);
    - portal tokens (`portal…tokens.store`);
    - robot keys (`admin.robots.keys.store`).

    The same goes for the forms that mint without a dialog (owner's decision):
    - the console's `admin/tokens/Create.vue` page: its GET goes behind `password.confirm`,
      like the settings index;
    - the inline forms in `admin/groups/partials/RegistryTokens.vue` and `portal/Registry.vue`;
    - `components/kontorfix/RegistrySetup.vue`, on `portal/Setup.vue` and `admin/groups/Show.vue`.

    While the confirmation is stale, the inline forms show a button „Zum Erstellen kurz
    bestätigen“ in place of the form. It leads through the confirmation and back, and the form is
    there on return.

    When the user's confirmation is no longer fresh (`auth.password_timeout`, 900 s), the button
    does not open the dialog. It sends the user to the confirmation screen, and after confirming
    they come back to the same page with the same query string. They then open the dialog with
    nothing lost, because nothing was typed yet.
  - **Every proof path keeps working.** The confirmation screen keeps password, passkey and the
    set-password link.
  - **Fresh at click time.** The page must know freshness at click time, not only at page load: a
    page left open for 20 minutes counts as stale.
  - **Same-origin return only.** The return target is the current same-origin path. No open
    redirect: a foreign or absolute URL is refused and falls back to the page's own index.
  - **Residual, accepted.** A confirmation that expires while the dialog is open still ends on the
    confirmation screen on submit, as today.
  - **W2.** A flash set on the request that was redirected to the confirmation screen (e.g.
    „API-Key widerrufen.“ before the gated index reload) is still shown when the user lands back
    on the page after confirming.
- **B4 Plain HTTP does not hang the app.**
  - Over plain HTTP (no secure context, so no `crypto.subtle`), a page that asks for encrypted
    history must still load. It loads without encryption.
  - `docs/development.md` (production section) states HTTPS as an operator requirement, because
    history encryption, passkeys and secure cookies need it. Plain localhost development stays
    supported.
- **B5 Expiry means the whole chosen day.**
  - **Date-only values.** A date-only `expires_at` (`YYYY-MM-DD`) from any surface means the end
    of that day in the application timezone (UTC today). The surfaces are settings, console,
    portal, robot keys and the REST API. A full timestamp from the API is taken as given.
  - **What shows.** „Gültig bis {Tag}“ then means what it says.
  - **Existing rows.** They are not rewritten (additive only).
  - **Earliest pickable day.** The server sends it (`minExpiresOn`, tomorrow in the app timezone)
    to every create form with a date field. A browser west of UTC can then no longer pick a day
    the server rejects.
  - **API-key ceiling.** It compares by day: `maxExpiresOn` is the last allowed day.
  - **REST API docs.** `docs/rest-api.md` states the date-only rule.
- **B6 7b leftovers.**
  - Every plain `throttle:N,M` in `routes/web.php` and `routes/auth.php` gets its own key prefix,
    so routes stop sharing one per-user/IP bucket. One Pest case shows two routes no longer
    drain each other.
  - `MailManager` (owner's decision):
    - `smtp_encryption = 'tls'` requires STARTTLS and fails if the server does not offer it.
    - `null` keeps today's behaviour (STARTTLS when offered). Its UI label changes from „Keine“
      to „Automatisch (STARTTLS, wenn angeboten)“, so nothing silently goes plaintext on upgrade.
    - `'ssl'` stays implicit TLS. Stored values are not rewritten.
    - The release notes say that `'tls'` is now strict.
    - Pest covers the three mappings.

## Non-goals

- The C list (polish and test gaps), the D list (asks for brix) and the E list (deferred
  features) in the backlog. They stay in the backlog file as the follow-up list.
- Any new page design. Group 9 changes no layout; the only visible changes are:
  - a create button that may route through confirmation first, and the confirm button in
    place of a stale inline form;
  - the reveal that survives sort, filter and revoke on the B1 pages;
  - the mail encryption label „Automatisch (STARTTLS, wenn angeboten)“;
  - a revoked portal token that disappears as before;
  - the wording of expiry where it now matches the stored value.

  No mockups, except a text note in the plan if a string changes.
- Changing what the gates protect, or their timeouts.

## Anti-goals

- A confirmation return that can be pointed at another site.
- A secret that stays readable in history on any page after this group.
- A clean-up that deletes something still imported. Every deletion is preceded by a grep that
  must come back empty.
- Rewriting stored expiry data.

## Constraints

House rules from the parent spec and the earlier groups:
- English code and docs, German UI copy.
- Pest / Pint / Larastan, vitest in node.
- DDEV; never patch `node_modules`.
- Conventional Commits with the Opus 5.5 footer.
- Feature branch, merged only on the owner's word.
- Inertia page names and prop contracts stay, except for added props (`minExpiresOn`, a freshness
  prop).

## Approaches considered

For B3, the only open design choice:
1. **Check first (chosen).** The button routes through confirmation before the dialog opens.
   - It reuses the existing confirmation screen with all its proof paths.
   - It needs only a freshness signal on the client and a safe return.
   - Residual: expiring mid-dialog.
2. **Confirm in place.** The server refuses, a password dialog opens over the form, and the
   request is retried.
   - Nicest, but needs a second proof UI.
   - Accounts with no password (passkey-only, OIDC, invited) need special handling.
   - Not chosen for cost.
3. **Carry the input.** The server keeps the old input across the redirect and reopens the
   dialog pre-filled.
   - Conflicts with one-time secret handling and is fragile.
   - Not chosen.

For B1, B2 and B4–B6 there was one sensible way each, stated above as the design. The owner
accepted them with the scope "Aufräumen plus B".

## Calls made after the builder check (Claude's, owner may overrule)

- **B1 page list.**
  - It also covers `components/kontorfix/RegistrySetup.vue`, wherever it is mounted:
    `portal/Setup.vue` (plus `encryptHistory` in `PortalSetupController`) and
    `admin/groups/Show.vue`, which shares the flash with `RegistryTokens`.
  - The scrub clears every key of a secret pair: `plainTextToken`, `plainApiKey` and
    `apiKeyIssued`, `incomingWebhookSecret` and `incomingWebhookUrl`.
  - Pages that read the flash through a plain `computed` move to the held value. Otherwise the
    scrub would blank the reveal at once.
  - Visible effect: the reveal survives sort, filter and revoking another row, as on the
    settings pages. This is the one visible change B1 brings, and it is accepted.
- **B5 edge rules.**
  - A date-only value must be tomorrow or later in the app timezone (matches `minExpiresOn`).
    `after:now` stays for full timestamps.
  - Comparing by day applies to every ceiling: `clampToCeiling`, `clampToParentKey` and the
    successor fallback.
  - Robot-key ceilings end at the end of their last day.
  - Old rows stored at 00:00 keep their value and their display. They end earlier than shown,
    which errs on the safe side.
  - `minExpiresOn` goes only to forms with a `DatePicker` (the two settings dialogs). Preset
    surfaces compute their presets from the server's day instead of the browser's.
- **A3/A4 colours.**
  - `text-verdigris` stays. It is kontorfix's own theme role (the verdigris text rung), not a
    fixed colour.
  - Aliases removed: `ink`, `panel`, `paper`, `copper`, `copper-hi`, `destructive-foreground`.
    Their only class user is `components/ui/`, which goes.
  - `theme/appStylesheet.test.ts` changes to match.
  - The check scans class strings only:
    - `var(--…)` arbitrary values are allowed (theme-bound);
    - hex in SVG attributes (`BrandLink.vue`, the brand mark) and in `app.ts`'s progress-bar
      option is out of scope (not a class).
  - The stale `components/ui` comment in `.github/workflows/ci.yml` (Runtime props step) gets
    fixed.
- **B4 guard.** History encryption is skipped only where the browser has no secure context
  (`window.isSecureContext` false). `localhost` and `127.0.0.1` count as secure in browsers, so
  local development keeps encryption.
  - The mechanism must not patch `node_modules`. If Inertia offers no client hook to drop the
    flag, a server-side guard is the fallback, provided it keeps encryption on DDEV's HTTPS and
    behind a trusted proxy.

## Left to the builder

- How the client learns freshness:
  - a shared prop with the confirmation's expiry instant, compared with the browser clock;
  - or a tiny GET probe on click.

  Mind clock skew: when in doubt, treat as stale.
- How the return target reaches the confirmation flow: a validated `return` parameter that sets
  `url.intended`, or an equivalent.
- The W2 mechanism (reflash across the confirmation GET and POST, or another).
- How to split the work into tasks. A natural cut is clean-up + CI + B4 + B6 first, then
  B1–B3 + B5.
- The exact regex of the colour check, as long as goal A4 holds and today's tree passes.
