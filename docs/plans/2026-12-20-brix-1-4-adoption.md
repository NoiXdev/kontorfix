# Adopt brix 1.4.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move kontorfix to brix 1.4.0 and replace the workarounds the release makes unnecessary.

**Architecture:** A dependency bump with a minimal theme-token shift, then three independent template
changes (TwoFactor, status dots, risky dialog). Each one is pinned by a vitest in the house style
(source-text wiring tests, logic in `.ts` modules).

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TS, Tailwind 4, @noix-dev/brix-vue 1.4.0, Vitest (node), Pest, DDEV.

**Spec:** `docs/specs/2026-12-20-brix-1-4-adoption.md`

## Global Constraints

- Every command runs through DDEV (`ddev exec "…" </dev/null`, `ddev artisan …`); Pest runs serially.
- brix packages move together: `@noix-dev/brix-core`, `@noix-dev/brix-tokens`, `@noix-dev/brix-vue` at `^1.4.0`. Never edit `node_modules`.
- Theme values exactly: light `--primary` and `--sidebar-primary` `#97512a`; dark `--destructive` and `--progress-low` `#d8736b`. No contract pair is exempted.
- StatusDot tones are brix's `StateTone` names: `neutral`, `info`, `success`, `warning`, `danger` (no `destructive`).
- Sync-status tone map: synced `success`, syncing `info`, pending `neutral`, failed `danger`, anything else `neutral`.
- A decorative dot never names anything: `decorative` only, never `label`/`state`/`title` on it.
- Conventional Commits, lower-case subject, body lines ≤ 100, footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- UI strings stay German as they are; no copy changes.

## Review Focus

1. A dot inside a link or heading (Dashboard failed row is inside a `Link`, the header dot is beside `CardTitle`): it must not add words to the link's or heading's name. Covered by `decorative` plus the Task 3 pin that no dot carries `label`.
2. The upstreams „Aktiv“ cell still reads „Ja“/„Nein“ (screen reader and sighted) once the StatusDot label is gone. Task 3 pins the words.
3. An unknown sync status on the Dashboard falls back to `neutral`, not to an undefined tone. Task 3 tests the map.
4. The wrapped 2FA key stays copyable as the plain secret (`value`), with the grouped `display`. Task 2 pins both props.
5. Dark-mode error text on inputs still reads after the destructive shift: the theme check in Task 1 enforces it.

---

### Task 1: Bump brix and fit the theme to the 1.4.0 contract

**Files:**
- Modify: `package.json`, `package-lock.json` (bump already applied in the working tree on `feat/brix-1-4-adoption`; verify, do not redo)
- Modify: `resources/css/themes/kontorfix.css` (lines ~12-17 comment, 63, 120, 168, 179)
- Test: `resources/js/theme/kontorfixTheme.test.ts:70-92`

- [ ] **Step 1:** Confirm `ddev exec "npx vitest run resources/js/theme" </dev/null` fails only on "binds the brix contract, readably, in both modes" with the light `--primary … --sidebar` and dark `--destructive on 30% --input` readings.
- [ ] **Step 2:** Update the brand pins: dark `['--destructive', '#d8736b']`, light `['--primary', '#97512a']`; their comments say the brand value was shifted minimally for the brix 1.4.0 contract (4.5:1). Run: fails on the pins.
- [ ] **Step 3:** Set the four declarations to the Global Constraints values. Update the header comment: `--primary` is `#97512a` (cite the 1.4.0 month-navigator pair, ≥ 4.5:1 on its 10% wash over the sidebar); dark crit lifted to `#d8736b` (the 1.4.0 recipient-field pair on the 30% input wash over the card).
- [ ] **Step 4:** Run theme tests, then the full gate: `npx vitest run`, `npm run types`, `npm run lint:check`, `ddev npm run check:colours`, `ddev npm run build`. All green.
- [ ] **Step 5: Commit** — two commits: `build(deps): bump brix to 1.4.0` (package files only) and `style(theme): fit copper and dark crit to the brix 1.4.0 contract` (css + test).

### Task 2: TwoFactor setup key wraps through CopyField

**Files:**
- Modify: `resources/js/pages/settings/TwoFactor.vue:~118-124`
- Test: the existing settings wiring test that covers TwoFactor (find with `grep -rln "TwoFactor" resources/js --include=*.test.ts`); add the case there.

- [ ] **Step 1: Failing test** `it('wraps the setup key through CopyField')`: the TwoFactor source contains a `<CopyField` tag with `wrap`, `:value="setup.secret"` and `:display="groupSecret(setup.secret)"`, and the file contains no `data-slot=copy-field`.
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Add `wrap`; class becomes `min-w-0 max-w-[420px]`; delete the W1 comment.
- [ ] **Step 4:** Run: PASS; types + lint green.
- [ ] **Step 5: Commit** `refactor(settings): wrap the two-factor key with the copy field's own prop`.

