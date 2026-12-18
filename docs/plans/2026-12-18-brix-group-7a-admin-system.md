# brix group 7a: Admin, System part 1 (Dashboard, Status, Aktivität) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `Dashboard`, `admin/status/Index` and `admin/activity/Index` on brix from the approved mockups, with the owner answer W4 and the approved proposals V92–V102. The shared activity parts move with them: the timeline and the detail dialog that the Registry, Paket and Docker-Tag pages also use.

**Architecture:**
- **Backend first, two tasks with Pest.**
  - Dashboard: `failedJobs` becomes `null` outside "super-admin, all organizations" (W4). Additive props: `stats.byType` (V93), `scope` (V92), `id` and exact times on the list rows.
  - Activity: `logNames` gains `oci` and `retention` (V98). New `scope` prop names the subject or person (V99). On this page only, `subject_url` and `causer_id` per entry (V101).
- **Then one task for the tested `.ts` modules:** activity presentation (labels, plurals, change rows, timeline mapping), status grouping, dashboard copy and maths.
- **Then the parts and the pages:**
  - the shared `ActivityTimeline` on brix `Timeline`;
  - the detail dialog on brix `Dialog` with a small kontorfix `ActivityChangeTable` and the brix `JsonViewer`;
  - the Aktivität page;
  - the Status page;
  - the Dashboard;
  - a whole-group check.

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- page: PageHeader, Card, Badge, Callout, EmptyState, StatusDot, RelativeTime, Button;
- data: StatTile, SegmentedBar, Timeline, Pagination, JsonViewer, Dialog, Disclosure;
- controls: SegmentedChoice, SelectField.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 7, "Per-page process", "Custom parts").
**Inventory:** `.superpowers/sdd/group-7-admin-system/inventory.md`. §8 is the contract checklist (items 1, 2, 6, 7, 8, 9, 10 bind here), §0.1 the routes, §0.8 the shared parts, §9 the proposals.
**Approved mockups:** `.superpowers/brainstorm/11801-1797572701/content/admin-7a1.html` (Dashboard, Status) and `admin-7a2.html` (Aktivität). Screens are named below by their mockup caption.
**Decisions:** `.superpowers/sdd/group-7-admin-system/decisions.md`: W1–W4, and the section "7a mockups approved" with V92–V102. Group 7b (System, E-Mail, Speicher) is a separate plan.
**Pattern code (already on brix):**
- `components/kontorfix/ShellToasts.vue` + `lib/shellToasts.ts` (console toasts);
- `lib/dates.ts` (`formatDateTime`);
- `pages/admin/webhooks/partials/AuditTab.vue` (brix `JsonViewer` with `:initially-collapsed="3"`);
- `pages/admin/packages/Index.vue` (brix `Pagination` on an Inertia paginator);
- `composables/useOperatorChannel.ts` (live events, gate `auth.can.super`).

Paths are relative to the repo root for PHP and to `resources/js/` for the frontend.

## Global Constraints

- **Contract.**
  - Inertia names, routes and verbs of inventory §0.1 stay. Props of §4–§6 stay, with one change made on purpose: `stats.failedJobs` is `int|null` (W4). Every other prop change only adds.
  - Query-string contract of the activity page (§5, §8 item 7) is unchanged: `log`, `sort`, `direction`, `per_page`, `subject_type`, `subject_id`, `causer`, `page`. Server whitelists stay. One change by decision: "Filter zurücksetzen" also removes `log` (V99).
  - Shared timeline keeps its props `activities`, `showSubject`, `compact`, `chronological` and its behaviour in the three other hosts (`admin/groups/Show.vue`, `admin/packages/Show.vue`, `admin/packages/DockerTags.vue`). Those hosts are not edited.
  - `ActivityPresenter::present()` called without the new argument returns exactly what it returns today. `recentFor()` feeds pages that org admins see, so it never carries links.
  - `useOperatorChannel` subscription stays gated by `auth.can.super`, channel `operator`, events `.package.synced` / `.package.sync_failed`.
  - A changed test says why in its commit body.
- **Copy.**
  - Template-only strings of a rebuilt page move unchanged into that page's module (§8 item 9), unless a V-decision or the mockup changes them.
  - New copy is the mockup's, verbatim. Where the mockup shows no text for a state, the plan's sentence is marked "plan copy" and named in the task report.
  - German, formal register.
  - Page titles stay: „Dashboard“, „Status“, „Aktivitätsprotokoll“ (h1) / „Aktivität“ (title, crumb).
