#!/usr/bin/env node
// Takes the user-documentation screenshots: npm run docs:screenshots -- [--out <dir>] [--only <a,b>]
//
// Runs on the host (Playwright drives a local Chromium); every PHP and npm step runs in DDEV.
//
// Isolation: the developer's `.env` and normal database are never touched. The run creates its
// own database (SCREENS_DB) in the DDEV Postgres and serves the app a second time, inside the web
// container on SERVER_PORT (exposed by .ddev/config.screenshots.yaml), with the overrides in the
// process environment. Laravel's dotenv never overwrites a variable that is already set, so they
// win over `.env`. Two traps this avoids on purpose:
//   - `php artisan serve` blanks every non-passthrough variable for its child, which then reloads
//     `.env` (DB_DATABASE=db). The server is `php -S` with Laravel's router script instead.
//   - A cached config pins `.env`'s values. APP_CONFIG_CACHE points at a path that never exists,
//     and the run refuses to start if bootstrap/cache/config.php is there anyway.
// Before `migrate:fresh`, the run asks the app which database its live connection reached and
// aborts unless it is SCREENS_DB (DB_URL is blanked, since it would override DB_DATABASE). Teardown (finally, SIGINT, SIGTERM) stops the server and drops the database.
//
// The fictional host: the screenshots are public, so every URL the app prints (registry
// addresses, setup snippets) must name the demo world, not this machine. The app builds them
// from APP_URL, which also drives its host allowlist and URL root, so APP_URL is the fictional
// https origin and the browser really visits it. Nothing resolves that name: each browser
// context answers every request itself, forwarding it over plain HTTP to the isolated server's
// published port with the fictional Host and `X-Forwarded-Proto: https` (the app trusts private
// proxy ranges). Requests to any other origin are aborted, so nothing leaves the run.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isolationProblem } from './isolation.mjs';
import { pngSize, wholePageProblem } from './png.mjs';
import { GUEST_PATHS, shots, validateShots } from './shots.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_OUT = path.resolve(ROOT, '../noix-docs/src/assets/kontorfix');

const SCREENS_DB = 'kontorfix_screens';
const VIEWPORT = { width: 1280, height: 800 };
const SCALE = 2;
const SERVER_PORT = 8470; // container_port in .ddev/config.screenshots.yaml
const DEMO_SEEDER = path.join(ROOT, 'database/seeders/DemoSeeder.php');

/** `pakete.<operator slug>.example`, from the DemoSeeder's operator organization. */
function fictionalHost() {
    const match = readFileSync(DEMO_SEEDER, 'utf8').match(/'slug' => '([a-z0-9-]+)',\s*'is_operator' => true/);
    if (!match) throw new Error('DemoSeeder: operator organization slug not found');
    return `pakete.${match[1]}.example`;
}

const HOST = fictionalHost();
// A URL or host:port that names this machine. A bare 127.0.0.1 is allowed: the status page
// lists the trusted proxy ranges, and that is a range, not an address of the run.
const LOCAL_ADDRESS = /ddev\.site|\/\/(localhost|127\.0\.0\.1)|(localhost|127\.0\.0\.1):\d+|:84\d\d\b/;
const BASE_URL = `https://${HOST}`;
// `[0]` keeps the pattern from matching the shell that runs pkill/pgrep itself.
const SERVER_PATTERN = `php -S 0.0.0.0:${String(SERVER_PORT).slice(0, -1)}[${String(SERVER_PORT).slice(-1)}]`;

const SERVER_ENV = {
    DB_DATABASE: SCREENS_DB,
    // Set but empty, so `.env` cannot supply one: a DB_URL would override DB_DATABASE.
    DB_URL: '',
    APP_URL: BASE_URL,
    APP_CONFIG_CACHE: '/tmp/kontorfix-screens-no-config-cache.php',
    BROADCAST_CONNECTION: 'null',
    // The fallback only: the run stores SMTP settings on a host that cannot resolve (see
    // seedMailSettings), so the mail page reads as configured and a send fails at the
    // connection. No worker runs on this database's queue, so a queued mail is never attempted.
    MAIL_MAILER: 'log',
    LOG_CHANNEL: 'stderr',
    CACHE_PREFIX: 'kontorfix_screens_cache_',
    REDIS_PREFIX: 'kontorfix_screens_',
    PHP_CLI_SERVER_WORKERS: '4',
};

// --- arguments -------------------------------------------------------------------------------

