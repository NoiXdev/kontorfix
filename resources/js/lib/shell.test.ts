import { describe, expect, it } from 'vitest';
import { chooseShell } from './shell';

describe('chooseShell', () => {
    it('picks the console for anyone with console access', () => {
        expect(chooseShell({ console: true, super: false })).toBe('console');
        expect(chooseShell({ console: true, super: true })).toBe('console');
    });

    it('picks the customer shell without console access', () => {
        expect(chooseShell({ console: false, super: false })).toBe('customer');
    });

    it('falls back to the customer shell when the capabilities are missing', () => {
        expect(chooseShell(undefined)).toBe('customer');
    });
});