### Task 3: brix StatusDot replaces hand-built dots and zero-width states

**Files:**
- Modify: `resources/js/pages/Dashboard.vue:73-88,140-146,163,201`
- Modify: `resources/js/pages/admin/status/Index.vue:71-72`
- Modify: `resources/js/pages/admin/upstreams/Index.vue:228-235`
- Modify: `resources/js/pages/admin/oci/Sweeper.vue:91`
- Create: `resources/js/lib/syncTone.ts`, `resources/js/lib/syncTone.test.ts`
- Test: a source-text test `resources/js/pages/statusDots.test.ts`

**Interfaces:**
- Produces: `syncTone(status: string): StateTone` in `resources/js/lib/syncTone.ts` (`StateTone` imported from `@noix-dev/brix-vue`, or the local union `'neutral' | 'info' | 'success' | 'warning' | 'danger'` if the package does not export the type).

- [ ] **Step 1: Failing tests.**
  - `syncTone.test.ts`: `synced→success`, `syncing→info`, `pending→neutral`, `failed→danger`, `'weird'→neutral`, `''→neutral`.
  - `statusDots.test.ts`, over the four page files:
    - no `rounded-full` span with `aria-hidden` and a `bg-` class;
    - no `​` and no `'​'`;
    - every `<StatusDot` tag in Dashboard, status, upstreams and Sweeper has `decorative`, and none has `label`, `state` or `title`;
    - upstreams' enabled cell still renders `INDEX_COPY.yes` / `INDEX_COPY.no` as text;
    - Sweeper still renders `RUNNING_NOTICE.title`;
    - Dashboard uses `syncTone(` and no longer declares `syncDot` / `dotFor`.
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Implement:
  - `syncTone`.
  - Dashboard: header `<StatusDot decorative :tone="failedPackages.length > 0 ? 'danger' : 'success'" />`, failed row `tone="danger"`, recent row `:tone="syncTone(r.status)"`. Delete the hand-built comment, `syncDot` and `dotFor`.
  - Status page: `:tone="check.ok ? 'success' : 'danger'"`, and delete its comment.
  - Upstreams: `<span class="inline-flex items-center gap-1.5"><StatusDot decorative :tone="row.enabled ? 'success' : 'neutral'" />{{ row.enabled ? INDEX_COPY.yes : INDEX_COPY.no }}</span>`, and delete the zero-width comment.
  - Sweeper: `<StatusDot decorative tone="warning" />` followed by `<span class="font-medium">{{ RUNNING_NOTICE.title }}</span>`, keeping the body span.
- [ ] **Step 4:** Run the new tests, the full vitest, types and lint. Then check that the existing Dashboard, upstreams and Sweeper tests still pass; adjust only assertions that pinned the old workaround, and name each one in the report.
- [ ] **Step 5: Commit** `refactor(ui): draw status dots with brix's decorative dot`.

### Task 4: Warning tone on the risky-changes confirm

**Files:**
- Modify: `resources/js/pages/admin/system/partials/RiskyChangesDialog.vue:41`
- Test: `resources/js/pages/admin/system/partials/riskyChangesDialog.test.ts`

- [ ] **Step 1: Failing test** `it('draws the go-ahead in the warning tone')`: the confirm `<Button` tag (the one with `emit('confirm')`) contains `variant="warning"` and `:loading="props.busy"`. The cancel button stays `variant="ghost"`.
- [ ] **Step 2:** Run: FAIL.
- [ ] **Step 3:** Add `variant="warning"`.
- [ ] **Step 4:** Run: PASS; types green.
- [ ] **Step 5: Commit** `feat(system): draw the risky save in the warning tone`.

### Task 5: Gate and browser walk (controller)

Not an implementer task. Run the full gate:
- serial Pest;
- vitest;
- lint and types;
- Larastan and Pint;
- the colour check and the build.

Then walk in the built-in browser, with the group 9/10 setup: `.env` backed up, `APP_URL` on 127.0.0.1, then restored. Check light, dark and phone width:
- **Dashboard dots:** a pending package shows a hollow ring.
- **Status page dots.**
- **Upstreams „Aktiv“:** Ja/Nein with a dot.
- **Sweeper notice,** if reachable.
- **2FA key:** wraps at phone width; copy yields the plain secret.
- **Risky dialog button:** warning tone in both modes.
- **API key expiry:** a date past the ceiling shows brix's limit words.
- **Settings and portal tabs:** at phone width with a later tab active, the active tab is in view.
