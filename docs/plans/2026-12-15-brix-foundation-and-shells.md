# brix Foundation and Shells Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** kontorfix wears the brix theme `kontorfix` on every page in both modes, and every page sits in one of two brix shells (console sidebar or customer header), chosen by console access.

**Architecture:** brix-tokens replaces Tailwind's entry and the shadcn HSL tokens; a kontorfix theme file binds the brix contract; alias utilities let the not-yet-rebuilt shadcn pages and the fixed brand classes read the theme roles. `AppLayout.vue` picks `ConsoleShell` or `CustomerShell`; their logic (navigation tree, search mapping, customer tabs, user menu, legacy appearance migration) lives in pure TS modules with Vitest tests, because the Vitest setup runs in `node` without a component renderer.

**Tech Stack:** Laravel 13, Inertia v3 (`@inertiajs/vue3` 3.6), Vue 3.5, TypeScript, Tailwind 4, `@noix-dev/brix-vue` / `-core` / `-tokens` ^1.3.0, Vitest 4 (node), Pest.

**Spec:** `docs/specs/2026-12-15-brix-redesign.md` (groups 1 and 2 of its page groups). Read both.

## Global Constraints

- brix packages at `^1.3.0`, installed with npm (the repo has `package-lock.json`).
- UI copy stays German; code, comments, commit messages in English; Conventional Commits; footer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Theme scope `[data-brix-theme='kontorfix']`; appearance storage prefix `kontorfix`; default mode `system`.
- Dark: background `#0D141F`, card/popover/sidebar `#151F2E`, foreground `#E9E4D9`, primary `#D07A45` (hover rung `#E29260`), brand-alt `#7FB5A2`, success `#6CBF8B`, warning `#D9A441`, destructive `#D25B52`.
- Light: background `#EFEAE0`, primary `#A85A2E`, brand-alt `#4E8973`; card `#F8F5EF` and border `#D9D2C3` as starting values; the rest derived until `checkTheme` passes.
- Fonts: headings Bricolage Grotesque (fontsource, already installed), body system stack, data JetBrains Mono. No request to `fonts.bunny.net`.
- No change to routes, controllers, Inertia page names or page props. No page is rebuilt in this plan; pages keep their shadcn components until their group.
- Out of scope: auth layouts (group 3), the API browser, the mail theme.
- Gates before every commit that touches code: `npm run test`, `npm run types`, `npm run lint:check`, `npm run check:props`, `npm run build`; for PHP changes `ddev exec php artisan test`, `ddev exec vendor/bin/pint --test`, `ddev exec vendor/bin/phpstan --no-progress`.
- Commit only when the owner asked for commits in this execution; otherwise stop at each "Commit" step with the change staged and the message prepared.

## Review Focus

- A plain member on a settings page (no `portal` prop) gets the customer shell and still has a way back to the portal → `customerTabs` fallback test in Task 6.
- An admin of a customer organisation (console, not super) gets the console shell with only Übersicht (no Status), Registry, Zugriff (no Webhooks) and Portal → `consoleNav` test in Task 5.
- A stored legacy `appearance` value (`dark`, `light`, `system`) survives the switch; a junk value is dropped; an existing `kontorfix.mode` wins → `migrateLegacyAppearance` tests in Task 3.
- ⌘K search returns an error or nothing → `ResultWindow` gets `failed` / empty sections, and a registry hit opens `admin.groups.show`, not a slug URL → `searchSections` / `hitDestination` tests in Task 5.
- Light mode on unconverted pages: no fixed brand hex left in the `@theme` utilities → `app.css` assertion test in Task 2.

---

### Task 1: The `kontorfix` theme

**Files:**
- Modify: `package.json`, `package-lock.json`
- Create: `resources/css/themes/kontorfix.css`
- Test: `resources/js/theme/kontorfixTheme.test.ts`

**Interfaces:**
- Produces: the stylesheet `resources/css/themes/kontorfix.css`, imported by Task 2.

- [ ] **Step 1: Install the packages**