function parseArgs(argv) {
    const args = { out: DEFAULT_OUT, only: null };

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        const [flag, inline] = arg.includes('=') ? arg.split(/=(.*)/s, 2) : [arg, undefined];
        const value = () => {
            const v = inline ?? argv[++i];
            if (v === undefined || v === '') throw new Error(`${flag} needs a value`);
            return v;
        };

        if (flag === '--out') args.out = path.resolve(value());
        else if (flag === '--only')
            args.only = value()
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
        else throw new Error(`unknown argument "${arg}" (usage: --out <dir> --only <name,…>)`);
    }

    return args;
}

// --- shell helpers ---------------------------------------------------------------------------

const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const envPrefix = () =>
    'env ' +
    Object.entries(SERVER_ENV)
        .map(([k, v]) => `${k}=${quote(v)}`)
        .join(' ');

/** Runs a command in the DDEV web container and returns its stdout; throws on failure. */
function ddev(command, { quiet = false } = {}) {
    const result = spawnSync('ddev', ['exec', command], { cwd: ROOT, encoding: 'utf8' });
    if (result.status !== 0) {
        if (!quiet) process.stderr.write(result.stdout + result.stderr);
        throw new Error(`ddev exec failed (${result.status}): ${command.slice(0, 120)}`);
    }
    return result.stdout;
}

const psql = (sql) => ddev(`psql -h db -U db -d postgres -v ON_ERROR_STOP=1 -Atq -c ${quote(sql)}`);

// --- the isolated stack ----------------------------------------------------------------------

function preflight() {
    if (existsSync(path.join(ROOT, 'bootstrap/cache/config.php'))) {
        throw new Error('bootstrap/cache/config.php exists: a cached config would pin .env. Run `ddev exec php artisan config:clear`.');
    }
    if (existsSync(path.join(ROOT, 'public/hot'))) {
        throw new Error('public/hot exists: stop `npm run dev` first, the run serves the production build.');
    }
    const describe = spawnSync('ddev', ['describe', '-j'], { cwd: ROOT, encoding: 'utf8' });
    if (describe.status !== 0) throw new Error('`ddev describe` failed: is the DDEV project running (`ddev start`)?');
    const ports = JSON.parse(describe.stdout).raw?.services?.web?.host_ports_mapping ?? [];
    const published = ports.find((p) => String(p.exposed_port) === String(SERVER_PORT));
    if (!published) {
        throw new Error(`port ${SERVER_PORT} is not exposed: run \`ddev restart\` once to load .ddev/config.screenshots.yaml.`);
    }
    if (ddev(`pgrep -f ${quote(SERVER_PATTERN)} || true`).trim() !== '') {
        throw new Error(`something already runs on port ${SERVER_PORT} in the web container (an earlier run?).`);
    }
    // Forwarded requests reach the server from the web container's gateway. Trusting exactly
    // that address keeps the status page's proxy check green, where the developer's own .env
    // usually trusts whole private ranges.
    const gateway = ddev(`ip route | awk '/default/ {print $3}'`).trim();
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(gateway)) throw new Error(`could not read the web container's gateway (got "${gateway}")`);
    SERVER_ENV.TRUSTED_PROXIES = gateway;
    // The host side of the mapping changes with every `ddev restart`.
    return Number(published.host_port);
}

/**
 * Asks the app, under the run's environment, which database its live connection reached and
 * which environment it resolved. The config's `database` is not enough: a DB_URL overrides it.
 */
function assertIsolated() {
    const php = [
        "require 'vendor/autoload.php';",
        "$app = require 'bootstrap/app.php';",
        '$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();',
        "echo json_encode(['db' => Illuminate\\Support\\Facades\\DB::selectOne('select current_database() as d')->d,",
        "'env' => app()->environment(), 'url' => config('app.url')]);",
    ].join(' ');
    const resolved = JSON.parse(
        ddev(`${envPrefix()} php -r ${quote(php)}`)
            .trim()
            .split('\n')
            .pop(),
    );

    const problem = isolationProblem(resolved, { db: SCREENS_DB, url: BASE_URL });
    if (problem) throw new Error(problem);
}

const artisan = (args) => ddev(`${envPrefix()} php artisan ${args}`);

/**
 * Mail looks configured, but nothing can leave: `.example` never resolves (RFC 2606). This is the
 * run's business, not the DemoSeeder's, which also feeds presentable local demos (Mailpit).
 */
function seedMailSettings() {
    const code = [
        'App\\Models\\MailSetting::current()->update([',
        "'mailer' => 'smtp', 'from_address' => 'kontorfix@nordlicht.example',",
        "'from_name' => 'Nordlicht Webagentur', 'smtp_host' => 'smtp.nordlicht.example',",
        "'smtp_port' => 587, 'smtp_encryption' => 'tls']);",
    ].join(' ');
    artisan(`tinker --execute=${quote(code)}`);
}