- **Colours.**
  - In a rebuilt file, theme roles only. None of these: raw palette (`emerald-*`, `red-*`), hex (`#6CBF8B`), `copper`/`verdigris`/`ink`, `border-sidebar-border/…`, `bg-muted/…`, `bg-destructive/…`, `divide-*/…`, `text-chart-*`, `font-extrabold` hand styling, shadcn `@/components/ui/*`, native `<details>` or hand-rolled buttons where brix has one.
  - Tones:
    - event: `created` success, `updated` info, `deleted` and `retention_applied` danger, `storage_swept` and unmapped neutral;
    - status: ok success „In Ordnung“, not ok danger „Problem“;
    - sync: synced success, syncing info, pending neutral, failed danger.
- **lib modules.**
  - `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`.
  - Icons from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`. brix words (Timeline „Heute“/„Gestern“, Pagination, JsonViewer, Dialog close) come from the German catalogue the app already provides (`createUiLanguage('de')`).
- **Wrapping.**
  - Long text (status detail, package error line in the list's title attribute, change values, subject labels) uses `[overflow-wrap:break-word]` with `min-w-0` on flex items. Never `break-all` or `anywhere`.
  - The failed-package error line stays one line with the full text in `title` (mockup).
- **brix gaps.**
  - No `node_modules` patches. A gap becomes a small kontorfix part plus a note in the task report.
  - Known gap: `ChangeDiff` has no visible „Vorher“/„Nachher“ captions, which V101 requires on phones. So the dialog uses the kontorfix `ActivityChangeTable` (Task 5).
- **Not in scope:**
  - System, E-Mail, Speicher and the test-route throttles (7b);
  - lazy-loading the status checks (inventory §9 item 2, last clause);
  - a Horizon link anywhere but the failing queue row;
  - links in `recentFor()` timelines.
- **Gates,** in order:
  1. after creating files: `ddev mutagen sync`;
  2. per touched module: `ddev exec npx vitest run <path> </dev/null`; the whole suite in Task 9;
  3. `ddev exec npm run types`, then `lint:check`, `check:props`, `build`;
  4. when PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse --no-progress --memory-limit=1G`, and the touched Pest files via `ddev exec php artisan test --filter='…' </dev/null`. Always quote the filter, because `|` breaks the shell otherwise.
  - Pest runs serially, never `--parallel`.
- **Commits.**
  - Conventional Commits, one per task, on branch `feat/brix-admin-system-a` cut from `main`.
  - Subject lower case after the type.
  - Body lines at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **Nobody sees a jobs figure that isn't theirs.** An org admin and a super-admin scoped to one customer get `failedJobs: null` and no jobs tile, so no link that ends in 403. A super-admin on "Alle Organisationen" gets the number, `0` included. Owners: Task 1 (Pest), Task 8 (vitest `showJobsTile`).
2. **No activity entry disappears.** Entries without `created_at_exact` stay in the list; brix draws them in a list without a heading. Burst folding still only happens in chronological order, and a burst is never built across entries without a time. Owners: Task 3 (vitest `toTimelineItems`), Task 4.
3. **A link never leads into a 403 or 404.** No `subject_url` for:
   - a deleted subject;
   - a robot (its edit page answers 404);
   - a type without a page;
   - every `recentFor()` caller.
   The person link only exists when `causer_id` is set. Owners: Task 2 (Pest), Task 3 (vitest).
4. **Every grouped child opens its detail, by keyboard too.** Each child row of an open group and each single row is a focusable button that opens the dialog. In compact hosts, grouping and the „{n} Änderungen um HH:MM“ headline are unchanged. Owners: Task 4 (component vitest), Task 9 (walk).
5. **A burst of live events doesn't flood the server.** Twenty `.package.synced` events in two seconds cause one reload of `stats`, `recent`, `failedPackages` per 1000 ms window. Leaving the page clears the timer. Owners: Task 3 (vitest `createDebouncedReload` with fake timers), Task 8.

---

### Task 1: Dashboard backend (W4, V92, V93)

**Files:**
- Modify: `app/Http/Controllers/DashboardController.php`
- Test: `tests/Feature/DashboardStatsTest.php`, `tests/Feature/Admin/ScopeFilteringTest.php`

**Interfaces (Produces):**
- **`stats.failedJobs`:** `int|null`. The `count(failed_jobs)` (table missing → 0) only when `OrgScope::spansAllOrganizations()`, else `null`. Rewrite the comment so it says "null = not this viewer's to see".
- **`stats.byType`:** `array<string,int>` with the `PackageType` values as keys, in enum case order, only types with count > 0. Empty scope → `[]`, which JSON-encodes as `[]`, so the frontend type is `Record<string, number> | []`. `composer` and `npm` stay.
- **`scope`:** `{ all: bool, count: int, names: list<string> }`.
  - `all` = `spansAllOrganizations()`.
  - When `all`: `count` = `Organization::count()`, `names` = `[]`.
  - Otherwise: `names` = names of `scopedOrgIds()` ordered by name; `count` = how many there are.
