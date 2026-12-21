import { describe, expect, it } from 'vitest';
import { pngSize, wholePageProblem } from './png.mjs';

// The signature plus an IHDR chunk header for a 2560×3200 image; nothing after it is read.
const header = (width: number, height: number) => {
    const bytes = new Uint8Array(24);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    const view = new DataView(bytes.buffer);
    view.setUint32(16, width);
    view.setUint32(20, height);
    return bytes;
};

describe('pngSize', () => {
    it('reads width and height from the header', () => {
        expect(pngSize(header(2560, 3200))).toEqual({ width: 2560, height: 3200 });
    });

    it('rejects anything that is not a PNG', () => {
        expect(() => pngSize(new Uint8Array(24))).toThrow('not a PNG');
    });
});

describe('wholePageProblem', () => {
    it('accepts a page that never scrolled inside the layout', () => {
        expect(wholePageProblem({ baseHeight: 800, overflow: 0, scale: 2, imageHeight: 1600 })).toBeNull();
    });

    it('accepts an image that holds the scrolled part', () => {
        expect(wholePageProblem({ baseHeight: 800, overflow: 700, scale: 2, imageHeight: 3000 })).toBeNull();
    });

    it('reports an image cut off at the viewport', () => {
        expect(wholePageProblem({ baseHeight: 800, overflow: 700, scale: 2, imageHeight: 1600 })).toContain('expected at least 3000px');
    });
});
