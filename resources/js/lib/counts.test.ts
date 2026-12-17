import { describe, expect, it } from 'vitest';
import { packageCount } from './counts';

describe('packageCount', () => {
    it('uses the singular for one only', () => {
        expect(packageCount(1)).toBe('1 Paket');
        expect(packageCount(0)).toBe('0 Pakete');
        expect(packageCount(2)).toBe('2 Pakete');
        expect(packageCount(14)).toBe('14 Pakete');
    });
});