- **`recent[]` and `failedPackages[]`:** each gains `synced_at_exact` (`?string`, `toIso8601String()`). `recent[]` also gains `id`.

- [ ] Pest, failing first (`DashboardStatsTest`):
  - „hides the failed-jobs figure from an org admin“: an org admin, one row in `failed_jobs` → `stats.failedJobs` is `null`.
  - „hides it from a super-admin scoped to one customer“: super-admin, session scope set to one org → `null`.
  - „shows it to a super-admin on all organizations, zero included“: no failed jobs → `0`; one inserted → `1`.
  - „lists every package type with packages“: 2 composer, 1 docker, 0 npm → `byType` is `['composer' => 2, 'docker' => 1]` with keys in that order.
  - „names the scope“: super all → `scope.all` true and `count` = number of orgs. Org admin of „Kadenz GmbH“ → `all` false and `names` `['Kadenz GmbH']`.
  - „gives recent rows an id and exact time“: one synced package → `recent.0.id` equals it, `synced_at_exact` is ISO-8601.
  - Adjust any existing assertion that expected `failedJobs: 0` for a scoped viewer. The commit body says W4 is why.
- [ ] Implement. Run Pint, PHPStan, Pest `--filter='Dashboard|ScopeFiltering|OperatorBoundary'`.
- [ ] Commit `feat(dashboard): withhold the jobs figure outside the instance view and name the scope`.

### Task 2: Activity backend (V98, V99, V101)

**Files:**
- Modify: `app/Http/Controllers/Admin/ActivityController.php`, `app/Support/ActivityPresenter.php`
- Create: `tests/Feature/Admin/ActivityScopeAndLinksTest.php`
- Test: `tests/Feature/Admin/ActivityLogTest.php`

**Interfaces (Produces):**
- **`ActivityController::LOG_NAMES`:** `['organization', 'registry', 'package', 'user', 'oci', 'retention']` (private const), passed as `logNames`.
- **`scope` prop:** `{ subject: { type: string, label: string|null } | null, causer: { id: string, name: string|null } | null }`.
  - `subject` is set when `subject_type` is a non-empty string. `type` is its `class_basename` after `qualify()`.
  - `label` is the subject model's `name` (else its key), looked up only when `subject_id` is a UUID and the qualified class exists and is an Eloquent model; otherwise `null`.
  - `causer` is set when `causer` is a UUID. `name` = `User::find()?->name`.
  - Never throws for an unknown class or malformed id.
- **`ActivityPresenter::present(Activity $a, bool $withLinks = false): array`:**
  - With `$withLinks`, adds `causer_id` (`?string`) and `subject_url` (`?string`). `recentFor()` keeps calling it without links.
  - `subject_url` only when the subject still loads:
    - `Organization` → `admin.organizations.show`;
    - `Group` → `admin.groups.show`;
    - `Package` → `admin.packages.show`;
    - `User` → `admin.users.edit`, only when `! isRobot()`;
    - anything else → `null`.
  - The controller's `->through()` passes `true`.

- [ ] Pest, failing first (`ActivityScopeAndLinksTest`):
  - „offers every written log name“: for each model using `LogsActivity` (`Organization`, `Group`, `Domain`, `Package`, `User`), `(new $class)->getActivitylogOptions()->logName` is in `logNames`. `logNames` also contains `oci` and `retention`, and it has no duplicates.
  - „names the subject of a scoped view“: `?subject_type=Organization&subject_id={org}` → `scope.subject` = `{type: 'Organization', label: org name}`.
  - „names the person of a scoped view“: `?causer={user}` → `scope.causer.name`.
  - „survives an unknown type and a malformed id“: `?subject_type=Nope&subject_id=x` → 200, `scope.subject.label` null; `?causer=x` → `scope.causer` null.
  - „links an existing subject and its causer“: an org update by a user → the first entry has `subject_url` ending in `/admin/organizations/{id}`, `causer_id` = the user id.
  - „does not link a deleted subject or a robot“: log on a user, then delete it → `subject_url` null. Log on a robot → null.
  - „keeps links off the per-subject timelines“: `ActivityPresenter::recentFor($org)[0]` has no `subject_url` key.
- [ ] Implement. Run Pint, PHPStan, Pest `--filter='Activity|ListingSort|OperatorBoundary'`.
- [ ] Commit `feat(activity): filter every logged area and name what a view is scoped to`.

### Task 3: Tested modules for the three pages

**Files:**
- Create: `lib/activityPresentation.ts` + `.test.ts`, `pages/admin/status/status.ts` + `.test.ts`, `pages/dashboard.ts` + `.test.ts`, `lib/debouncedReload.ts` + `.test.ts`
- Modify: `lib/activityEvents.ts` + `activityEvents.test.ts`, `lib/activityGroups.ts` (types only, if needed)