function startServer() {
    // Laravel's router script serves from the working directory, so it must be public/.
    const command = `cd public && ${envPrefix()} php -S 0.0.0.0:${SERVER_PORT} ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`;
    const child = spawn('ddev', ['exec', command], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    const log = [];
    const keep = (chunk) => {
        log.push(chunk.toString());
        if (log.length > 400) log.shift();
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    return { child, log };
}

/** One request to the isolated server, as if it came to the fictional host over https. */
function forward(port, { method, path: target, headers, body }) {
    return new Promise((resolve, reject) => {
        const request = http.request(
            {
                host: '127.0.0.1',
                port,
                method,
                path: target,
                headers: { ...headers, host: HOST, 'x-forwarded-host': HOST, 'x-forwarded-proto': 'https', 'x-forwarded-port': '443' },
            },
            (response) => {
                const chunks = [];
                response.on('data', (c) => chunks.push(c));
                response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
                response.on('error', reject);
            },
        );
        request.on('error', reject);
        if (body) request.write(body);
        request.end();
    });
}

/**
 * Follows the server's same-origin redirects itself: the browser would follow them over the
 * network, where the fictional host does not resolve (Playwright routes only a redirect chain's
 * first request). Each hop's cookies go into the next request, so a session renewed on the way
 * (sign-in) holds, and all of them reach the browser with the final response.
 */
async function forwardFollowing(port, first) {
    let request = first;
    const setCookies = [];
    for (let hop = 0; hop < 10; hop++) {
        const response = await forward(port, request);
        setCookies.push(...[response.headers['set-cookie'] ?? []].flat());
        const location = response.headers.location;
        if (response.status < 300 || response.status >= 400 || !location) return { ...response, setCookies };

        const next = new URL(location, BASE_URL);
        if (next.origin !== BASE_URL) return { ...response, setCookies };

        const jar = new Map(
            (request.headers.cookie ?? '')
                .split(/;\s*/)
                .filter(Boolean)
                .map((pair) => [pair.split('=')[0], pair]),
        );
        for (const cookie of [response.headers['set-cookie'] ?? []].flat()) {
            const pair = cookie.split(';')[0];
            jar.set(pair.split('=')[0], pair);
        }
        const keepsBody = response.status === 307 || response.status === 308;
        const headers = { ...request.headers, cookie: [...jar.values()].join('; ') };
        if (!keepsBody) {
            delete headers['content-type'];
            delete headers['content-length'];
        }
        request = {
            method: keepsBody ? request.method : 'GET',
            path: next.pathname + next.search,
            headers,
            body: keepsBody ? request.body : null,
        };
    }
    throw new Error(`too many redirects from ${first.path}`);
}

/** Answers every request of a browser context from the isolated server; see the header comment. */
async function serveContext(context, port) {
    await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== BASE_URL) return route.abort();

        const headers = await request.allHeaders();
        for (const name of Object.keys(headers)) if (name.startsWith(':')) delete headers[name];
        try {
            const response = await forwardFollowing(port, {
                method: request.method(),
                path: url.pathname + url.search,
                headers,
                body: request.postDataBuffer(),
            });
            const out = {};
            for (const [name, value] of Object.entries(response.headers)) {
                if (['connection', 'transfer-encoding', 'content-length', 'keep-alive', 'set-cookie'].includes(name)) continue;
                out[name] = Array.isArray(value) ? value.join(', ') : String(value);
            }
            // Playwright splits a multi-value Set-Cookie on newlines.
            if (response.setCookies.length) out['set-cookie'] = response.setCookies.join('\n');
            await route.fulfill({ status: response.status, headers: out, body: response.body });
        } catch {
            await route.abort().catch(() => {});
        }
    });
}

