// The guard before `migrate:fresh`: pure, so it can be tested without DDEV.

/**
 * Why the app, as the run starts it, is not safe to wipe; null when it is.
 *
 * `resolved.db` must come from the live connection (`select current_database()`), not from the
 * config: `database.connections.*.url` (DB_URL) overrides `database` at connect time, so the
 * config can name the run's database while the connection reaches the developer's.
 */
export function isolationProblem(resolved, { db, url }) {
    if (resolved.db !== db || resolved.url !== url) {
        return `the app connected to database "${resolved.db}" and resolved URL "${resolved.url}", not the run's: refusing to continue.`;
    }
    if (resolved.env !== 'local') return `APP_ENV is "${resolved.env}", the demo seeder needs "local".`;
    return null;
}