**Interfaces (Produces):**
- **`activityEvents.ts`:**
  - `eventTone(event): StateTone` per Global Constraints;
  - `eventClass` and `EVENT_CLASSES` / `DEFAULT_EVENT_CLASS` are removed (the old timeline is the only user);
  - `eventLabel` and `extraDescription` unchanged;
  - adjust the test: why = colours move to brix tones.
- **`ActivityEntry`** (in `activityGroups.ts`) gains optional `subject_url?: string | null`, `causer_id?: string | null`.
- **`activityPresentation.ts`:**
  - `LOG_LABELS: Record<string,string>`: organization „Kunden“, registry „Registries und Domains“, package „Pakete“, user „Nutzer“, oci „Speicherbereinigung“, retention „Retention“.
  - `logOptions(names: string[])`: `{ value, label }[]` with „Alle Bereiche“ first as value `''` (what `useActivityQuery.setLog` already treats as "no filter"); an unmapped name keeps its raw text.
  - `SUBJECT_LABELS` (singular): Organization „Kunde“, Group „Registry“, Package „Paket“, User „Nutzer“, Domain „Domain“, Upstream „Upstream“, Webhook „Webhook“.
  - `SUBJECT_PLURALS`: „Kunden“, „Registries“, „Pakete“, „Nutzer“, „Domains“, „Upstreams“, „Webhooks“; unknown → „Einträge“ (V102).
  - `subjectText(type, label)` → `${SUBJECT_LABELS[type] ?? type} · ${label}` (label optional).
  - `burstHeadline(burst, compact)`: moved from `ActivityTimeline.vue`. Same words, but uses `SUBJECT_PLURALS` with the „Einträge“ fallback.
  - `scopeNotice(scope): string | null`:
    - subject with label → `Gefiltert auf ${SUBJECT_LABELS[type] ?? 'Eintrag'} ${label}`;
    - subject without label → `Gefiltert auf ${SUBJECT_PLURALS[type] ?? 'Einträge'}` (plan copy);
    - causer → `Gefiltert auf Nutzer ${name ?? 'Unbekannt'}` (plan copy for null);
    - subject and causer → both parts joined with „ und “ after the first „Gefiltert auf“;
    - neither → null.
  - `ACTIVITY_COPY`: title „Aktivitätsprotokoll“; lead „Wer hat was geändert — über Organisationen, Registries, Pakete und Nutzer.“; „Neueste zuerst“, „Älteste zuerst“, „Filter zurücksetzen“, „Noch keine Aktivität.“; filtered-empty title „Keine Einträge für diesen Filter.“ and `filteredEmptyText(scope, logLabel)` → plan copy, e.g. „Lena Vogt hat im Bereich „Retention“ nichts geändert.“ when causer and log, else „Für diese Auswahl gibt es keine Einträge.“; `entryCount(total)` „{n} Einträge“ / „1 Eintrag“; `rangeLabel(from,to,total)` `${from}–${to} von ${total}`; `pageLabel(cur,last)` `Seite ${cur} von ${last}`; `perPageLabel(n)` `${n} pro Seite`; dialog „Keine geänderten Felder aufgezeichnet.“, „Neu gesetzt“, „Strukturierter Wert — siehe Rohdaten“, „Rohdaten anzeigen“, „Feld“, „Vorher“, „Nachher“, „leer“, „null“, „Schließen“; `byLine(causer)` `von ${causer ?? 'System'}`.
  - `formatChangeValue(v: unknown): { kind: 'text' | 'empty' | 'null' | 'structured'; text: string }`:
    - `true`/`false` → „Ja“/„Nein“;
    - an ISO-8601 date-time string → `formatDateTime(v)`;
    - `''` → empty „leer“;
    - `null` → „null“;
    - object or array → structured;
    - numbers and other strings → `String(v)`.
  - `changeRows(changes): { field: string; before: ChangeCell; after: ChangeCell }[] | 'deleted' | 'none'`:
    - `ChangeCell = ReturnType<typeof formatChangeValue> | { kind: 'new'; text: 'Neu gesetzt' }`;
    - no `attributes` → `'deleted'`; empty `attributes` → `'none'`;
    - otherwise one row per attribute key in order;
    - a key absent from `old` → before `new`.
  - `isoLocal(exact: string | null | undefined): string | undefined`: `'Y-m-d H:i:s'` → `'Y-m-dTH:i:s'` (browser-local wall clock, as `timeOfDay` reads it today); null or undefined → undefined. Exported; Task 5 uses it.
  - `toTimelineItems(rows: ActivityRow[], opts: { showSubject: boolean; compact: boolean }): TimelineItem[]`:
    - single entry → `{ id, at: isoLocal(created_at_exact), actor: undefined, text, tone: eventTone(event) }`. `isoLocal` turns `'Y-m-d H:i:s'` into `'Y-m-dTH:i:s'`; null stays undefined.
    - burst → `{ id: 'burst-' + first.id, text: burstHeadline, children: entries mapped the same way }`, with `at` left to brix.
    - The entry itself travels for the slots (use a `Map<id, ActivityEntry>` returned alongside, or a `meta` lookup the component keeps).
    - Signature returns `{ items: TimelineItem[]; entries: Map<string | number, ActivityEntry> }`.