async function waitForServer(server, port) {
    for (let i = 0; i < 60; i++) {
        if (server.child.exitCode !== null) throw new Error('the app server exited during start-up');
        try {
            const res = await forward(port, { method: 'GET', path: '/up', headers: {} });
            if (res.status === 200) return;
        } catch {
            // not up yet
        }
        await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error(`the app server did not answer on 127.0.0.1:${port}`);
}

// --- teardown --------------------------------------------------------------------------------

const state = { server: null, browser: null, dbCreated: false, teardown: null };

// One shared promise: a signal and the `finally` below may both ask, and both must wait for it.
function teardown() {
    state.teardown ??= tearDownStack();
    return state.teardown;
}

async function tearDownStack() {
    await state.browser?.close().catch(() => {});
    // Killing the host-side `ddev exec` does not reliably stop the process inside the container.
    spawnSync('ddev', ['exec', `pkill -f ${quote(SERVER_PATTERN)} || true`], { cwd: ROOT, stdio: 'ignore' });
    state.server?.child.kill();
    if (state.dbCreated) {
        const drop = spawnSync(
            'ddev',
            ['exec', `psql -h db -U db -d postgres -Atq -c ${quote(`drop database if exists ${SCREENS_DB} with (force)`)}`],
            { cwd: ROOT, encoding: 'utf8' },
        );
        if (drop.status !== 0) process.stderr.write(`could not drop ${SCREENS_DB}: ${drop.stderr}\n`);
    }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
        if (state.teardown) return;
        process.stderr.write(`\n${signal}: tearing down…\n`);
        teardown().finally(() => process.exit(130));
    });
}

// --- shooting --------------------------------------------------------------------------------

async function settle(page) {
    // The page keeps retrying its live-update socket locally, so "idle" may never come; a capped
    // wait is enough for Inertia's requests to finish.
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
}

async function runSteps(page, steps = []) {
    for (const step of steps) {
        const [kind, selector] = Object.entries(step)[0];
        const target = page.locator(selector).first();
        if (kind === 'click') {
            // An Inertia link swaps the page by XHR, which can still be in flight when the
            // network looks idle; for a link, wait until the address is the link's.
            const href = await target.evaluate((el) => el.closest('a')?.href ?? null);
            await target.click();
            if (href && href !== page.url()) await page.waitForURL(href, { timeout: 15_000 });
            await settle(page);
        } else if (kind === 'waitFor') {
            await target.waitFor();
        } else if (kind === 'scrollTo') {
            await target.scrollIntoViewIfNeeded();
        }
    }
}

async function take(page, shot, out) {
    try {
        const response = await page.goto(shot.url);
        if (!response || response.status() >= 400) throw new Error(`${shot.url} answered ${response?.status()}`);
        await settle(page);
        await runSteps(page, shot.steps);
        await settle(page);
    } catch (error) {
        // What the page looked like when a step gave up, outside the docs' asset folder.
        const debug = path.join(os.tmpdir(), `kontorfix-screens-${shot.name}-failed.png`);
        await page.screenshot({ path: debug, fullPage: true }).catch(() => {});
        throw new Error(`${shot.name} (at ${page.url()}, page saved to ${debug}): ${error.message}`);
    }

    // The shots are public: a URL that names this machine instead of the demo world is a defect.
    const html = await page.content();
    const leak = html.match(LOCAL_ADDRESS);
    if (leak) {
        const around = html.slice(Math.max(0, leak.index - 80), leak.index + 40).replace(/\s+/g, ' ');
        throw new Error(`${shot.name}: the page names a local address: …${around}…`);
    }

    const file = path.join(out, `${shot.name}.png`);
    const options = { path: file, animations: 'disabled' };
    if (shot.crop) {
        await page
            .locator(shot.crop)
            .first()
            .screenshot({ ...options, timeout: 10_000 });
        console.log(`wrote ${file}`);
        return;
    }

    // The console layout scrolls its content column, not the document, so `fullPage` alone
    // stops at the viewport. Grow the viewport by what that column hides, as a taller window
    // would: the sidebar keeps its own layout, just with more room below its last entry. The
    // sidebar's own scroll counts too, so every shot shows the whole nav, never a cut-off one.
    const overflow = await hiddenHeight(page);
    let grown = 0;
    for (let i = 0; i < 5 && (await hiddenHeight(page)) > 1; i++) {
        grown += await hiddenHeight(page);
        await page.setViewportSize({ ...VIEWPORT, height: VIEWPORT.height + grown });
        await settle(page);
    }
    const left = await hiddenHeight(page);
    if (left > 1) throw new Error(`${shot.name}: ${left}px still hidden in a scrolling element after growing the viewport`);

    const image = await page.screenshot({ ...options, fullPage: true });
    await page.setViewportSize(VIEWPORT);
    const { height } = pngSize(image);
    const problem = wholePageProblem({ baseHeight: VIEWPORT.height, overflow, scale: SCALE, imageHeight: height });
    if (problem) throw new Error(`${shot.name}: ${problem}`);
    console.log(`wrote ${file} (${height}px)`);
}

