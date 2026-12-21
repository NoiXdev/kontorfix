import { describe, expect, it } from 'vitest';
import { isolationProblem } from './isolation.mjs';

const expected = { db: 'kontorfix_screens', url: 'https://pakete.nordlicht.example' };
const safe = { db: 'kontorfix_screens', url: 'https://pakete.nordlicht.example', env: 'local' };

describe('isolationProblem', () => {
    it('accepts the run database, URL and the local environment', () => {
        expect(isolationProblem(safe, expected)).toBeNull();
    });

    it('refuses when the live connection reaches another database', () => {
        expect(isolationProblem({ ...safe, db: 'db' }, expected)).toContain('"db"');
    });

    it('refuses when the app resolved another URL', () => {
        expect(isolationProblem({ ...safe, url: 'https://kontorfix.ddev.site' }, expected)).toContain('ddev.site');
    });

    it('refuses an environment other than local', () => {
        expect(isolationProblem({ ...safe, env: 'production' }, expected)).toContain('production');
    });
});