Run: `ddev exec npm install @noix-dev/brix-vue@^1.3.0 @noix-dev/brix-core@^1.3.0 @noix-dev/brix-tokens@^1.3.0`
Expected: three entries in `dependencies`, lockfile updated, no peer warnings for vue/tailwindcss.

- [ ] **Step 2: Write the failing test**

```ts
import { readFileSync } from 'node:fs';
import { checkTheme, formatThemeReport } from '@noix-dev/brix-tokens/theme-check';
import { describe, expect, it } from 'vitest';

const css = readFileSync('resources/css/themes/kontorfix.css', 'utf8');

describe('kontorfix theme', () => {
    it('binds the brix contract, readably, in both modes', () => {
        const report = checkTheme(css, { theme: 'kontorfix' });
        expect(report.ok, formatThemeReport(report)).toBe(true);
    });

    it.each([
        ['--background', '#0d141f'], ['--card', '#151f2e'], ['--foreground', '#e9e4d9'],
        ['--primary', '#d07a45'], ['--brand-alt', '#7fb5a2'],
        ['--success', '#6cbf8b'], ['--warning', '#d9a441'], ['--destructive', '#d25b52'],
    ])('keeps the brand value %s = %s in dark mode', (role, value) => {
        expect(darkBlock(css).toLowerCase()).toMatch(new RegExp(`${role}:\\s*${value}`));
    });

    it.each([['--background', '#efeae0'], ['--primary', '#a85a2e'], ['--brand-alt', '#4e8973']])(
        'keeps the brand value %s = %s in light mode',
        (role, value) => {
            expect(lightBlock(css).toLowerCase()).toMatch(new RegExp(`${role}:\\s*${value}`));
        },
    );
});
```

`darkBlock` / `lightBlock` are small helpers in the test that return the text of the dark rule (`.dark[data-brix-theme='kontorfix'], .dark [data-brix-theme='kontorfix']` style, as in `node_modules/@noix-dev/brix-tokens/src/themes/noix.css`) and of the light rule. A role bound through `var()` to a rung (e.g. `--primary: var(--brand)`) counts if the rung carries the value; then assert on the rung instead and keep the role assertion on the `var()`.

- [ ] **Step 3: Run it to make sure it fails**

Run: `ddev exec npx vitest run resources/js/theme/kontorfixTheme.test.ts`
Expected: FAIL, file `kontorfix.css` not found.

- [ ] **Step 4: Write `resources/css/themes/kontorfix.css`**

Copy the structure of brix-tokens' `themes/noix.css` (both blocks, every role in `contract.json`, header comment explaining the palette in the style of the shipped themes). Values from Global Constraints. Brand rungs: `--brand` `#D07A45`, `--brand-light` `#E29260`, `--brand-dark` `#A85A2E`, `--brand-deep` `#5C2F16` (builder may adjust), `--brand-alt` per mode. `--font-sans: ui-sans-serif, system-ui, sans-serif`; `--font-heading: 'Bricolage Grotesque Variable', ui-sans-serif, system-ui, sans-serif`. `--radius: 0.5rem` (today's). Status, chart, progress, sidebar and syntax roles: derive until the check passes; charts lead with copper and verdigris.

- [ ] **Step 5: Run the test until it passes**

Run: `ddev exec npx vitest run resources/js/theme/kontorfixTheme.test.ts`
Expected: PASS. Fix values the report names; never loosen the test.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json resources/css/themes/kontorfix.css resources/js/theme/kontorfixTheme.test.ts
git commit -m "feat(ui): add the kontorfix brix theme"
```

### Task 2: Stylesheet on brix-tokens, with aliases for the old pages

**Files:**
- Modify: `resources/css/app.css`
- Modify: `resources/views/app.blade.php`
- Test: `resources/js/theme/appStylesheet.test.ts`

**Interfaces:**
- Consumes: `resources/css/themes/kontorfix.css` (Task 1).
- Produces: utilities `bg-primary`, `text-brand-alt` etc. from brix wiring; legacy utilities `copper`, `copper-hi`, `verdigris`, `paper`, `ink`, `panel`, `destructive-foreground`, `font-display`, `font-mono` still compile and read theme roles.

- [ ] **Step 1: Write the failing test**

```ts
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('resources/css/app.css', 'utf8');