/** How far the tallest scroller (the content column or the sidebar) hides its content. */
function hiddenHeight(page) {
    return page.evaluate(() => {
        let most = 0;
        for (const el of document.querySelectorAll('body *')) {
            // Small scrollers (a code block, a list box) are part of the design, not the page.
            if (el.clientHeight < 200) continue;
            const { overflowY } = getComputedStyle(el);
            if (overflowY !== 'auto' && overflowY !== 'scroll') continue;
            most = Math.max(most, el.scrollHeight - el.clientHeight);
        }
        return most;
    });
}

function readDemoLogins() {
    const source = readFileSync(DEMO_SEEDER, 'utf8');
    const constant = (name) => {
        const match = source.match(new RegExp(`const ${name} = '([^']+)'`));
        if (!match) throw new Error(`DemoSeeder::${name} not found`);
        return match[1];
    };
    const password = constant('PASSWORD');
    return {
        admin: { email: constant('ADMIN_EMAIL'), password },
        customer: { email: constant('CUSTOMER_EMAIL'), password },
    };
}

async function signIn(page, login) {
    await page.goto('/login');
    await page.locator('input[name="email"]').fill(login.email);
    await page.locator('input[name="password"]').fill(login.password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
    await settle(page);

    // Token, API-key and security pages ask for the password again ("Kurz bestätigen"). Do it
    // once now, so those shots show the page itself and not the gate in front of it.
    await page.goto('/confirm-password');
    if (new URL(page.url()).pathname === '/confirm-password') {
        await page.locator('input[name="password"]').fill(login.password);
        await page.locator('button[type="submit"]').click();
        await page.waitForURL((url) => url.pathname !== '/confirm-password', { timeout: 15_000 });
        await settle(page);
    }
}

// --- main ------------------------------------------------------------------------------------

async function main() {
    const args = parseArgs(process.argv.slice(2));

    const errors = validateShots(shots);
    if (errors.length) throw new Error(`invalid shot list:\n  ${errors.join('\n  ')}`);

    const unknown = (args.only ?? []).filter((name) => !shots.some((s) => s.name === name));
    if (unknown.length) throw new Error(`--only names unknown shots: ${unknown.join(', ')}`);
    const selected = args.only ? shots.filter((s) => args.only.includes(s.name)) : shots;

    const { chromium } = await import('playwright');
    const logins = readDemoLogins();
    mkdirSync(args.out, { recursive: true });

    const port = preflight();

    console.log(`creating database ${SCREENS_DB}`);
    state.dbCreated = true; // from here on, teardown drops it (if exists)
    psql(`drop database if exists ${SCREENS_DB} with (force)`);
    psql(`create database ${SCREENS_DB}`);
    assertIsolated();
    artisan('migrate:fresh --force');

    console.log('building assets');
    ddev('npm run build');

    console.log(`serving on ${BASE_URL}`);
    state.server = startServer();
    await waitForServer(state.server, port);

    state.browser = await chromium.launch({ handleSIGINT: false, handleSIGTERM: false });
    const contexts = {};
    for (const role of ['admin', 'customer']) {
        const context = await state.browser.newContext({
            baseURL: BASE_URL,
            viewport: VIEWPORT,
            deviceScaleFactor: SCALE,
            colorScheme: 'light',
            locale: 'de-DE',
        });
        await serveContext(context, port);
        // The spec wants the sidebar expanded; it is the default, but pin it.
        await context.addInitScript(() => localStorage.setItem('kontorfix.navCollapsed', 'false'));
        contexts[role] = { context, page: await context.newPage() };
    }

    const isGuest = (shot) => GUEST_PATHS.includes(shot.url);
    try {
        // The wizard exists only while the instance has no users, so it goes before the seed.
        for (const shot of selected.filter((s) => s.url === '/setup')) await take(contexts[shot.as].page, shot, args.out);

        console.log('seeding demo data');
        artisan('db:seed --class=DemoSeeder --force');
        seedMailSettings();

        for (const role of ['admin', 'customer']) {
            const mine = selected.filter((s) => s.as === role);
            if (!mine.length) continue;
            const { page } = contexts[role];
            for (const shot of mine.filter((s) => isGuest(s) && s.url !== '/setup')) await take(page, shot, args.out);
            await signIn(page, logins[role]);
            for (const shot of mine.filter((s) => !isGuest(s))) await take(page, shot, args.out);
        }
    } catch (error) {
        process.stderr.write(`----- app server log (last lines) -----\n${state.server.log.join('').slice(-6000)}\n`);
        throw error;
    }

    console.log(`${selected.length} screenshot(s) in ${args.out}`);
}

try {
    await main();
} catch (error) {
    process.stderr.write(`docs:screenshots: ${error.message}\n`);
    process.exitCode = 1;
} finally {
    await teardown();
}
