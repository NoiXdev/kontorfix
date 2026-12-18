# brix group 7b: Admin, System part 2 (Allgemein, E-Mail, Speicher) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `admin/system/Index`, `admin/mail/Index` and `admin/storage/Index` on brix from the approved mockups, with the owner answers W2 and W3 and the approved proposals V103–V113.

**Architecture:**
- **Backend first, one task with Pest.** It adds throttles on the two test routes (V111), a `delivers` prop on the mail page (V108) and the renamed storage flash (V112).
- **Then one shared probe module** with vitest. It turns a test answer into a result and drops a result once the values it tested change (V110). Mail and storage both use it.
- **Then one task per page.** Each task brings its own tested `.ts` module (copy, form mapping, change and risk detection) and the page on brix `SettingsCard`/`SettingsRow`/`SaveBar`. The pattern is group 6's `organizations/partials/SettingsTab.vue`: one `<form>`, cards inside it, one `SaveBar` at the end.
- **Then a whole-group check.**

**Tech Stack:** Laravel 13, Inertia v3, Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` ^1.3, Pest, Vitest. brix parts used:
- page: PageHeader, Card, Badge, Callout, Button;
- form: SettingsCard, SettingsRow, SaveBar, Input, Switch, Checkbox, SelectField, SegmentedChoice;
- dialogs: Dialog, ConfirmDialog.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (group 7, "Per-page process").

**Inventory:** `.superpowers/sdd/group-7-admin-system/inventory.md`:
- §1–§3 are the three pages;
- §0.5 and §0.6 cover confirmations and secrets;
- in §8, items 1, 3, 4, 5 and 9 bind here.

**Approved mockups:** `.superpowers/brainstorm/11801-1797572701/content/admin-7b1.html` (Allgemein) and `admin-7b2.html` (E-Mail, Speicher).

**Decisions:** `.superpowers/sdd/group-7-admin-system/decisions.md`: W2, W3, and the section "7b mockups approved" with V103–V113.

**Pattern code:**
- `pages/admin/organizations/partials/SettingsTab.vue` + `organizations.ts` (form + SaveBar state, `SETTINGS_INVALID`);
- `pages/admin/organizations/partials/SlugChangeDialog.vue` (brix `Dialog` with a body and two buttons);
- `pages/admin/organizations/partials/RegistryTypesField.vue` and `composables/useRegistryTypes.ts` (type labels);
- `composables/previewTransport.ts` (`postJson` → `ok | invalid | throttled | failed`).

Paths are relative to the repo root for PHP and to `resources/js/` for the frontend.

## Global Constraints

- **Contract.**
  - Inertia names, routes, verbs and the props of inventory §1–§3 stay. Only one prop is added: `delivers` on `admin/mail/Index`.
  - Form fields and their server names stay. Each save sends every field of its form, as today.
  - Flash strings stay, with one exception (V112): storage says „Speicher-Einstellungen gespeichert.“
  - A changed test says why in its commit body.
- **System form** (§8 item 3):
  - `retention_policy_id` is sent as `null` for „Keine Vorgabe — alles behalten“.
  - `oci_blob_grace_hours` is sent as a number.
  - `enabled_registry_types` is the full ticked array.
  - Share-role options come from the `sharedPackageRoles` prop, never restated.
  - `OCI_AUTO_CREATE_LABEL`/`OCI_AUTO_CREATE_COST` come from `pages/admin/ociAutoCreate.ts`.
- **Secrets** (§0.6, §8 items 4–5):
  - The password fields are `type="password"` with `autocomplete="off"` and placeholder „unverändert lassen“.
  - When the stored boolean is true, the row shows a success-tone `Badge` „Gesetzt“ in `SettingsRow`'s `label-aside`.
  - An empty field means "keep the stored one". After a successful save the field is emptied.
  - No reveal, no copy. The S3 Access-Key and the SMTP user name stay plain inputs.
- **Probes** (§8 items 4–5, V110):
  - A test sends the entered, unsaved values; mail adds `recipient`, which defaults to the sender address.
  - The test button is disabled while a test runs or, for mail, while the recipient is empty. While it runs it reads „Sendet …“ (mail) or „Testet …“ (storage, plan copy).
  - The result is a brix `Callout`, success or danger. Any edit to the form or the recipient removes it.
  - Fallbacks stay verbatim: „Testmail fehlgeschlagen.“ and „Verbindungstest fehlgeschlagen.“
- **Confirmations (W2).**
  - The only confirmations: on Allgemein, unticking a registry type that was ticked at load, and widening the share role from `super_admin`; on Speicher, a change of driver, or of bucket while S3 stays.
  - Nothing else asks first: not registration off, not the grace hours, not the mail driver.
  - Declining sends nothing and leaves the form dirty.
- **Copy.**
  - Strings of a rebuilt page move unchanged into its module (§8 item 9), unless a V-decision or the mockup changes them.
  - New copy is the mockup's, verbatim. Where the mockup shows no text for a state, the plan's sentence is marked "plan copy" and named in the task report.
  - German, formal register.
  - Names (V103, V112):
    - nav „Allgemein“, crumb and title „Allgemein“, h1 „Allgemeine Einstellungen“;
    - nav, crumb, title and h1 „E-Mail“;
    - nav, crumb, title and h1 „Speicher“.
- **brix gap (known from 7a).** `SelectField` drops an option whose value is `''`. „Keine Vorgabe — alles behalten“ and „Keine (unverschlüsselt)“ therefore use the sentinel `'none'`, mapped to `null` / `''` only in the payload function.
- **Colours.**
  - Theme roles only in a rebuilt file. None of these: raw palette (`emerald-*`, `red-*`), `copper`/`verdigris`/`ink`, `border-sidebar-border/…`, `bg-muted/…`, shadcn `@/components/ui/*`, `InputError`, native checkboxes, hand-rolled buttons.
  - Tones: „Geändert“ badge `info`; „Gesetzt“ badge `success`; mail log banner `warning`; „Kein Typ aktiv“ `danger`.
- **lib modules.**
  - `lib/` and page `.ts` modules import brix-vue only with `import type` and never call `route()`.
  - Icons come from `lucide-vue-next`.
- **Labels.** Never call `useUiLabels()`. The SaveBar and dialog words come from the German catalogue the app provides.
- **Not in scope:**
  - removing a stored secret (inventory §9 item 6, second half);
  - read-only retention values on the sweeper page (§9 item 20, first half; only the anchor link is in);
  - other pages that still use `InputError` or shadcn.
- **Gates,** in order:
  1. after creating files: `ddev mutagen sync`;
  2. per touched module: `ddev exec npx vitest run <path> </dev/null`; the whole suite in Task 6;
  3. `ddev exec npm run types`, then `lint:check`, `check:props`, `build`;
  4. when PHP changed: `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan analyse --no-progress --memory-limit=1G`, and the touched Pest files via `ddev exec "php artisan test --filter='A|B'" </dev/null`.
  - Pest runs serially, never `--parallel`.
  - Host `node_modules` are linux, so `build` and `vitest` run in DDEV.
- **Commits.**
  - Conventional Commits, one per task, on branch `feat/brix-admin-system-b` cut from `main`.
  - Subject lower case after the type.
  - Body lines at most 100 characters.
  - Footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Stage files explicitly.

## Review Focus

1. **A test result never outlives what it tested.** Changing a field after a test removes the result. An answer that arrives after such an edit is dropped and never shown. Owners: Task 2 (vitest), Tasks 4–5.
2. **A sixth mail test in a minute says „Zu viele Versuche“,** never the framework's English text, and the button is usable again afterwards. Owners: Task 1 (Pest 429), Task 2 (vitest throttled).
3. **„Verwerfen“ really returns everything.** That covers the ticked types, the sentinel selects, the grace hours and the switches. Afterwards no card says „Geändert“ and the bar is gone. Owner: Task 3 (vitest `changedSections` after a round trip through `toSystemForm`).
4. **Declining a confirmation sends nothing.** The form stays dirty, and a second Speichern asks again. Accepting sends one PUT. Owners: Task 3, Task 5 (vitest of the decision functions; walk in Task 6).
5. **A typed secret survives a failed save; a saved one is never echoed.** After a 422 the typed password is still in the field. After a success it is empty and the badge says „Gesetzt“. Owners: Task 4, Task 5 (walk), existing Pest `StorageSettingTest` „does not flash …“.

---

### Task 1: Backend: throttles, delivery flag, storage flash (V108, V111, V112)

**Files:**
- Modify: `routes/web.php` (the `mail/test` and `storage/test` routes), `app/Http/Controllers/Admin/MailController.php`, `app/Http/Controllers/Admin/StorageController.php`
- Create: `tests/Feature/Admin/SettingsProbeThrottleTest.php`
- Test: `tests/Feature/Admin/MailSettingTest.php`, `tests/Feature/Admin/StorageSettingTest.php`

**Interfaces (Produces):**
- `admin.mail.test` carries `throttle:5,1`; `admin.storage.test` carries `throttle:10,1`.
- `admin/mail/Index` gains the top-level prop `delivers: bool` = `MailManager::canDeliver()` (inject the manager into `show`).
- The `StorageController@update` flash is „Speicher-Einstellungen gespeichert.“

- [ ] Pest, failing first:
  - `SettingsProbeThrottleTest`, „throttles the mail test at five a minute“: a super-admin posts `admin.mail.test` with `mailer=log`, `recipient=probe@example.com`. Posts 1–5 answer 200 and post 6 answers 429.
  - Same file, „throttles the storage test at ten a minute“: `driver=local`. Posts 1–10 answer 200 and post 11 answers 429. Follow the local-driver setup of the existing „test local“ case in `StorageSettingTest`.
  - Same file, „refuses the mail test to an organization admin“: 403.
  - `MailSettingTest`, „says whether mail leaves the server“: the stored mailer `log` gives `delivers` false; a stored `smtp` with a host gives `delivers` true.
  - `StorageSettingTest`: the save assertion expects the new flash. The commit body names V112.
- [ ] Implement, then run Pint, PHPStan and Pest `--filter='SettingsProbeThrottle|MailSetting|StorageSetting|SystemSetting'`.
- [ ] Commit `feat(admin): throttle the mail and storage probes and say whether mail is delivered`.

### Task 2: Shared probe result (V110, V111)

**Files:**
- Create: `lib/settingsProbe.ts`, `lib/settingsProbe.test.ts`, `composables/useSettingsProbe.ts`, `composables/useSettingsProbe.test.ts`

**Interfaces (Produces):**
- `type ProbeOutcome = { tone: 'success' | 'danger'; title: string; message: string | null; fieldErrors: Record<string, string> }`
- `const PROBE_THROTTLED = { title: 'Zu viele Versuche', message: 'Bitte in einer Minute erneut versuchen.' } as const`
- `function probeOutcome(result: JsonPostResult, failedTitle: string): ProbeOutcome`, by case:
  - `ok` with `data.ok === true`: success, title = `data.message` if it is a string, else `''`; message `null`.
  - `ok` with `data.ok !== true`: danger, title `failedTitle`, message = `data.message` if a string, else `null`.
  - `invalid`: danger, title `failedTitle`, message = `result.message`, `fieldErrors` = the first message per key.
  - `throttled`: danger, `PROBE_THROTTLED`.
  - `failed`: danger, title `failedTitle`, message `null`.
- `function useSettingsProbe(failedTitle: string): { running: Ref<boolean>; outcome: Ref<ProbeOutcome | null>; run(url: string, body: Record<string, unknown>): Promise<void>; clear(): void }`
  - `run` posts through `postJson`; while running, a second `run` does nothing.
  - `clear()` empties `outcome` and marks the request in flight as stale (a counter), so its answer is dropped. `running` still ends when that request ends.

- [ ] Vitest, failing first:
  - `probeOutcome`: one case for each of the five branches, with the exact titles. The mail test's success message „Testmail an a@b.de versendet.“ becomes the title.
  - `useSettingsProbe` with `postJson` mocked:
    - a run sets `running` true, then false, and sets `outcome`;
    - `clear()` while a request is pending leaves `outcome` `null` after it resolves (Review Focus 1);
    - a second `run` while one is pending sends nothing.
- [ ] Implement and run vitest for the two files, `types`, `lint:check`.
- [ ] Commit `feat(admin): share the result handling of the settings probes`.

### Task 3: Allgemein page (W2, W3, V103–V107)

**Files:**
- Create: `pages/admin/system/system.ts`, `pages/admin/system/system.test.ts`, `pages/admin/system/partials/RiskyChangesDialog.vue`
- Modify: `pages/admin/system/Index.vue` (rewrite), `pages/admin/oci/Sweeper.vue` (the grace link gets `#aufbewahrung`)

**Interfaces (Produces, in `system.ts`):**
- `NO_POLICY = 'none'`
- `type SystemForm = { registration_enabled: boolean; enabled_registry_types: string[]; oci_auto_create_repositories: boolean; retention_policy_id: string; oci_blob_grace_hours: number | string; shared_package_role: string }`
- `toSystemForm(settings): SystemForm`: `null` policy becomes `NO_POLICY`.
- `systemPayload(form: SystemForm)`:
  - `NO_POLICY` becomes `null`;
  - the grace hours become `Number(...)`;
  - the types are deduplicated in their tick order.
- `type SystemSection = 'access' | 'types' | 'oci' | 'retention' | 'sharing'`
- `changedSections(initial: SystemForm, current: SystemForm): SystemSection[]`. Types compare as sets. The grace hours compare as numbers, so `'24'` equals `24`.
- `turnedOffTypes(initial: string[], current: string[]): string[]`
- `roleWidened(initial: string, current: string): boolean` = `initial === 'super_admin' && current !== 'super_admin'`
- `riskyChanges(initial: SystemForm, current: SystemForm, typeLabel: (t: string) => string): string[]`: one sentence per turned-off type, then the role sentence. Sentences are in `SYSTEM_COPY.dialog`.
- `SYSTEM_COPY`:
  - **Moved verbatim** from inventory §1: section titles, leads, field labels and hints.
  - **Names (V103):** `title: 'Allgemein'`, `heading: 'Allgemeine Einstellungen'`, `lead: 'Gelten für die ganze Instanz und jede Organisation.'`.
  - **Change marker:** `changed: 'Geändert'`.
  - **Registry types:**
    - `typesCount: (n, total) => \`${n} von ${total} aktiv\``;
    - `typeOff: 'wird abgeschaltet'`;
    - `noTypes: { title: 'Kein Typ aktiv', body: 'Dann liefert die Instanz kein einziges Paket mehr aus.' }`;
    - `typesLabel: 'Erlaubte Typen'`.
  - **Validation:** `invalid: 'Bitte prüfen Sie die markierten Felder.'`.
  - **Further settings:** `more: 'Weitere Einstellungen'`, with three link entries:
    - „E-Mail“ — „Versand über Log, SMTP oder Postal, mit Testmail.“;
    - „Speicher“ — „Ablage der Paket-Artefakte, lokal oder S3-kompatibel.“;
    - „Speicherbereinigung“ — „Unreferenzierte Daten entfernen, nach Schonfrist.“
  - **`dialog`:**
    - `title: 'Diese Änderungen betreffen jede Organisation'`;
    - `typeOff: (label) => \`${label} wird abgeschaltet: pull und push antworten nicht mehr, auch für vorhandene Pakete.\``;
    - `roleWidened: 'Freigeben dürfen künftig zusätzlich die Maintainer der Betreiber-Organisation, nicht nur Super-Admins.'`;
    - `rest: 'Die übrigen Änderungen werden mitgespeichert.'`;
    - `confirm: 'Trotzdem speichern'`;
    - `cancel: 'Abbrechen'`.

**Page (mockup "Allgemein"):**
- **Shell:** `AppLayout` crumb „Allgemein“, `<Head>` title „Allgemein“, `PageHeader` with h1 and lead.
- **Form:** one `<form>` with five `SettingsCard`s in the mockup order. Each card shows a `Badge` „Geändert“ in its `badge` slot while its section is in `changedSections`. The retention card carries `id="aufbewahrung"`.
- **Rows:**
  - Switches: `SettingsRow align="end"` + `Switch`.
  - Selects: `SelectField`. The policy select's first option is `NO_POLICY` „Keine Vorgabe — alles behalten“; the role options come from the prop.
  - Grace hours: `Input type="number" min="1"`.
  - Types: one `Checkbox` per `registryTypes` entry, labelled with `useRegistryTypes().label(type)` and followed by the key in mono. The row hint is `typesCount`. A type in `turnedOffTypes` gets `text-destructive` and „· wird abgeschaltet“. With none ticked, a danger `Callout` `noTypes` shows.
  - Every field shows its error, including `registration_enabled` and every `enabled_registry_types` / `enabled_registry_types.*` key.
- **SaveBar:** the state is computed as in `SettingsTab`. On error it shows `SYSTEM_COPY.invalid`. Discard runs `form.reset()` + `clearErrors()`.
- **Submit:** with a non-empty `riskyChanges` list, open `RiskyChangesDialog`. That is a brix `Dialog` with the sentences as a list, `rest`, Abbrechen and a primary „Trotzdem speichern“, which is `busy` while processing. Otherwise `put(route('admin.system.update'))` with `preserveScroll`; `onSuccess` calls `form.defaults()`.
- **Below the form:** the „Weitere Einstellungen“ heading and three link cards (Inertia `Link`, theme roles) to `admin.mail.show`, `admin.storage.show` and `admin.oci.sweeper`.
- **Sweeper link:** `Sweeper.vue` points its grace link at `route('admin.system.show') + '#aufbewahrung'`.

- [ ] Vitest `system.test.ts`, failing first:
  - `toSystemForm`/`systemPayload` round trip: a `null` policy goes to `'none'` and back to `null`; grace `'12'` is sent as `12`.
  - `changedSections(toSystemForm(s), toSystemForm(s))` is `[]` (Review Focus 3). With types reordered, still `[]`. With grace `'24'` against `24`, `[]`. Unticking `python` gives `['types']`.
  - `turnedOffTypes(['composer','python'], ['composer'])` is `['python']`. A type ticked that was off is not listed.
  - `roleWidened('super_admin','operator_maintainer')` is true; the reverse is false; unchanged is false.
  - `riskyChanges` for python off plus a widened role gives exactly the two sentences, with the label „Python“. Registration off and a lower grace give `[]` (W2).
- [ ] Rewrite the page and the dialog. Run vitest, `types`, `lint:check`, `check:props`, `build`, and Pest `--filter='SystemSetting|SharedPackageSetting|FormValidationE2E'`.
- [ ] Commit `feat(admin): rebuild the general settings on brix with one save bar and a risk check`.

### Task 4: E-Mail page (V108–V110)

**Files:**
- Create: `pages/admin/mail/mail.ts`, `pages/admin/mail/mail.test.ts`
- Modify: `pages/admin/mail/Index.vue` (rewrite)

**Interfaces:**
- Consumes `useSettingsProbe` and `PROBE_THROTTLED` (Task 2), and the `delivers` prop (Task 1).
- Produces, in `mail.ts`:
  - `NO_ENCRYPTION = 'none'`;
  - `type MailForm`: the fields of inventory §2, with `smtp_encryption: 'tls' | 'ssl' | 'none'`;
  - `toMailForm(settings)`:
    - port defaults to `587`;
    - encryption: `null` becomes `'none'` only when a host is stored, else `'tls'`, matching today's default for a fresh form. This fixes a bug: today a saved „Keine“ reloads as STARTTLS (`?? 'tls'`), so the next save silently turns encryption on. Name it in the commit body;
    - secrets start as `''`.
  - `mailPayload(form)`: `'none'` becomes `''`, and everything else is sent unchanged, empty secrets included.
  - `MAIL_COPY`:
    - **Moved verbatim:** labels and placeholders of §2.
    - **Page:** `title: 'E-Mail'`.
    - **Log banner:** `banner: { title: 'Es werden keine E-Mails versendet', body: 'Der Treiber „Log“ schreibt Mails nur ins Logfile. Einladungen, Passwort-Links und Benachrichtigungen kommen nicht an.' }`.
    - **Driver:** `drivers: [{ value: 'log', label: 'Log' }, { value: 'smtp', label: 'SMTP' }, { value: 'postal', label: 'Postal' }]`, `logHint: 'Log: kein Versand, nur Logfile.'`.
    - **Card titles:** `sections: { sending: 'Versand', smtp: 'SMTP', postal: 'Postal', test: 'Testmail' }`.
    - **Test card:** `testLead: 'Geht mit den eingegebenen Werten raus, auch wenn sie noch nicht gespeichert sind.'`.
    - **Buttons and result:**
      - `send: 'Testmail senden'`;
      - `sending: 'Sendet …'`;
      - `unsaved: 'Die Werte sind noch nicht gespeichert.'`;
      - `failed: 'Testmail fehlgeschlagen.'`.
    - **Encryption options:** STARTTLS / Implizites TLS / „Keine (unverschlüsselt)“, the last one as `NO_ENCRYPTION`.

**Page (mockup "E-Mail"):**
- **Banner:** while `!delivers`, a warning `Callout` `banner` shows above the cards. It follows the saved state and stays until a delivering mailer is saved.
- **Cards:**
  - „Versand“: the driver as a `SegmentedChoice`, then the sender address and name. `logHint` shows under the choice while `log` is picked.
  - „SMTP“ or „Postal“: shown for its driver only. The secret rows follow Global Constraints; the Postal note stays.
  - `SaveBar` after them: the same state logic, and on success the two secret fields are emptied before `form.defaults()`.
- **Testmail card** (outside the `<form>`):
  - recipient input, defaulting to `from_address`;
  - the button, with `loading` while `running`;
  - the result `Callout` with title and message. A success also shows `unsaved` while `form.isDirty`.
  - `fieldErrors.recipient` shows under the recipient; other `fieldErrors` keys go to `form.setError`.
  - A deep `watch` on `form.data()` and on the recipient calls `clear()`.

- [ ] Vitest `mail.test.ts`, failing first:
  - `toMailForm` with a stored smtp setting and `smtp_encryption: null` gives `'none'`; a never-configured one gives port `587` and `'tls'`.
  - `mailPayload` maps `'none'` to `''` and keeps `smtp_password: ''`.
- [ ] Rewrite the page. Run vitest, the gates, and Pest `--filter='MailSetting|SettingsProbeThrottle'`.
- [ ] Commit `feat(admin): rebuild the mail settings on brix with a delivery warning and a bound test`.

### Task 5: Speicher page and nav name (V110, V112, V113)

**Files:**
- Create: `pages/admin/storage/storage.ts`, `pages/admin/storage/storage.test.ts`
- Modify: `pages/admin/storage/Index.vue` (rewrite), `lib/consoleNav.ts` („Storage“ → „Speicher“), `lib/consoleNav.test.ts`

**Interfaces (Produces, in `storage.ts`):**
- `type StorageForm`: the fields of inventory §3, with `secret: ''`.
- `toStorageForm(settings)`, `storagePayload(form)`.
- `needsStorageConfirm(initial: StorageForm, current: StorageForm): boolean`: the driver differs, or both are `s3` and `bucket.trim()` differs.
- `storageTarget(form): string`: the bucket for `s3`, otherwise „Lokales Dateisystem“ (plan copy).
- `STORAGE_COPY`:
  - **Moved verbatim:** labels and placeholders of §3.
  - **Page and card:** `title: 'Speicher'`, `card: 'Ablage der Paket-Artefakte'`.
  - **Driver:** `drivers: [{ value: 'local', label: 'Lokal' }, { value: 's3', label: 'S3-kompatibel' }]`, with the hints:
    - `local`: 'Dateisystem des Servers.' (plan copy);
    - `s3`: 'S3 oder S3-kompatibel, z. B. MinIO.'.
  - **Optional fields:** endpoint hint 'Optional, für S3-kompatible Dienste.'; public URL hint 'Optional.'.
  - **Test card:**
    - `test: 'Verbindungstest'`;
    - `testLead: 'Schreibt, liest und löscht eine Probedatei mit den eingegebenen Werten, auch ungespeichert.'`;
    - `run: 'Verbindung testen'`;
    - `running: 'Testet …'` (plan copy);
    - `failed: 'Verbindungstest fehlgeschlagen.'`.
  - **`confirm`:**
    - `title: 'Speicher wechseln?'`;
    - `description: 'Neue Artefakte landen ab sofort hier.'` (plan copy; the target goes in `subject`);
    - `warning: 'Vorhandene Dateien werden nicht übertragen. Was nur im alten Speicher liegt, fehlt danach, bis es kopiert ist.'`;
    - `confirmLabel: 'Wechseln und speichern'`.

**Page (mockup "Speicher"):**
- **Form:** one `SettingsCard` with a „Geändert“ badge while dirty.
  - The driver is a `SegmentedChoice` with its hint.
  - The S3 rows appear for `s3` only. The secret row follows Global Constraints. Path-style is a `Switch` row with `align="end"`.
  - `SaveBar`.
- **Submit:** when `needsStorageConfirm`, it opens a brix `ConfirmDialog`. The dialog uses `subject` = `storageTarget(form)`, the copy above, and `busy` while processing. Otherwise, or after confirming, it sends `put` and empties `secret` on success.
- **Test card:** like mail, without a recipient. The button sits right-aligned.

- [ ] Vitest, failing first:
  - `needsStorageConfirm`:
    - local → s3 is true;
    - s3 bucket `a` → `a ` (trailing space) is false;
    - s3 bucket `a` → `b` is true;
    - an s3 region change alone is false;
    - local → local is false.
  - `storageTarget` gives the bucket for s3.
  - `consoleNav.test.ts` expects `['Allgemein', 'E-Mail', 'Speicher']`. The commit body names V112.
- [ ] Rewrite the page. Run vitest, the gates, and Pest `--filter='StorageSetting|StorageEndToEnd|SettingsProbeThrottle'`.
- [ ] Commit `feat(admin): rebuild the storage settings on brix and confirm a change of target`.

### Task 6: Whole-group check

- [ ] Full suites: `ddev exec php artisan test </dev/null` and `ddev exec npx vitest run </dev/null`, plus types, lint, check:props, build, Pint and PHPStan.
- [ ] Grep the three pages and their modules for the forbidden classes and imports of Global Constraints. Each must find nothing.
- [ ] **Browser walk.**
  - **Setup:** back up `.env`, set `APP_URL="http://127.0.0.1:<port>"` and run `config:clear`; restore both afterwards. Log in with the local seed user.
  - **Views:** each page in light, dark and at phone width.
  - **Allgemein:**
    - untick Python, decline the dialog, then accept it (Review Focus 4);
    - Verwerfen (Review Focus 3);
    - grace field emptied → error on the field;
    - follow the sweeper link to `#aufbewahrung`.
  - **E-Mail:**
    - log banner;
    - SMTP with a wrong host → danger result;
    - edit → the result disappears;
    - six quick tests → „Zu viele Versuche“;
    - a typed password survives a 422 (Review Focus 5).
  - **Speicher:** local → S3, the dialog names the bucket; the test result.
  - **Cleanup:** put every setting back as found.
- [ ] Fix what the walk finds in one commit per finding, `fix(admin): …`.