it('builds on brix-tokens and the kontorfix theme in one file', () => {
    expect(css).toContain("@import '@noix-dev/brix-tokens';");
    expect(css).toContain("@import './themes/kontorfix.css';");
    expect(css).toContain("@import '@noix-dev/brix-vue/styles.css';");
    expect(css).not.toContain("@import 'tailwindcss';");
});

it('keeps no shadcn hsl tokens', () => {
    expect(css).not.toMatch(/hsl\(var\(--/);
});

it.each(['copper', 'copper-hi', 'verdigris', 'paper', 'ink', 'panel'])('points the brand utility %s at a theme role', (name) => {
    const line = css.match(new RegExp(`--color-${name}:\\s*([^;]+);`));
    expect(line?.[1]).toMatch(/^var\(--[a-z-]+\)$/);
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `ddev exec npx vitest run resources/js/theme/appStylesheet.test.ts`
Expected: FAIL on the first assertion.

- [ ] **Step 3: Rewrite `resources/css/app.css`**

Order: fontsource imports first (Bricolage, JetBrains Mono 400/500), then `@noix-dev/brix-tokens`, `./themes/kontorfix.css`, `@noix-dev/brix-vue/styles.css`, `tw-animate-css` (old components need it). Delete both `@layer base` token blocks, the `hsl(var(--…))` colour mappings, the `body, html { --font-sans }` override and the `@custom-variant dark` (brix wiring provides `dark`; check it does, keep it only if not). Keep one `@theme` block with:
- `--font-display: var(--font-heading)`, `--font-mono: 'JetBrains Mono', ui-monospace, …` (today's stack);
- brand aliases: `copper` → `var(--primary)`, `copper-hi` → `var(--brand-light)` in dark / readable rung in light (use a role, e.g. `var(--primary-on-wash)`), `verdigris` → `var(--brand-alt)`, `ink` → `var(--background)`, `panel` → `var(--card)`, `paper` → `var(--foreground)`;
- `--color-destructive-foreground`: a role that clears 4.5:1 on `--destructive` in both modes (check with `contrast` from brix-tokens; `--primary-foreground` is the first candidate).
Keep the `* { border-color }` / body base rule only if brix's stylesheet does not already set it.

- [ ] **Step 4: Root element and fonts in `app.blade.php`**

`<html … data-brix-theme="kontorfix">`; delete the two `fonts.bunny.net` lines; `body` class stays `font-sans antialiased`.

- [ ] **Step 5: Run the tests and the build**

Run: `ddev exec npx vitest run resources/js/theme && ddev exec npm run build`
Expected: PASS; build succeeds; `grep -c "data-brix-theme=kontorfix" public/build/assets/app-*.css` ≥ 1.

- [ ] **Step 6: Look at it**

Open `https://kontorfix.ddev.site` as the super user and as the seed member, dark and light (toggle the `dark` class in devtools until Task 3 lands): pages render with Seenacht/paper grounds, copper buttons, no unreadable copper-on-paper text.

- [ ] **Step 7: Commit**

```bash
git add resources/css/app.css resources/views/app.blade.php resources/js/theme/appStylesheet.test.ts
git commit -m "feat(ui): build the stylesheet on brix tokens and the kontorfix theme"
```

### Task 3: App bootstrap: labels, language, link door, appearance

**Files:**
- Create: `resources/js/lib/appearance.ts`
- Test: `resources/js/lib/appearance.test.ts`
- Modify: `resources/js/app.ts`
- Modify: `resources/js/pages/settings/Appearance.vue`
- Delete: `resources/js/composables/useAppearance.ts`, `resources/js/components/AppearanceTabs.vue`

**Interfaces:**
- Produces: `APPEARANCE_PREFIX = 'kontorfix'`; `migrateLegacyAppearance(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): void`; `bootAppearance(): void` (migrate, then `initAppearance(APPEARANCE_PREFIX, 'kontorfix', ['kontorfix'], { defaultMode: 'system' })` from `@noix-dev/brix-core`).

- [ ] **Step 1: Write the failing tests**

```ts
// fake storage: a Map behind getItem/setItem/removeItem
it('carries a legacy mode over to kontorfix.mode and drops the old key', () => {
    const s = fakeStorage({ appearance: 'dark' });
    migrateLegacyAppearance(s);
    expect(s.getItem('kontorfix.mode')).toBe('dark');
    expect(s.getItem('appearance')).toBeNull();
});
it('keeps an existing kontorfix.mode over the legacy key', () => {
    const s = fakeStorage({ appearance: 'dark', 'kontorfix.mode': 'light' });
    migrateLegacyAppearance(s);
    expect(s.getItem('kontorfix.mode')).toBe('light');
    expect(s.getItem('appearance')).toBeNull();
});
it('drops a legacy value that is no mode', () => {
    const s = fakeStorage({ appearance: 'sepia' });
    migrateLegacyAppearance(s);
    expect(s.getItem('kontorfix.mode')).toBeNull();
    expect(s.getItem('appearance')).toBeNull();
});
it('does nothing without a legacy key', () => {
    const s = fakeStorage({});
    migrateLegacyAppearance(s);
    expect(s.getItem('kontorfix.mode')).toBeNull();
});
it('survives a storage that throws', () => {
    expect(() => migrateLegacyAppearance(throwingStorage())).not.toThrow();
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `ddev exec npx vitest run resources/js/lib/appearance.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `resources/js/lib/appearance.ts`**

- [ ] **Step 4: Run them until they pass**

Run: `ddev exec npx vitest run resources/js/lib/appearance.test.ts`
Expected: PASS.

- [ ] **Step 5: Wire `app.ts`**

In `setup`: `.use(createUiLabels(de))` with `de` from `@noix-dev/brix-core/catalogues/de.json`, `.use(createUiLanguage('de'))`, `.use(createLinkDoor({ component: Link, prop: 'href' }))` (`Link` from `@inertiajs/vue3`). Replace `initializeTheme()` with `bootAppearance()`, called before `createInertiaApp`.

- [ ] **Step 6: Settings appearance page**

In `settings/Appearance.vue` replace `AppearanceTabs` with `<AppearancePicker :themes="['kontorfix']" storage-prefix="kontorfix" layout="rows" :groups="['mode', 'tableDensity']" />`. Delete `useAppearance.ts` and `AppearanceTabs.vue`; `grep -rn "useAppearance\|AppearanceTabs" resources/js` must be empty.

- [ ] **Step 7: Gates and a look**

Run: `ddev exec npm run test && ddev exec npm run types && ddev exec npm run lint:check && ddev exec npm run check:props && ddev exec npm run build`
Expected: all green. In the browser: with `localStorage.appearance = 'dark'` set before the update, a reload shows dark and `kontorfix.mode` is `dark`; switching mode on `/settings/appearance` applies at once and survives a reload.

- [ ] **Step 8: Commit**

```bash
git add resources/js/lib/appearance.ts resources/js/lib/appearance.test.ts resources/js/app.ts resources/js/pages/settings/Appearance.vue
git rm resources/js/composables/useAppearance.ts resources/js/components/AppearanceTabs.vue
git commit -m "feat(ui): set up brix labels, language, links and appearance"
```

### Task 4: No third-party font in the content security policy

**Files:**
- Modify: `app/Http/Middleware/SecurityHeaders.php:99-103`
- Test: `tests/Feature/SecurityHeadersTest.php`

- [ ] **Step 1: Write the failing test**

```php
it('allows no third-party font host', function () {
    config(['security.csp' => 'enforce']);
    $user = User::factory()->create(['organization_id' => Organization::factory()->create()->id]);
    $policy = $this->actingAs($user)->get('/settings/profile')->headers->get('Content-Security-Policy');

    expect($policy)->not->toContain('fonts.bunny.net')
        ->and($policy)->toContain("font-src 'self' data:")
        ->and($policy)->toContain("style-src 'self' 'unsafe-inline'");
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `ddev exec php artisan test --filter="allows no third-party font host"`
Expected: FAIL, policy contains `fonts.bunny.net`.

- [ ] **Step 3: Drop `https://fonts.bunny.net` from `style-src` and `font-src`, and the comment sentence about it**

- [ ] **Step 4: Run the CSP tests**

Run: `ddev exec php artisan test tests/Feature/SecurityHeadersTest.php tests/Feature/SecurityHeadersVendorPagesTest.php tests/Feature/HealthEndpointTest.php`
Expected: PASS. Then Pint and PHPStan green.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Middleware/SecurityHeaders.php tests/Feature/SecurityHeadersTest.php
git commit -m "fix(security): drop the font host from the content security policy"
```

### Task 5: Console navigation and search models

**Files:**
- Create: `resources/js/lib/shell.ts`, `resources/js/lib/consoleNav.ts`, `resources/js/lib/consoleSearch.ts`, `resources/js/lib/userMenu.ts`
- Test: `resources/js/lib/shell.test.ts`, `resources/js/lib/consoleNav.test.ts`, `resources/js/lib/consoleSearch.test.ts`, `resources/js/lib/userMenu.test.ts`

**Interfaces:**
- Produces:
  - `type ShellKind = 'console' | 'customer'`; `chooseShell(can: { console: boolean; super: boolean } | undefined): ShellKind`; `SHELL_KEY: InjectionKey<ShellKind>`; `useShell(): ShellKind` (inject, default `'customer'`).
  - `consoleNav(can: { console: boolean; super: boolean }, portalHome: string): NavNode[]` (`NavNode` from `@noix-dev/brix-vue`), sections and entries exactly as today's `AppSidebar.vue` `navSections`, with lucide icons, System's children E-Mail and Storage.
  - `consoleFooterNav(can): NavNode[]`: API-Browser `/docs/api` and Queue (Horizon) `/horizon` for super users, then Projekt-Repository `https://github.com/NoiXdev/kontorfix`.
  - `interface SearchResults` (moved from `CommandPalette.vue`); `searchSections(results: SearchResults): ResultSection[]` (headings Pakete, Registries, Kunden; empty sections left out; row `opens` = `"package:<id>"` etc.); `hitDestination(opens: string): { name: 'admin.packages.show' | 'admin.groups.show' | 'admin.organizations.show'; id: string } | null` (the component passes it to `route()`; the modules never call `route()`, because no Vitest test stubs it); `fetchSearch(url: string, query: string, signal?: AbortSignal): Promise<SearchResults>` (today's fetch with XSRF header, throws on non-OK; the component passes `route('admin.search')`).
  - `userMenuItems(): UserMenuItem[]`: link `settings` „Einstellungen“ to `/settings/profile`, action `logout` „Abmelden“. The shells handle `select`: `logout` → `router.post(route('logout'))`.

- [ ] **Step 1: Write the failing tests**

```ts
// shell.test.ts
expect(chooseShell({ console: true, super: false })).toBe('console');
expect(chooseShell({ console: false, super: false })).toBe('customer');
expect(chooseShell(undefined)).toBe('customer');

// consoleNav.test.ts (labels of sections and entries)
const titles = (nodes) => nodes.map((n) => ('section' in n ? n.section : n.label));
it('gives an admin of a customer organisation the scoped console only', () => {
    const nav = consoleNav({ console: true, super: false }, '/portal');
    expect(titles(nav)).toEqual(['Übersicht', 'Registry', 'Zugriff', 'Portal']);
    expect(labelsIn(nav, 'Übersicht')).toEqual(['Dashboard']);
    expect(labelsIn(nav, 'Zugriff')).toEqual(['Tokens', 'Git-Tokens', 'Mirror-Quellen']);
});
it('gives a super user everything', () => {
    const nav = consoleNav({ console: true, super: true }, '/portal');
    expect(titles(nav)).toEqual(['Übersicht', 'Registry', 'Zugriff', 'Verwaltung', 'System', 'Portal']);
    expect(labelsIn(nav, 'Übersicht')).toEqual(['Dashboard', 'Status']);
    expect(labelsIn(nav, 'Zugriff')).toContain('Webhooks');
    expect(childLabels(nav, 'System', 'System')).toEqual(['E-Mail', 'Storage']);
});
it('links the portal entry to the given home', () => {
    expect(entry(consoleNav({ console: true, super: false }, '/portal'), 'Kundenportal')?.to).toBe('/portal');
});
it('shows the footer tools to super users only', () => {
    expect(consoleFooterNav({ console: true, super: false }).map((n) => n.label)).toEqual(['Projekt-Repository']);
    expect(consoleFooterNav({ console: true, super: true }).map((n) => n.label)).toEqual(['API-Browser', 'Queue (Horizon)', 'Projekt-Repository']);
});

// consoleSearch.test.ts
it('leaves out empty sections', () => {
    expect(searchSections({ packages: [], registries: [], customers: [] })).toEqual([]);
});
it('orders packages, registries, customers', () => {
    const s = searchSections({ packages: [pkg], registries: [reg], customers: [cust] });
    expect(s.map((x) => x.heading)).toEqual(['Pakete', 'Registries', 'Kunden']);
});
it('opens a registry by id on the group page, not by its url path', () => {
    expect(hitDestination('registry:abc')).toEqual({ name: 'admin.groups.show', id: 'abc' });
});
it('opens nothing for an unknown row', () => {
    expect(hitDestination('nope')).toBeNull();
});

// userMenu.test.ts
expect(userMenuItems().map((i) => i.id)).toEqual(['settings', 'logout']);
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `ddev exec npx vitest run resources/js/lib/shell.test.ts resources/js/lib/consoleNav.test.ts resources/js/lib/consoleSearch.test.ts resources/js/lib/userMenu.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement the four modules**

Keep the comments of `AppSidebar.vue` that explain who sees what next to the code that decides it.

- [ ] **Step 4: Run them until they pass**

Same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add resources/js/lib/shell.ts resources/js/lib/consoleNav.ts resources/js/lib/consoleSearch.ts resources/js/lib/userMenu.ts resources/js/lib/*.test.ts
git commit -m "feat(ui): model the console navigation, search and user menu"
```

### Task 6: Customer navigation model

**Files:**
- Create: `resources/js/lib/customerNav.ts`
- Test: `resources/js/lib/customerNav.test.ts`

**Interfaces:**
- Consumes: `portalAreaLinks`, `switcherOptions`, `offersSwitcher` from `resources/js/components/kontorfix/portalHeader.ts`.
- Produces: `customerTabs(portal: PortalContext | null, currentUrl: string, portalHome: string): { items: TabItem[]; active: string }` (`TabItem` from `@noix-dev/brix-vue`): with a portal, today's three areas (Pakete, Registries, Einrichtung) with `to` and the current one active; without a portal (settings pages), one tab „Portal“ to `portalHome` and `active` `''`.

- [ ] **Step 1: Write the failing tests**

```ts
it('draws the three portal areas with the current one active', () => {
    const { items, active } = customerTabs(portalFixture, '/c/acme/registries', '/portal');
    expect(items.map((i) => i.label)).toEqual(['Pakete', 'Registries', 'Einrichtung']);
    expect(active).toBe(items[1].value);
});
it('offers the way back to the portal where no portal is in hand', () => {
    expect(customerTabs(null, '/settings/profile', '/portal')).toEqual({
        items: [{ value: 'portal', label: 'Portal', to: '/portal' }],
        active: '',
    });
});
```

Build `portalFixture` the way `components/kontorfix/portalHeader.test.ts` builds its portal.

- [ ] **Step 2: Run them to make sure they fail**

Run: `ddev exec npx vitest run resources/js/lib/customerNav.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `customerTabs`**

- [ ] **Step 4: Run them until they pass**

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add resources/js/lib/customerNav.ts resources/js/lib/customerNav.test.ts
git commit -m "feat(ui): model the customer header tabs"
```

### Task 7: Console shell

**Files:**
- Create: `resources/js/layouts/app/ConsoleShell.vue`, `resources/js/components/kontorfix/ConsoleSearch.vue`, `resources/js/components/kontorfix/BrandLink.vue`
- Modify: `resources/js/components/kontorfix/ScopeSwitcher.vue` (onto brix `SearchSelect`, same behaviour)

**Interfaces:**
- Consumes: Task 5 modules; `AppLogo.vue` mark.
- Produces: `ConsoleShell` with prop `breadcrumbs?: BreadcrumbItemType[]` and a default slot; it `provide`s `SHELL_KEY` = `'console'`. `BrandLink` (mark + word mark „kontor**fix**“, „fix“ in `text-primary`, link to `route('dashboard')` or `portalHome` via prop `href: string`).

- [ ] **Step 1: Build `ConsoleShell.vue`**

`FrameSidebar` with:
- `#nav`: `NavSidebar` `:items="consoleNav(can, route('portal.home'))"`, `:current="page.url"`, collapse to rail with the state kept in localStorage key `kontorfix.navCollapsed`, drawer below `lg`. `#top`: `BrandLink` and `ScopeSwitcher` (hidden when collapsed). `#footer`: `consoleFooterNav` entries, `UserMenu` (`name` from `auth.user.name`, `secondary` = email, `items` = `userMenuItems()`, `trigger="row"`, avatar when collapsed, `select` handled as in Task 5), `BuildStamp` with `version` = `appVersion` prop, line „Kontorfix v…“ hidden when collapsed.
- `#bar`: on small screens `NavMenuButton` that opens the drawer; `Breadcrumbs` from the `breadcrumbs` prop (`{ label: title, to: href }`, last item without `to`); `ResultWindowTrigger` with the ⌘K / Ctrl+K hint, right-aligned.
- default slot in the content region; `ConsoleSearch` mounted once.
The active entry's copper wash comes from the theme (`--sidebar-accent`); only adjust the theme in Task 1's file if it does not look like the approved mockup.

- [ ] **Step 2: Build `ConsoleSearch.vue`**

`ResultWindow` bound to `open` / `query`; ⌘K / Ctrl+K toggles it (global keydown, removed on unmount); `@search` calls `fetchSearch(route('admin.search'), query, signal)` (abort the previous request), sets `pending` / `failed` / `sections` via `searchSections`; `@select` → `router.visit(route(d.name, d.id))` for `d = hitDestination(opens)`, close; `@retry` re-runs the last query. `minQuery` 1.

- [ ] **Step 3: Move `ScopeSwitcher` onto brix `SearchSelect`**

Same options, same `ALL` sentinel, same POST to `admin.scope.set` with `preserveScroll`.

- [ ] **Step 4: Gates**

Run: `ddev exec npm run types && ddev exec npm run lint:check && ddev exec npm run check:props && ddev exec npm run build`
Expected: green. (The shell is mounted in Task 9; look at it there.)

- [ ] **Step 5: Commit**

```bash
git add resources/js/layouts/app/ConsoleShell.vue resources/js/components/kontorfix/ConsoleSearch.vue resources/js/components/kontorfix/BrandLink.vue resources/js/components/kontorfix/ScopeSwitcher.vue
git commit -m "feat(ui): add the console shell on brix"
```

### Task 8: Customer shell

**Files:**
- Create: `resources/js/layouts/app/CustomerShell.vue`, `resources/js/components/kontorfix/CustomerHeader.vue`
- Modify: `resources/js/components/kontorfix/PortalHeader.vue`
- Modify: `resources/css/app.css` (scoped tab accent)

**Interfaces:**
- Consumes: `customerTabs` (Task 6), `userMenuItems` (Task 5), `BrandLink` (Task 7), `switcherOptions` / `offersSwitcher`.
- Produces: `CustomerShell` with the same props and slot as `ConsoleShell`; `provide`s `SHELL_KEY` = `'customer'`.

- [ ] **Step 1: Build `CustomerHeader.vue`**

Row: `BrandLink` (to `route('portal.home')`), organisation switcher as brix `SearchSelect` only when `offersSwitcher(options)` (visit `portal.packages.index` of the chosen slug, as `PortalHeader` does today), `UserMenu` right-aligned (`trigger="avatar"`). Below: `Tabs` `kind="links"` `variant="underline"` from `customerTabs(page.props.portal ?? null, page.url, route('portal.home'))`, `list-label="Portalbereiche"`, `overflow="scroll"`. Wrap the tabs in `class="kfx-portal-tabs"`; in `app.css` `.kfx-portal-tabs { --primary: var(--brand-alt); }` so the underline is verdigris (check the tab label contrast stays readable in light mode; the label uses foreground, not primary).

- [ ] **Step 2: Build `CustomerShell.vue`**

`FrameCentred` `width="page"`, `#bar` = `CustomerHeader` on `bg-card` with a bottom border, default slot = page content. When `portal.viewing_as_operator` is true here (cannot happen with console access, but the prop exists), show the operator notice as a brix `Callout`.

- [ ] **Step 3: `PortalHeader` in the console only**

`PortalHeader.vue` renders nothing when `useShell() === 'customer'` (the header carries tabs and switcher there). In the console shell it keeps its notice and tabs as today.

- [ ] **Step 4: Gates**

Same command as Task 7 Step 4. Expected: green.

- [ ] **Step 5: Commit**

```bash
git add resources/js/layouts/app/CustomerShell.vue resources/js/components/kontorfix/CustomerHeader.vue resources/js/components/kontorfix/PortalHeader.vue resources/css/app.css
git commit -m "feat(ui): add the customer shell on brix"
```

### Task 9: Choose the shell, remove the old one

**Files:**
- Modify: `resources/js/layouts/AppLayout.vue`
- Delete (after `grep` shows no other user): `layouts/app/AppSidebarLayout.vue`, `layouts/app/AppHeaderLayout.vue`, `components/AppSidebar.vue`, `components/AppSidebarHeader.vue`, `components/AppHeader.vue`, `components/AppShell.vue`, `components/AppContent.vue`, `components/NavMain.vue`, `components/NavFooter.vue`, `components/NavUser.vue`, `components/UserMenuContent.vue`, `components/UserInfo.vue`, `components/kontorfix/CommandPalette.vue`; `components/ui/sidebar/` and `components/ui/breadcrumb/` if nothing else imports them.

**Interfaces:**
- Consumes: `chooseShell` (Task 5), `ConsoleShell` (Task 7), `CustomerShell` (Task 8).

- [ ] **Step 1: `AppLayout.vue` picks the shell**

Same props as today; renders `ConsoleShell` when `chooseShell(page.props.auth.can) === 'console'`, else `CustomerShell`, passing `breadcrumbs` and the slot.

- [ ] **Step 2: Delete the old shell files**

For each file: `grep -rn "<Name>" resources/js` shows only the file itself, then delete. Keep anything still imported by a page.

- [ ] **Step 3: All gates**

Run: `ddev exec npm run test && ddev exec npm run types && ddev exec npm run lint:check && ddev exec npm run check:props && ddev exec npm run build && ddev exec php artisan test`
Expected: all green (Pest asserts page names and props, which this plan does not change).

- [ ] **Step 4: Look at it, every role, both modes, phone width**

Log in as: a super user (create one with `ddev exec php artisan tinker` if the local DB has none; the seed only has the member `test@example.com`), an admin of a customer organisation, and the seed member. For each, dark and light, desktop and 375px:
- super: all six sections, Status and Webhooks present, System opens E-Mail/Storage, footer has API-Browser and Horizon, version line, rail collapses and remembers it, ⌘K finds a package and opens it, scope switch reloads the list;
- customer admin: four sections, no Status/Webhooks/Verwaltung/System;
- member: header shell, tabs Pakete/Registries/Einrichtung on portal pages, „Portal“ tab on `/settings/profile`, organisation switcher only with more than one organisation, user menu logs out;
- super user on a customer's portal: console shell plus the portal notice and tabs.
Compare with the approved mockup (`.superpowers/brainstorm/40836-1797314008/content/shells.html`). Fix, re-run the gates.

- [ ] **Step 5: Commit**

```bash
git add -A resources/js
git commit -m "feat(ui): choose the shell by console access and drop the old sidebar"
```