- **`status.ts`:**
  - `Check = { key: string; label: string; ok: boolean; detail: string }`.
  - `groupChecks(checks)` → `{ problems: Check[]; fine: Check[] }`, keeping server order inside each.
  - `summaryLine(checks, checkedAt: Date)`:
    - with problems → `Geprüft um HH:MM · ${p} Probleme, ${f} in Ordnung` („1 Problem“ singular);
    - without → `Geprüft um HH:MM · Alles in Ordnung · ${n} Prüfungen`;
    - empty → `Geprüft um HH:MM · Keine Prüfungen` (plan copy).
  - `STATUS_COPY`: title „Status“, lead „Betriebsstatus der Registry und angebundener Dienste.“, „Aktualisieren“, „Prüft …“, „Probleme“, „In Ordnung“, „Problem“, `slowHint` „wird neu geprüft, das kann bei vielen Upstreams einige Sekunden dauern“, `queueLink` „Fehlgeschlagene Jobs ansehen“.
  - `checkLink(check)` → `{ href: '/horizon/failed', text }` only for `key === 'queue' && !ok`, else null.
- **`dashboard.ts`:**
  - `DASHBOARD_COPY`: „Dashboard“, tiles „Pakete“, „Registries“, „Tokens“, „Fehlgeschlagene Jobs“, „Zur Statusseite“, „Problem“; „Fehlgeschlagene Pakete“, „Keine fehlgeschlagenen Pakete.“, „Sync-Status“, „Synchronisiert“, „Läuft“, „Ausstehend“, „Fehlgeschlagen“, „Zuletzt synchronisiert“, „Noch keine synchronisierten Pakete.“, „Erstes Paket anlegen“, empty lead „Sobald ein Paket synchronisiert ist, steht es hier, und die Leiste „Sync-Status“ erscheint.“, live `synced(name)` `Aktivität: ${name} synchronisiert` and `failed(name)` `Aktivität: ${name}: Sync fehlgeschlagen`.
  - `scopeLine(scope)`:
    - all → `Alle Organisationen · ${count} Kunden` („1 Kunde“);
    - one name → that name;
    - several → `${count} Kunden`.
  - `typeBreakdown(byType)`:
    - `286 composer · 74 npm · 38 docker · 14 python` in the order given;
    - empty → „Noch keine“.
  - `subCount(n, singular, plural)` for „9 Domains“ / „1 Domain“, „4 Upstreams“ / „1 Upstream“.
  - `failedHeader(shown, total)` → `${shown} von ${total}` when `total > shown`, else `${total}`; `allFailedLink(total)` `Alle ${total} ansehen`.
  - `showJobsTile(failedJobs: number | null)` → `failedJobs !== null`.
  - `syncSegments(sync)` → `BarSegment[]` with ids `synced|syncing|pending|failed`, the four labels and values, in that order.
  - `syncSummary(versions, packages)` `${versions} Versionen über ${packages} Pakete`, numbers formatted `de-DE`.
- **`debouncedReload.ts`:** `createDebouncedReload(run: () => void, ms = 1000): { trigger(): void; cancel(): void }`. A trailing call: one `run` per quiet window.

- [ ] Vitest, failing first, with the exact strings above:
  - `scopeNotice` in each of its five cases;
  - `formatChangeValue` for `true`, `false`, `''`, `null`, `{a:1}`, `[1]`, `'2026-12-18T09:39:12+00:00'`, `'Kadenz'`, `3`;
  - `changeRows` for deleted, none, a new key, a structured value;
  - `toTimelineItems`:
    - an undated entry keeps `at` undefined and stays in `items`;
    - a burst becomes one item with `children.length` 3;
    - `'2026-12-18 09:39:12'` becomes `'2026-12-18T09:39:12'`;
  - `burstHeadline` „4 Upstreams erstellt“ and the unknown type „3 Einträge erstellt“;
  - `logOptions` order and labels;
  - `groupChecks` order;
  - `summaryLine`, singular and plural;
  - `checkLink`;
  - `scopeLine` with 1 and 6 orgs and one name;
  - `typeBreakdown`; `failedHeader(6, 14)` and `(3, 3)`; `showJobsTile(null|0|3)`; `syncSegments`;
  - `createDebouncedReload` with fake timers: 20 triggers within 900 ms → 0 runs, then 1 run after 1000 ms quiet; `cancel` stops a pending run.
