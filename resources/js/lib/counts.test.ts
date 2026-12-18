import { describe, expect, it } from 'vitest';
import { countLabel, packageCount } from './counts';

describe('packageCount', () => {
    it('uses the singular for one only', () => {
        expect(packageCount(1)).toBe('1 Paket');
        expect(packageCount(0)).toBe('0 Pakete');
        expect(packageCount(2)).toBe('2 Pakete');
        expect(packageCount(14)).toBe('14 Pakete');
    });
});

describe('countLabel', () => {
    it('uses the singular for one only', () => {
        expect(countLabel(1, 'Registry', 'Registries')).toBe('1 Registry');
        expect(countLabel(0, 'Registry', 'Registries')).toBe('0 Registries');
        expect(countLabel(3, 'Registry', 'Registries')).toBe('3 Registries');
    });
});