- [ ] Implement. Run vitest for the five files, `npm run types`, `lint:check`.
- [ ] Commit `feat(admin): copy and logic modules for dashboard, status and activity`.

### Task 4: Shared timeline on brix (V102, Review Focus 2 and 4)

**Files:**
- Modify: `components/kontorfix/ActivityTimeline.vue`
- Create: `components/kontorfix/activityTimeline.ts` + `.test.ts`. The repo has no component-test tooling (no `@vue/test-utils`), so the decisions the template makes live in this module and the click paths are walked in Task 9.

**Interfaces:**
- **Consumes:** `groupBursts`, `ActivityEntry` (`activityGroups.ts`); `toTimelineItems`, `subjectText`, `byLine` (Task 3); `eventLabel`, `eventTone`, `extraDescription` (`activityEvents.ts`).
- **Produces:**
  - Same props as today. A new optional `emptyText?: string`, default „Noch keine Aktivität.“, which Task 6 uses for the filtered-empty state.
  - Renders brix `Timeline`:
    - `:items` from `toTimelineItems(groupBursts(activities, chronological), …)`;
    - `density="compact"` and `:group-by-day="false"` when `compact`;
    - `day-heading-as="h2"` on the activity page (`showSubject`), else the default.
  - `#action` slot: a full-width brix `Button variant="ghost"` (or a plain `button` styled with theme roles if Button cannot take the row layout; note which in the report). It shows:
    - the event `Badge` (`eventTone`, `eventLabel`);
    - `extraDescription`;
    - with `showSubject`: `subjectText`;
    - `byLine` at the end, muted.
    - Clicking it opens `ActivityDetailDialog` for that entry.
  - Group items show their `text` (the burst headline) plus the outcome in muted text. Children use the same slot, so each child opens its own detail.
  - `#empty`: `emptyText`.
  - Owns `selected` / `open` as today.

- **`activityTimeline.ts`:** `timelineProps(opts: { compact: boolean; showSubject: boolean }) → { density: 'comfortable' | 'compact'; groupByDay: boolean; dayHeadingAs: 'h2' | 'h3' }` and `entryLine(entry, showSubject) → { label: string; tone: StateTone; extra: string | null; subject: string | null; by: string }`.
- [ ] Vitest, failing first:
  - `toTimelineItems(groupBursts(…))` with three consecutive same-minute entries gives one group with three children, and each child id resolves in the returned `entries` map;
  - an undated entry is kept;
  - `timelineProps({ compact: true, … })` gives compact with no day grouping;
  - `entryLine` for `retention_applied` gives danger, and for no causer gives „von System“.
- [ ] Rebuild. Run the gates. Then open `admin/groups/Show` „Aktivität“, `admin/packages/Show` and `DockerTags` once in the browser, and name the three hosts in the report.
- [ ] Commit `feat(activity): draw the shared timeline with brix`.

### Task 5: Detail dialog (V101)

**Files:**
- Modify: `components/kontorfix/ActivityDetailDialog.vue`
- Create: `components/kontorfix/ActivityChangeTable.vue`
- Delete: `components/kontorfix/JsonViewer.vue` (only host was this dialog; `webhooks/AuditTab.vue` already uses brix)

**Interfaces:**
- **Consumes:** `changeRows`, `ACTIVITY_COPY`, `subjectText`, `byLine` (Task 3); `formatDateTime` (`lib/dates.ts`); `subject_url`, `causer_id` (Task 2).
- **`ActivityDetailDialog.vue`:** brix `Dialog`.
  - Title: `eventLabel`.
  - Meta line:
    - `subjectText` as an Inertia `Link` when `subject_url`, else text;
    - „ · von “ + the causer as a `Link` to `route('admin.activity.index', { causer: causer_id })` when `causer_id`, else „System“ or the name as text;
    - then „ · “ and `formatDateTime(isoLocal(created_at_exact), { seconds: true })` when present.
  - Body by `changeRows`:
    - `'deleted'` → a muted box with `description`;
    - `'none'` → „Keine geänderten Felder aufgezeichnet.“;
    - rows → `ActivityChangeTable`.
  - Then a brix `Disclosure` „Rohdaten anzeigen“ holding brix `JsonViewer :value="entry.changes" :label="…" :initially-collapsed="3"`, only when `changes` is non-empty.
  - Footer „Schließen“.
- **`ActivityChangeTable.vue`** (props `rows`):
  - From `sm` up: a three-column grid with header „Feld“ / „Vorher“ / „Nachher“. The field is in mono muted; before is muted with strike-through only for `kind: 'text'`; after is in the normal colour; `new`/`structured`/`empty`/`null` are italic muted.
  - Below `sm`: per row the field, then two lines each led by a visible caption „Vorher“ / „Nachher“.
  - Every value cell has `[overflow-wrap:break-word] min-w-0`.
  - Rendered as a `dl` per row, or a table with `scope` headers. Either way, a screen reader hears the caption for every value.

- [ ] The table's logic is `changeRows` (Task 3, tested). Add one vitest that a row of `{ is_operator: true }` vs `old { is_operator: false }` yields before „Nein“ and after „Ja“. Check the captions on a phone width in Task 9.
- [ ] Rebuild. Run the gates.
- [ ] Commit `feat(activity): readable detail dialog with links and raw data viewer`.

### Task 6: Aktivität page (V98, V99, V100)

**Files:**
- Modify: `pages/admin/activity/Index.vue`, `composables/useActivityQuery.ts` + `.test.ts` (reset now also removes `log`)

**Interfaces:**
- **Consumes:** `scope`, `logNames` (Task 2); `logOptions`, `scopeNotice`, `ACTIVITY_COPY`, `filteredEmptyText` (Task 3); `ActivityTimeline` `emptyText` (Task 4).
- **`useActivityQuery`:**
  - `clearScope` also removes `log` (and sets `logFilter` to `''`); the test is adjusted (why: V99);
  - new `setDirection(value: 'asc' | 'desc'): void` writes `sort: ACTIVITY_SORT_COLUMN` and `direction` like `toggleDirection`, which stays for compatibility;
  - all other functions are unchanged.
- **Page:**
  - `PageHeader` with h1 and lead.
  - A `FilterBar` row:
    - `SelectField` „Bereich“ from `logOptions`;
    - `SegmentedChoice` „Neueste zuerst“ / „Älteste zuerst“, bound to the applied `filters.direction`, calling `setDirection`. The `aria-label` keeps the existing direction-toggle wording;
    - result count `entryCount(activities.total)`.
  - The scope notice is a brix `Callout tone="info"` with `scopeNotice(scope)` and a „Filter zurücksetzen“ button. It shows when `scopeNotice` is not null, which now includes `subject_type` alone.
  - Then `ActivityTimeline` with `show-subject`, `chronological`, and `empty-text`:
    - when any of `log`/`subject_type`/`subject_id`/`causer` is set → the brix `EmptyState` content: title „Keine Einträge für diesen Filter.“, text `filteredEmptyText`, action „Filter zurücksetzen“, given through the timeline's `#empty` passthrough or the page drawing `EmptyState` itself when `activities.data` is empty (pick one, note it);
    - else „Noch keine Aktivität.“.
  - brix `Pagination` from the paginator:
    - `current_page`, `last_page`, `total`, `per_page`;
    - `page-size-switch` with `pageSizes`;
    - `:range-label="rangeLabel"`, `:page-label="pageLabel"`;
    - `@update:page` → `router.get` with `page`, and `@update:perPage` → the existing `setPerPage`, both with `preserveState`, `preserveScroll`, `replace: true`.
  - No `v-html` anywhere.
- [ ] Vitest: `clearScope` removes the four keys and keeps `sort`, `direction`, `per_page`; `setDirection('asc')` writes `sort=created_at&direction=asc`. Fail, implement, pass.
- [ ] Rebuild. Run the gates and Pest `--filter='Activity|ListingSort'`.
- [ ] Commit `feat(activity): rebuild the activity log on brix with named scope and german paging`.

### Task 7: Status page (V96, V97)

**Files:**
- Modify: `pages/admin/status/Index.vue`

**Interfaces:**
- **Consumes:** `groupChecks`, `summaryLine`, `checkLink`, `STATUS_COPY` (Task 3).
- **Page:**
  - `PageHeader`, title and lead, action brix `Button variant="outline"` with the `RefreshCw` icon:
    - `:loading="busy"` and disabled while busy, label „Prüft …“ while busy;
    - `router.reload({ only: ['checks'], onStart, onFinish })`.
  - `checkedAt` is a ref set to `new Date()` at mount and on every finished reload.
  - Under the header the muted `summaryLine`, plus `slowHint` while busy.
  - One `Card`. While busy, the old list stays visible at reduced opacity with `aria-busy="true"`.
  - Groups: an uppercase muted subheading „Probleme“ (only when there are any), then „In Ordnung“.
  - Each row:
    - a decorative `StatusDot`;
    - the label in medium weight;
    - a `Badge` „Problem“ (danger) or „In Ordnung“ (success);
    - the detail on its own line, wrapping (`[overflow-wrap:break-word]`), foreground colour in problem rows and muted otherwise;
    - a problem row has the danger wash background from the theme role;
    - the `checkLink` link after the detail when present.
- [ ] Rebuild. Run the gates and Pest `--filter='Status'`.
- [ ] Commit `feat(status): readable checks with problems first and refresh feedback`.

### Task 8: Dashboard page (W4, V92–V95, live reload)

**Files:**
- Modify: `pages/Dashboard.vue`

**Interfaces:**
- **Consumes:** props of Task 1; `dashboard.ts`, `createDebouncedReload` (Task 3); `useOperatorChannel`; brix `toast` (as `lib/shellToasts.ts` uses it).
- **Page:**
  - `PageHeader` h1 „Dashboard“ with the muted `scopeLine(scope)` below.
  - Tiles: brix `StatTile` with `to` (paths as today: `/admin/packages`, `/admin/groups`, `/admin/tokens`):
    - Pakete: detail `typeBreakdown`;
    - Registries: detail `subCount(domains)`;
    - Tokens: detail `subCount(upstreams)`.
    - With `showJobsTile` there is a fourth tile „Fehlgeschlagene Jobs“ to `/admin/status`, detail „Zur Statusseite“. When `> 0` it has `state { label: 'Problem', tone: 'danger' }` and `value-tone`. The grid has 4 columns with the jobs tile and 3 without.
  - Fehlgeschlagene Pakete: a `Card`; with entries it has the danger border and wash.
    - Head: a `StatusDot` decorative, h2, a `Badge` `failedHeader(failedPackages.length, stats.sync.failed)`, and a link `allFailedLink` to `/admin/packages?status=failed`.
    - Rows link to `/admin/packages/{id}`: a decorative dot, mono name, the type with `TypeBadge`, a `RelativeTime`-style time with the exact time as `title` (`synced_at_exact`), and the error one line, truncated with `title`.
    - Empty: the success dot and „Keine fehlgeschlagenen Pakete.“.
  - Two columns from `lg`:
    - „Sync-Status“ `Card` with `syncSummary` and brix `SegmentedBar` (`:segments="syncSegments"`, legend on, hidden when the total is 0);
    - „Zuletzt synchronisiert“ list keyed by `id`, with a status dot (tone by sync status), mono name, type, and the time with `title`. Empty: brix `EmptyState` with the copy above and the action „Erstes Paket anlegen“ → `/admin/packages`.
    - When there are no recent rows, the two cards collapse into the one `EmptyState`, as in the mockup „neue Instanz“.
  - The secondary metric strip is gone (W4).
  - Live (super only, as today):
    - `onSynced` → `toast.success(synced(name))`; `onFailed` → `toast.error(failed(name))`;
    - both `trigger()` a `createDebouncedReload(() => router.reload({ only: ['stats', 'recent', 'failedPackages'] }))`;
    - `onBeforeUnmount` → `cancel()`;
    - the old fixed banner and its timer go.
- [ ] Rebuild. Run the gates and Pest `--filter='Dashboard|OperatorChannel|ScopeFiltering'`.
- [ ] Commit `feat(dashboard): rebuild on brix with honest counts and live refresh`.

### Task 9: Whole-group check

**Files:** none new. Fixes go into the file they belong to, each with its own commit.

- [ ] Run `grep -rnE "@/components/ui/|InputError|v-html|copper|verdigris|emerald-|red-[0-9]|#6CBF8B|sidebar-border/|bg-muted/|bg-destructive/|text-chart-|break-all|<details" resources/js/pages/Dashboard.vue resources/js/pages/admin/{status,activity} resources/js/components/kontorfix/Activity*.vue`. Expected: no hits.
- [ ] Run `grep -rn "kontorfix/JsonViewer\|eventClass" resources/js`. Expected: no hits.
- [ ] Full gates:
  - `ddev exec npx vitest run </dev/null`;
  - `npm run types`, `lint:check`, `check:props`, `build`;
  - Pint; PHPStan;
  - `ddev exec php artisan test --filter='Dashboard|Status|Activity|ListingSort|ScopeFiltering|OperatorBoundary|OperatorChannel' </dev/null`.
  - All green.
- [ ] Browser walk with the 127.0.0.1 seed workaround (see the 6b ledger), in light, dark and phone width:
  - Dashboard as super on "all", as super scoped to one customer, and empty;
  - Status, refresh included;
  - Aktivität: filter by area, direction, paging, scope from the „Aktivität ansehen“ links on a customer, a registry and a user, a grouped row opened, the detail dialog on desktop and phone;
  - the compact timelines on a registry, a package and the Docker tags;
  - the owed checks from 6b: the critical badge dot in light and dark, the locked-delete tooltip counts on the Kunden list, and „Einladung erneut senden“ on a user's edit page.
  - Walk the five Review Focus paths once.
  - Clean up the seed data and restore `.env`.
- [ ] Report: plan-copy sentences used, brix gaps (ChangeDiff captions; anything found in Tasks 4/8), the hosts touched of each shared part, and any test whose assertion changed, with its reason.
